import { randomUUID } from 'node:crypto';
import { access, readdir, rm } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import {
  ProcessRunnerBase,
  type IProcessRequest,
  type IProcessResult,
} from '@pixel-brewery/synapse-runtime';
import { AiError } from '@pixel-brewery/synapse-core';
import { AuthManager } from '@pixel-brewery/synapse-auth';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SynapseNative } from './SynapseNative.js';

/** Contract replay only. No executable discovery, CLI process, provider or personal account. */
class Runner extends ProcessRunnerBase {
  public readonly requests: IProcessRequest[] = [];
  public disposed = false;
  public failure?: AiError;
  public codexAuthenticated = false;
  public async run(request: IProcessRequest): Promise<IProcessResult> {
    this.requests.push(request);
    if (this.failure) throw this.failure;
    if (request.args[0] === 'login' && request.args[1] === 'status') {
      return {
        stdout: '',
        stderr: this.codexAuthenticated ? 'Logged in using ChatGPT' : 'Not logged in',
        exitCode: this.codexAuthenticated ? 0 : 1,
        signal: null,
      };
    }
    if (request.args[0] === 'auth' && request.args[1] === 'status') {
      return {
        stdout: '{"loggedIn":true,"authMethod":"claude.ai"}',
        stderr: '',
        exitCode: 0,
        signal: null,
      };
    }
    if (request.args.includes('--print')) {
      const frame = JSON.stringify({
        type: 'result',
        subtype: 'success',
        result: 'Native contract result.',
        is_error: false,
      });
      await request.onStdout?.(`${frame}\n`);
      return { stdout: `${frame}\n`, stderr: '', exitCode: 0, signal: null };
    }
    throw new Error('Unexpected native process intent.');
  }
  public async dispose(): Promise<void> {
    this.disposed = true;
  }
}

describe('SynapseNative', () => {
  const owners: { native: SynapseNative; directory: string }[] = [];
  afterEach(async () => {
    vi.restoreAllMocks();
    for (const { native, directory } of owners.splice(0)) {
      await native.dispose();
      await rm(directory, { recursive: true, force: true });
    }
  });
  function setup() {
    const directory = resolve('.codex-work', 'assistance-native-tests', randomUUID());
    const codex = new Runner();
    const claude = new Runner();
    const native = new SynapseNative(directory, codex, claude);
    owners.push({ native, directory });
    return { native, directory, codex, claude };
  }

  it('constructs without filesystem or native effects and fails Codex tool policy before profile creation', async () => {
    const { native, directory, codex, claude } = setup();
    expect(native.state('codex-native')).toBe('not-checked');
    expect(native.state('claude-native')).toBe('not-checked');
    await expect(
      native.execute(
        'codex-native',
        'private prompt',
        undefined,
        false,
        AbortSignal.timeout(1_000),
      ),
    ).rejects.toMatchObject({ code: 'native-policy-unsupported', status: 503 });
    await expect(access(directory)).rejects.toThrow();
    expect(codex.requests).toHaveLength(0);
    expect(claude.requests).toHaveLength(0);
  });

  it('rejects unadvertised login methods and stale interactions before creating profiles or starting a CLI', async () => {
    const { native, directory, codex, claude } = setup();
    await expect(native.startLogin('codex-native', 'api-key')).rejects.toMatchObject({
      code: 'login-method-unsupported',
      status: 422,
    });
    expect(() => native.authState(randomUUID())).toThrow();
    await expect(access(directory)).rejects.toThrow();
    expect(codex.requests).toHaveLength(0);
    expect(claude.requests).toHaveLength(0);
  });

  it('checks the isolated Codex login without starting authentication or inference', async () => {
    const { native, directory, codex, claude } = setup();
    expect(await native.status('codex-native')).toBe(false);
    expect(native.state('codex-native')).toBe('disconnected');
    expect(codex.requests).toHaveLength(1);
    expect(codex.requests[0]!.args).toEqual(['login', 'status']);
    expect(codex.requests[0]!.environment['HOME']?.startsWith(directory)).toBe(true);
    expect(codex.requests[0]!.environment['CODEX_HOME']?.startsWith(directory)).toBe(true);
    expect(codex.requests[0]!.environment['OPENAI_API_KEY']).toBeUndefined();
    expect(claude.requests).toHaveLength(0);
    codex.codexAuthenticated = true;
    expect(await native.status('codex-native')).toBe(true);
    expect(native.state('codex-native')).toBe('connected');
  });

  it.each([
    ['configuration', 'native-cli-not-found'],
    ['timeout', 'native-status-failed'],
    ['host', 'native-status-failed'],
  ] as const)(
    'maps %s status failures without exposing native output or starting sign-in',
    async (code, expected) => {
      const { native, codex } = setup();
      codex.failure = new AiError(code, 'Private process output must stay internal.');
      await expect(native.status('codex-native')).rejects.toMatchObject({
        code: expected,
        status: 503,
      });
      expect(native.state('codex-native')).toBe('unavailable');
      expect(codex.requests).toHaveLength(1);
      expect(codex.requests[0]!.args).toEqual(['login', 'status']);
    },
  );

  it('reports a terminal native login failure using a safe action-specific code', async () => {
    const { native, codex } = setup();
    codex.failure = new AiError('configuration', 'Private executable path or environment.');
    const operation = await native.startLogin('codex-native', 'chatgpt-device');
    await expect.poll(() => native.authState(operation.operationId).state).toBe('failed');
    expect(native.authState(operation.operationId).failureCode).toBe('native-cli-not-found');
    expect(codex.requests).toHaveLength(1);
    expect(codex.requests[0]!.args).toEqual(['login', '--device-auth']);
  });

  it.each([
    ['auth-busy', 'auth-capacity', 429],
    ['unsupported', 'native-login-failed', 503],
  ] as const)(
    'normalizes synchronous %s login admission failure before starting any process',
    async (code, expected, status) => {
      const { native, codex } = setup();
      vi.spyOn(AuthManager.prototype, 'start').mockImplementationOnce(() => {
        throw new AiError(code, 'Internal authentication admission detail.');
      });
      await expect(native.startLogin('codex-native', 'chatgpt-device')).rejects.toMatchObject({
        code: expected,
        status,
      });
      expect(codex.requests).toHaveLength(0);
    },
  );

  it('composes actual Synapse Claude protocol with an isolated profile, owned disposable workspace and no tools', async () => {
    const { native, directory, claude, codex } = setup();
    expect(
      await native.execute(
        'claude-native',
        'Only selected document text.',
        undefined,
        false,
        AbortSignal.timeout(5_000),
      ),
    ).toBe('Native contract result.');
    const execution = claude.requests.find((request) => request.args.includes('--print'))!;
    expect(execution.args[execution.args.indexOf('--tools') + 1]).toBe('');
    expect(execution.args).toContain('--strict-mcp-config');
    expect(execution.args).toContain('--safe-mode');
    expect(execution.args).not.toContain('--dangerously-skip-permissions');
    expect(execution.args.join(' ')).not.toContain('Only selected document text.');
    expect(execution.input).toBe('Only selected document text.');
    expect(execution.workingDirectory.startsWith(join(directory, 'assistance', 'workspaces'))).toBe(
      true,
    );
    expect(execution.environment['HOME']?.startsWith(directory)).toBe(true);
    expect(execution.environment['CLAUDE_CONFIG_DIR']?.startsWith(directory)).toBe(true);
    expect(execution.environment['OPENAI_API_KEY']).toBeUndefined();
    expect(execution.environment['ANTHROPIC_API_KEY']).toBeUndefined();
    expect(await readdir(join(directory, 'assistance', 'workspaces'))).toEqual([]);
    expect(codex.requests).toHaveLength(0);
  });
});
