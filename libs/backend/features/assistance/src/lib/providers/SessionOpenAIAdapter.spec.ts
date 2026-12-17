import 'reflect-metadata';
import { ConfigService } from '@pixel-brewery/archipel-platform-configuration';
import { OpenAIIntelligenceProviderAdapter } from '@pixel-brewery/archipel-platform-intelligence/provider/openai';
import type { IIntelligenceProviderLoadRequest } from '@pixel-brewery/archipel-platform-intelligence';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SessionApiKeyStore } from '../connections/SessionApiKeyStore.js';
import { apiCredentialScope } from '../connections/apiCredentialScope.js';
import { SessionOpenAIAdapter } from './SessionOpenAIAdapter.js';

describe('SessionOpenAIAdapter', () => {
  afterEach(() => vi.restoreAllMocks());
  it('fails without a session key, then overrides ambient secrets and destinations before the official adapter loads', async () => {
    const store = new SessionApiKeyStore();
    const load = vi
      .spyOn(OpenAIIntelligenceProviderAdapter.prototype, 'load')
      .mockResolvedValue({});
    const adapter = new SessionOpenAIAdapter(
      { tryGet: () => 'ambient-value' } as unknown as ConfigService,
      store,
    );
    const request: IIntelligenceProviderLoadRequest = {
      capability: 'language',
      operationTimeoutMs: 1_000,
      providerRequestTimeoutMs: 1_000,
      configuration: {
        provider: 'openai',
        model: 'test-model',
        apiKey: 'ambient-key',
        baseUrl: 'https://untrusted.invalid',
        temperature: 0,
        topP: 1,
        maxOutputTokens: 100,
      },
    };
    await expect(adapter.load(request)).rejects.toMatchObject({ code: 'connection-required' });
    expect(load).not.toHaveBeenCalled();
    await store.write(apiCredentialScope('openai'), 'session-only-key', AbortSignal.timeout(1_000));
    await adapter.load(request);
    expect(load).toHaveBeenCalledWith(
      expect.objectContaining({
        configuration: expect.objectContaining({
          apiKey: 'session-only-key',
          baseUrl: 'https://api.openai.com/v1',
        }),
      }),
    );
    expect(store.has('anthropic')).toBe(false);
  });
});
