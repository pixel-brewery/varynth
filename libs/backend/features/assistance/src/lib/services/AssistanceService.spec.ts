import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import { resolve } from 'node:path';
import { IntelligenceLanguageGenerator } from '@pixel-brewery/archipel-platform-intelligence';
import { ApiKeyVerifierBase, type IApiKeyCredentialScope } from '@pixel-brewery/synapse-auth';
import type { IAiAuthStatus } from '@pixel-brewery/synapse-core';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createEmptyDocument } from '@varynth/backend-projects';
import { ApiConnections } from '../connections/ApiConnections.js';
import { SessionApiKeyStore } from '../connections/SessionApiKeyStore.js';
import type { IAssistanceAuthState } from '../models/entities/IAssistanceAuthState.js';
import type { IAssistanceInput } from '../models/entities/IAssistanceInput.js';
import type { NativeConnectionId } from '../models/entities/NativeConnectionId.js';
import { AssistanceNativeBase } from '../providers/AssistanceNativeBase.js';
import { ASSISTANCE_LIMITS } from '../models/AssistanceLimits.js';
import { AssistanceService } from './AssistanceService.js';

class Verifier extends ApiKeyVerifierBase {
  public async verify(
    _scope: IApiKeyCredentialScope,
    _key: string,
    _signal: AbortSignal,
  ): Promise<IAiAuthStatus> {
    return { authenticated: true };
  }
}
class Native extends AssistanceNativeBase {
  public readonly status = vi.fn(async (_id: NativeConnectionId) => false);
  public readonly execute = vi.fn(async () => 'Native explanation');
  public state(_id: NativeConnectionId) {
    return 'not-checked' as const;
  }
  public async startLogin(): Promise<IAssistanceAuthState> {
    throw new Error('Unexpected login');
  }
  public authState(): IAssistanceAuthState {
    throw new Error('Unexpected login');
  }
  public respond(): IAssistanceAuthState {
    throw new Error('Unexpected login');
  }
  public async cancelLogin(): Promise<IAssistanceAuthState> {
    throw new Error('Unexpected login');
  }
  public async disconnect(): Promise<void> {}
  public async dispose(): Promise<void> {}
}

function fixture() {
  const document = createEmptyDocument();
  document.tokenSets[0]!.document = {
    spacing: { $type: 'dimension', $value: { value: 8, unit: 'px' } },
  };
  const keys = new SessionApiKeyStore();
  const api = new ApiConnections(keys, resolve('.codex-work', 'assistance-memory'), new Verifier());
  const native = new Native();
  const language = {
    generateText: vi.fn(async (_prompt: unknown, _options: { abortSignal?: AbortSignal }) => ({
      text: 'Eight pixels.',
    })),
    generateObject: vi.fn(async (_prompt: unknown, _schema: unknown, _options: unknown) => ({
      output: { explanation: 'Adjusted spacing.', document },
    })),
  };
  const service = new AssistanceService(
    keys,
    api,
    native,
    language as unknown as IntelligenceLanguageGenerator,
  );
  const input: IAssistanceInput = {
    requestId: randomUUID(),
    connectionId: 'openai-api',
    kind: 'explain',
    expectedRevision: 7,
    prompt: 'Explain spacing',
    document,
    model: 'test-model',
  };
  return { service, keys, api, native, language, input, document };
}

describe('AssistanceService', () => {
  const owners: AssistanceService[] = [];
  afterEach(async () => {
    for (const owner of owners.splice(0)) await owner.onModuleDestroy();
    vi.restoreAllMocks();
  });
  const setup = () => {
    const result = fixture();
    owners.push(result.service);
    return result;
  };

  it('lists connection configuration without initiating native inspection, authentication or inference', () => {
    const { service, native, language } = setup();
    expect(service.list().map((connection) => [connection.id, connection.state])).toEqual([
      ['openai-api', 'disconnected'],
      ['anthropic-api', 'disconnected'],
      ['codex-native', 'not-checked'],
      ['claude-native', 'not-checked'],
    ]);
    expect(native.status).not.toHaveBeenCalled();
    expect(native.execute).not.toHaveBeenCalled();
    expect(language.generateText).not.toHaveBeenCalled();
  });

  it('fails missing credentials and unsupported native policy before invoking any model', async () => {
    const { service, input, native, language } = setup();
    await expect(service.request(input)).rejects.toMatchObject({
      code: 'connection-required',
      status: 503,
    });
    await expect(service.request({ ...input, connectionId: 'codex-native' })).rejects.toMatchObject(
      { code: 'native-policy-unsupported', status: 503 },
    );
    expect(native.execute).not.toHaveBeenCalled();
    expect(language.generateText).not.toHaveBeenCalled();
  });

  it('sends the complete unsaved document, disables tools/retries and never mutates the caller document', async () => {
    const { service, input, document, language } = setup();
    document.documents.push({
      id: 'unsaved',
      title: 'Unsaved',
      markdown: 'Current unsaved content',
    });
    const original = structuredClone(document);
    await service.connect('openai-api', 'test-api-secret');
    const result = await service.request(input);
    expect(language.generateText.mock.calls[0]?.[0]).toMatchObject({
      prompt: expect.stringContaining('Current unsaved content'),
    });
    expect(language.generateText.mock.calls[0]?.[1]).toMatchObject({
      model: { provider: 'openai', model: 'test-model' },
      maxRetries: 0,
      includeRegisteredTools: false,
      activeToolNames: [],
    });
    expect(result).toMatchObject({
      expectedRevision: 7,
      explanation: 'Eight pixels.',
      proposal: null,
    });
    expect(document).toEqual(original);
    expect(JSON.stringify(service.list())).not.toContain('test-api-secret');
    await expect(service.request(input)).rejects.toMatchObject({
      status: 409,
      code: 'request-already-used',
    });
  });

  it('returns only a semantically valid transient proposal at the caller revision', async () => {
    const { service, input, language, document } = setup();
    document.extensions['custom'] = { first: 1, second: 2 };
    const changed = structuredClone(document);
    changed.extensions['custom'] = { second: 2, first: 1 };
    changed.tokenSets[0]!.document['spacing'] = {
      $type: 'dimension',
      $value: { value: 12, unit: 'px' },
    };
    language.generateObject.mockResolvedValue({
      output: { explanation: 'Adjusted spacing.', document: changed },
    });
    await service.connect('openai-api', 'test-api-secret');
    const result = await service.request({ ...input, kind: 'proposal' });
    expect(result.proposal?.tokenSets[0]!.document['spacing']).toMatchObject({
      $value: { value: 12 },
    });
    expect(result.expectedRevision).toBe(7);
    expect(document.tokenSets[0]!.document['spacing']).toMatchObject({ $value: { value: 8 } });
  });

  it('rejects invalid aliases and modified preserved references instead of returning an applyable proposal', async () => {
    const { service, input, language, document } = setup();
    await service.connect('openai-api', 'test-api-secret');
    const invalid = structuredClone(document);
    invalid.tokenSets[0]!.document['spacing'] = { $type: 'dimension', $value: '{missing.token}' };
    language.generateObject.mockResolvedValue({
      output: { explanation: 'Invalid alias', document: invalid },
    });
    await expect(service.request({ ...input, kind: 'proposal' })).rejects.toMatchObject({
      code: 'proposal-invalid',
      status: 502,
    });
    const changed = structuredClone(document);
    changed.extensions['dropped-original'] = true;
    language.generateObject.mockResolvedValue({
      output: { explanation: 'Changed original metadata', document: changed },
    });
    await expect(
      service.request({ ...input, requestId: randomUUID(), kind: 'proposal' }),
    ).rejects.toMatchObject({ code: 'proposal-references-changed', status: 502 });
  });

  it('bounds input before inference and redacts exact credential values from explanations', async () => {
    const { service, input, language } = setup();
    await service.connect('openai-api', 'test-api-secret');
    const huge = structuredClone(input.document);
    huge.documents.push({ id: 'huge', title: 'Huge', markdown: 'x'.repeat(530_000) });
    await expect(service.request({ ...input, document: huge })).rejects.toMatchObject({
      code: 'assistance-input-limit',
      status: 413,
    });
    expect(language.generateText).not.toHaveBeenCalled();
    language.generateText.mockResolvedValue({ text: 'An echoed test-api-secret is hidden.' });
    expect((await service.request(input)).explanation).toBe('An echoed [redacted] is hidden.');
  });

  it('cancels an active provider request, awaits completion and rejects concurrent same-connection admission', async () => {
    const { service, input, language } = setup();
    await service.connect('openai-api', 'test-api-secret');
    let started!: () => void;
    const entered = new Promise<void>((resolveStarted) => {
      started = resolveStarted;
    });
    language.generateText.mockImplementation(
      (_prompt?: unknown, options?: { abortSignal?: AbortSignal }) =>
        new Promise<{ text: string }>((_resolve, reject) => {
          started();
          options?.abortSignal?.addEventListener(
            'abort',
            () => reject(new Error('Provider raw error must not escape')),
            { once: true },
          );
        }),
    );
    const operation = service.request(input);
    const failure = expect(operation).rejects.toMatchObject({
      code: 'assistance-cancelled',
      status: 409,
    });
    await entered;
    await expect(service.request({ ...input, requestId: randomUUID() })).rejects.toMatchObject({
      code: 'assistance-capacity',
      status: 429,
    });
    expect(await service.cancel(input.requestId)).toBe(true);
    await failure;
    expect(await service.cancel(input.requestId)).toBe(false);
  });

  it('does not expose provider exception text and never substitutes a canned explanation', async () => {
    const { service, input, language } = setup();
    await service.connect('openai-api', 'test-api-secret');
    language.generateText.mockRejectedValue(new Error('private-user-content test-api-secret'));
    let caught: unknown;
    try {
      await service.request(input);
    } catch (error) {
      caught = error;
    }
    expect(caught).toMatchObject({ code: 'assistance-unavailable', status: 503 });
    expect(String(caught)).not.toContain('private-user-content');
    expect(String(caught)).not.toContain('test-api-secret');
  });

  it('aborts the real request signal on the outer deadline and releases admission after provider cleanup', async () => {
    const { service, input, language } = setup();
    await service.connect('openai-api', 'test-api-secret');
    language.generateText.mockImplementation(
      (_prompt: unknown, options: { abortSignal?: AbortSignal }) =>
        new Promise<{ text: string }>((_resolve, reject) => {
          options.abortSignal?.addEventListener(
            'abort',
            () => reject(options.abortSignal?.reason),
            { once: true },
          );
        }),
    );
    vi.useFakeTimers();
    try {
      const operation = service.request(input);
      const failure = expect(operation).rejects.toMatchObject({
        code: 'assistance-timeout',
        status: 504,
      });
      await vi.advanceTimersByTimeAsync(90_001);
      await failure;
      language.generateText.mockResolvedValue({ text: 'After timeout' });
      expect((await service.request({ ...input, requestId: randomUUID() })).explanation).toBe(
        'After timeout',
      );
    } finally {
      vi.useRealTimers();
    }
  });

  it('honors cancellation delivered before POST admission without invoking API or native providers', async () => {
    const { service, input, language, native } = setup();
    await service.connect('openai-api', 'test-api-secret');
    expect(await service.cancel(input.requestId)).toBe(false);
    await expect(service.request(input)).rejects.toMatchObject({
      code: 'assistance-cancelled',
      status: 409,
    });
    expect(language.generateText).not.toHaveBeenCalled();
    expect(language.generateObject).not.toHaveBeenCalled();
    expect(native.execute).not.toHaveBeenCalled();
  });

  it('caps pending cancellation intents without early eviction, then admits work after the documented TTL', async () => {
    const { service, input, language } = setup();
    await service.connect('openai-api', 'test-api-secret');
    vi.useFakeTimers();
    try {
      await service.cancel(input.requestId);
      for (let index = 1; index < ASSISTANCE_LIMITS.maximumCancellationIntents; index++)
        await service.cancel(crypto.randomUUID());
      const excessId = crypto.randomUUID();
      await expect(service.cancel(excessId)).rejects.toMatchObject({
        code: 'cancellation-capacity',
        status: 429,
      });
      await vi.advanceTimersByTimeAsync(90_001);
      await expect(service.request(input)).rejects.toMatchObject({
        code: 'assistance-cancelled',
        status: 409,
      });
      expect(language.generateText).not.toHaveBeenCalled();
      await vi.advanceTimersByTimeAsync(ASSISTANCE_LIMITS.cancellationIntentTtlMs - 90_001 + 1);
      expect(await service.cancel(excessId)).toBe(false);
      expect((await service.request(input)).explanation).toBe('Eight pixels.');
    } finally {
      vi.useRealTimers();
    }
  });

  it('still cancels active provider work when every pre-admission intent slot is occupied', async () => {
    const { service, input, language } = setup();
    await service.connect('openai-api', 'test-api-secret');
    for (let index = 0; index < ASSISTANCE_LIMITS.maximumCancellationIntents; index++)
      await service.cancel(crypto.randomUUID());
    let entered!: () => void;
    const started = new Promise<void>((resolveStarted) => {
      entered = resolveStarted;
    });
    language.generateText.mockImplementation(
      (_prompt: unknown, options: { abortSignal?: AbortSignal }) =>
        new Promise<{ text: string }>((_resolve, reject) => {
          entered();
          options.abortSignal?.addEventListener(
            'abort',
            () => reject(options.abortSignal?.reason),
            { once: true },
          );
        }),
    );
    const operation = service.request(input);
    const failure = expect(operation).rejects.toMatchObject({
      code: 'assistance-cancelled',
      status: 409,
    });
    await started;
    expect(await service.cancel(input.requestId)).toBe(true);
    await failure;
  });
});
