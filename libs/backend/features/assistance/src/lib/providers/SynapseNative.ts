import { isAbsolute, join } from 'node:path';
import { AuthManager, ProfileManager, type IAuthHandle } from '@pixel-brewery/synapse-auth';
import { AiError, type IAiInstance } from '@pixel-brewery/synapse-core';
import {
  AiRuntime,
  NodeProcessRunner,
  ProcessRunnerBase,
  ProfileAccessCoordinator,
} from '@pixel-brewery/synapse-runtime';
import { CodexDriver } from '@pixel-brewery/synapse-provider-codex';
import { ClaudeDriver } from '@pixel-brewery/synapse-provider-claude';
import { AssistanceError } from '../models/AssistanceError.js';
import { ASSISTANCE_LIMITS } from '../models/AssistanceLimits.js';
import type { IAssistanceAuthState } from '../models/entities/IAssistanceAuthState.js';
import type { NativeConnectionId } from '../models/entities/NativeConnectionId.js';
import { AssistanceNativeBase } from './AssistanceNativeBase.js';
import { nativeLoginUrl } from './nativeLoginUrl.js';
import { NativeExecutable } from './NativeExecutable.js';

const OUTPUT_SCHEMA = {
  type: 'object',
  properties: { explanation: { type: 'string' }, document: { type: 'object' } },
  required: ['explanation', 'document'],
  additionalProperties: false,
} as const;

/** Explicit, isolated Synapse composition. Construction never inspects or starts a CLI. */
export class SynapseNative extends AssistanceNativeBase {
  private readonly _profiles: ProfileManager;
  private readonly _access = new ProfileAccessCoordinator(5_000, 8);
  private readonly _auth = new AuthManager(this._access, {
    maxPendingOperations: 2,
    eventCapacity: 16,
    defaultTimeoutMs: ASSISTANCE_LIMITS.loginTimeoutMs,
    statusTimeoutMs: 10_000,
  });
  private readonly _codex: CodexDriver;
  private readonly _claude: ClaudeDriver;
  private readonly _runtime: AiRuntime;
  private readonly _instances = new Map<NativeConnectionId, Promise<IAiInstance>>();
  private readonly _executables = new NativeExecutable();
  private readonly _states = new Map<
    NativeConnectionId,
    'connected' | 'disconnected' | 'unavailable' | 'not-checked'
  >();
  private readonly _logins = new Map<
    string,
    { connectionId: NativeConnectionId; handle: IAuthHandle }
  >();

  public constructor(
    dataDirectory: string,
    codexRunner: ProcessRunnerBase = new NodeProcessRunner({ maximumProcesses: 2 }),
    claudeRunner: ProcessRunnerBase = new NodeProcessRunner({ maximumProcesses: 2 }),
  ) {
    super();
    if (!isAbsolute(dataDirectory))
      throw new Error('Assistance requires an absolute private data directory.');
    this._profiles = new ProfileManager({
      rootDirectory: join(dataDirectory, 'assistance', 'profiles'),
      maxProfiles: 2,
    });
    this._codex = new CodexDriver(codexRunner);
    this._claude = new ClaudeDriver(claudeRunner);
    this._runtime = new AiRuntime({
      drivers: [this._codex, this._claude],
      instances: [],
      access: this._access,
      maximumRuns: 2,
      maximumPromptBytes: ASSISTANCE_LIMITS.documentBytes + 64 * 1024,
      defaultTimeoutMs: ASSISTANCE_LIMITS.requestTimeoutMs,
      eventCapacity: 32,
      temporaryDirectory: join(dataDirectory, 'assistance', 'workspaces'),
    });
  }

  public state(id: NativeConnectionId) {
    return this._states.get(id) ?? 'not-checked';
  }

  public async status(id: NativeConnectionId): Promise<boolean> {
    try {
      const instance = await this.instance(id);
      const authenticated = (await this._auth.status(instance, this.driver(id).auth)).authenticated;
      this._states.set(id, authenticated ? 'connected' : 'disconnected');
      return authenticated;
    } catch (error) {
      this._states.set(id, 'unavailable');
      throw this.nativeFailure(error instanceof AiError ? error.code : undefined, 'status');
    }
  }

  public async startLogin(id: NativeConnectionId, methodId: string): Promise<IAssistanceAuthState> {
    const allowed = id === 'codex-native' ? ['chatgpt-device'] : ['subscription', 'console'];
    if (!allowed.includes(methodId))
      throw new AssistanceError(
        'login-method-unsupported',
        422,
        'Select an advertised native sign-in method.',
      );
    this.pruneLogins();
    if (this._logins.size >= ASSISTANCE_LIMITS.maximumAuthOperations)
      throw new AssistanceError(
        'auth-capacity',
        429,
        'Finish or cancel an existing native sign-in first.',
      );
    let handle: IAuthHandle;
    try {
      const instance = await this.instance(id);
      handle = this._auth.start(instance, this.driver(id).auth, {
        ownerId: 'varynth-local',
        methodId,
      });
    } catch (error) {
      if (error instanceof AiError && error.code === 'auth-busy')
        throw new AssistanceError(
          'auth-capacity',
          429,
          'Finish or cancel the current native sign-in before starting another.',
        );
      throw this.nativeFailure(error instanceof AiError ? error.code : undefined, 'login');
    }
    this._logins.set(handle.state.operationId, { connectionId: id, handle });
    void handle.result.then(
      () => this._states.set(id, 'connected'),
      (error: unknown) =>
        this._states.set(
          id,
          error instanceof AiError && error.code === 'configuration'
            ? 'unavailable'
            : 'not-checked',
        ),
    );
    return this.authState(handle.state.operationId);
  }

  public authState(operationId: string): IAssistanceAuthState {
    const { connectionId, handle } = this.login(operationId);
    const state = handle.state;
    const interaction = state.state === 'waiting' ? state.interaction : undefined;
    return {
      operationId,
      connectionId,
      state: state.state,
      expiresAt: state.expiresAt,
      interaction: interaction
        ? {
            id: interaction.id,
            type: interaction.type,
            message:
              'Complete the selected native sign-in in your browser; no global credentials are imported.',
            url: nativeLoginUrl(interaction.url, connectionId),
            code: interaction.code?.slice(0, 512) ?? null,
            fields: (interaction.fields ?? []).slice(0, 4).map((field) => ({
              id: field.id,
              label: field.label,
              secret: field.secret ?? false,
              required: field.required ?? false,
            })),
          }
        : null,
      failureCode:
        state.state === 'failed'
          ? this.nativeFailure(state.error.code, 'login').code
          : state.state === 'cancelled'
            ? state.reason
            : null,
    };
  }

  public respond(
    operationId: string,
    interactionId: string,
    values: Record<string, string>,
  ): IAssistanceAuthState {
    this.login(operationId).handle.respond({
      ownerId: 'varynth-local',
      operationId,
      interactionId,
      values,
    });
    return this.authState(operationId);
  }

  public async cancelLogin(operationId: string): Promise<IAssistanceAuthState> {
    await this.login(operationId).handle.cancel();
    return this.authState(operationId);
  }

  public async disconnect(id: NativeConnectionId): Promise<void> {
    // Explicit command only: never called by list/status or host startup.
    const instance = await this.instance(id);
    await this._auth.logout(instance, this.driver(id).auth);
    this._states.set(id, 'disconnected');
  }

  public async execute(
    id: NativeConnectionId,
    prompt: string,
    model: string | undefined,
    structured: boolean,
    signal: AbortSignal,
  ): Promise<unknown> {
    // The current Codex public adapter rejects allowedTools: []; read-only permits shell/host reads.
    if (id === 'codex-native')
      throw new AssistanceError(
        'native-policy-unsupported',
        503,
        'This Codex adapter cannot disable all tools. Native inference remains unavailable until that policy can be enforced.',
      );
    signal.throwIfAborted();
    if (!(await this.status(id)))
      throw new AssistanceError(
        'connection-required',
        503,
        'Sign in to the isolated Varynth native profile first.',
      );
    signal.throwIfAborted();
    const instance = await this.instance(id);
    const result = await this._runtime.run({
      target: { instanceId: instance.id },
      prompt,
      policy: { mode: 'read-only', allowedTools: [], repeatable: false },
      ...(model ? { model } : {}),
      ...(structured ? { outputSchema: OUTPUT_SCHEMA } : {}),
      signal,
      deadline: Date.now() + ASSISTANCE_LIMITS.requestTimeoutMs,
    }).result;
    return structured ? result.structured : result.text;
  }

  public async dispose(): Promise<void> {
    const results = await Promise.allSettled([this._auth.dispose(), this._runtime.dispose()]);
    this._logins.clear();
    const failure = results.find((result) => result.status === 'rejected');
    if (failure?.status === 'rejected')
      throw new AssistanceError(
        'native-cleanup-incomplete',
        503,
        'Native cleanup could not be confirmed. Restart the backend before retrying.',
      );
  }

  private instance(id: NativeConnectionId): Promise<IAiInstance> {
    let pending = this._instances.get(id);
    if (!pending) {
      const driverId = id === 'codex-native' ? 'codex' : 'claude';
      pending = this._profiles
        .create({ applicationId: 'varynth', accountId: 'local', driverId })
        .then(async (profile) => {
          const executable = id === 'codex-native' ? await this._executables.codex() : undefined;
          const instance: IAiInstance = {
            id,
            driverId,
            profile,
            ...(executable ? { executable } : {}),
          };
          await this._runtime.configureInstance(instance);
          return instance;
        });
      this._instances.set(id, pending);
      void pending.catch(() => this._instances.delete(id));
    }
    return pending;
  }

  private driver(id: NativeConnectionId) {
    return id === 'codex-native' ? this._codex : this._claude;
  }

  private nativeFailure(code: string | undefined, operation: 'status' | 'login'): AssistanceError {
    if (code === 'configuration') {
      return new AssistanceError(
        'native-cli-not-found',
        503,
        'The installed CLI could not be resolved for the isolated native profile.',
      );
    }
    return new AssistanceError(
      `native-${operation}-failed`,
      503,
      `The installed assistant could not complete the native ${operation} operation. No project was changed.`,
    );
  }

  private login(operationId: string) {
    const login = this._logins.get(operationId);
    if (!login)
      throw new AssistanceError(
        'auth-operation-not-found',
        404,
        'The sign-in operation is absent or has expired.',
      );
    return login;
  }

  private pruneLogins(): void {
    for (const [id, value] of this._logins) {
      if (['succeeded', 'failed', 'cancelled'].includes(value.handle.state.state))
        this._logins.delete(id);
    }
  }
}
