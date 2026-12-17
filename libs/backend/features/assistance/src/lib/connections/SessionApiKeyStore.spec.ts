import { describe, expect, it } from 'vitest';
import { SessionApiKeyStore } from './SessionApiKeyStore.js';
import { apiCredentialScope } from './apiCredentialScope.js';

describe('SessionApiKeyStore', () => {
  it('isolates the complete credential scope and never exposes keys in configured state', async () => {
    const store = new SessionApiKeyStore();
    const scope = apiCredentialScope('openai');
    await store.write(scope, 'task-secret', AbortSignal.timeout(1_000));
    expect(
      await store.read({ ...scope, accountId: 'other' }, AbortSignal.timeout(1_000)),
    ).toBeUndefined();
    expect(
      await store.read({ ...scope, instanceId: 'other' }, AbortSignal.timeout(1_000)),
    ).toBeUndefined();
    expect(
      await store.read(apiCredentialScope('anthropic'), AbortSignal.timeout(1_000)),
    ).toBeUndefined();
    expect(store.has('openai')).toBe(true);
    expect(store.redact('The task-secret appears twice: task-secret')).toBe(
      'The [redacted] appears twice: [redacted]',
    );
    store.clear();
    expect(store.has('openai')).toBe(false);
    await expect(store.require('openai')).rejects.toMatchObject({
      code: 'connection-required',
      status: 503,
    });
  });

  it('honors pre-commit cancellation without replacing or deleting a previous key', async () => {
    const store = new SessionApiKeyStore();
    const scope = apiCredentialScope('openai');
    const controller = new AbortController();
    await store.write(scope, 'previous', controller.signal);
    controller.abort();
    await expect(store.write(scope, 'replacement', controller.signal)).rejects.toThrow();
    await expect(store.remove(scope, controller.signal)).rejects.toThrow();
    expect(await store.read(scope, AbortSignal.timeout(1_000))).toBe('previous');
  });
});
