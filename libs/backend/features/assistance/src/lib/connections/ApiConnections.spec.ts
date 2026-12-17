import { randomUUID } from 'node:crypto';
import { access } from 'node:fs/promises';
import { resolve } from 'node:path';
import {
  ApiKeyVerifierBase,
  AuthManager,
  type IApiKeyCredentialScope,
} from '@pixel-brewery/synapse-auth';
import type { IAiAuthStatus } from '@pixel-brewery/synapse-core';
import { describe, expect, it, vi } from 'vitest';
import { ApiConnections } from './ApiConnections.js';
import { SessionApiKeyStore } from './SessionApiKeyStore.js';
import { apiCredentialScope } from './apiCredentialScope.js';

class Verifier extends ApiKeyVerifierBase {
  public readonly verify = vi.fn(
    async (
      _scope: IApiKeyCredentialScope,
      apiKey: string,
      _signal: AbortSignal,
    ): Promise<IAiAuthStatus> => ({ authenticated: apiKey === 'verified-test-key' }),
  );
}

describe('ApiConnections', () => {
  it('uses the real Synapse input/verify/store lifecycle and preserves a verified key when replacement fails', async () => {
    const store = new SessionApiKeyStore();
    const verifier = new Verifier();
    const directory = resolve('.codex-work', 'assistance-never-created', randomUUID());
    const connections = new ApiConnections(store, directory, verifier);
    try {
      await connections.connect('openai', 'verified-test-key');
      expect(await store.read(apiCredentialScope('openai'), AbortSignal.timeout(1_000))).toBe(
        'verified-test-key',
      );
      expect(await connections.status('openai')).toBe(true);
      await expect(connections.connect('openai', 'rejected-test-key')).rejects.toThrow();
      expect(await store.require('openai')).toBe('verified-test-key');
      expect(store.has('anthropic')).toBe(false);
      await expect(access(directory)).rejects.toThrow();
      await connections.disconnect('openai');
      expect(store.has('openai')).toBe(false);
    } finally {
      await connections.dispose();
    }
  });

  it('reports actual missing credentials without invoking the default real verifier or creating files', async () => {
    const directory = resolve('.codex-work', 'assistance-never-created', randomUUID());
    const connections = new ApiConnections(new SessionApiKeyStore(), directory);
    try {
      expect(await connections.status('openai')).toBe(false);
      expect(await connections.status('anthropic')).toBe(false);
      await expect(access(directory)).rejects.toThrow();
    } finally {
      await connections.dispose();
    }
  });

  it('cancels active API inference before disconnecting its scoped credentials', async () => {
    const store = new SessionApiKeyStore();
    const connections = new ApiConnections(
      store,
      resolve('.codex-work', 'assistance-memory'),
      new Verifier(),
    );
    try {
      await connections.connect('openai', 'verified-test-key');
      const cancelled = vi.fn(() => release());
      const release = connections.enter('openai', cancelled);
      await connections.disconnect('openai');
      expect(cancelled).toHaveBeenCalledOnce();
      expect(store.has('openai')).toBe(false);
    } finally {
      await connections.dispose();
    }
  });

  it('clears session secrets even when the authentication owner reports incomplete shutdown', async () => {
    const store = new SessionApiKeyStore();
    const connections = new ApiConnections(
      store,
      resolve('.codex-work', 'assistance-memory'),
      new Verifier(),
    );
    await store.write(apiCredentialScope('openai'), 'session-secret', AbortSignal.timeout(1_000));
    const dispose = vi
      .spyOn(AuthManager.prototype, 'dispose')
      .mockRejectedValue(new Error('controlled-cleanup-failure'));
    try {
      await expect(connections.dispose()).rejects.toThrow('controlled-cleanup-failure');
      expect(store.has('openai')).toBe(false);
    } finally {
      dispose.mockRestore();
      await connections.dispose();
    }
  });
});
