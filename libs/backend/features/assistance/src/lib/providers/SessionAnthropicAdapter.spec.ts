import 'reflect-metadata';
import { ConfigService } from '@pixel-brewery/archipel-platform-configuration';
import { AnthropicIntelligenceProviderAdapter } from '@pixel-brewery/archipel-platform-intelligence/provider/anthropic';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SessionApiKeyStore } from '../connections/SessionApiKeyStore.js';
import { apiCredentialScope } from '../connections/apiCredentialScope.js';
import { SessionAnthropicAdapter } from './SessionAnthropicAdapter.js';

describe('SessionAnthropicAdapter', () => {
  afterEach(() => vi.restoreAllMocks());
  it('uses only the Anthropic connection key and the fixed matching provider destination', async () => {
    const keys = new SessionApiKeyStore();
    const load = vi
      .spyOn(AnthropicIntelligenceProviderAdapter.prototype, 'load')
      .mockResolvedValue({});
    const adapter = new SessionAnthropicAdapter(
      { tryGet: () => 'ambient-value' } as unknown as ConfigService,
      keys,
    );
    await keys.write(
      apiCredentialScope('openai'),
      'other-provider-key',
      AbortSignal.timeout(1_000),
    );
    const request = {
      capability: 'language' as const,
      operationTimeoutMs: 1_000,
      providerRequestTimeoutMs: 1_000,
      configuration: {
        provider: 'anthropic',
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
    await keys.write(
      apiCredentialScope('anthropic'),
      'anthropic-session-key',
      AbortSignal.timeout(1_000),
    );
    await adapter.load(request);
    expect(load).toHaveBeenCalledWith(
      expect.objectContaining({
        configuration: expect.objectContaining({
          apiKey: 'anthropic-session-key',
          baseUrl: 'https://api.anthropic.com/v1',
        }),
      }),
    );
  });
});
