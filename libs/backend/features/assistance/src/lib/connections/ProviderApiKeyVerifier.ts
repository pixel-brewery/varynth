import { ApiKeyVerifierBase, type IApiKeyCredentialScope } from '@pixel-brewery/synapse-auth';
import type { IAiAuthStatus } from '@pixel-brewery/synapse-core';
import { NodeApiKeyVerificationTransport } from '@pixel-brewery/synapse-auth-providers';
import { OpenAiApiKeyVerifier } from '@pixel-brewery/synapse-auth-providers/openai';
import { AnthropicApiKeyVerifier } from '@pixel-brewery/synapse-auth-providers/anthropic';
import { ASSISTANCE_LIMITS } from '../models/AssistanceLimits.js';

/** Official, bounded metadata probes; verification never invokes a model. */
export class ProviderApiKeyVerifier extends ApiKeyVerifierBase {
  private readonly _openai: OpenAiApiKeyVerifier;
  private readonly _anthropic: AnthropicApiKeyVerifier;
  public constructor() {
    super();
    const transport = new NodeApiKeyVerificationTransport({
      timeoutMs: ASSISTANCE_LIMITS.verificationTimeoutMs,
      maxResponseBytes: 1024 * 1024,
      maximumConcurrentRequests: 2,
    });
    this._openai = new OpenAiApiKeyVerifier(transport);
    this._anthropic = new AnthropicApiKeyVerifier(transport);
  }
  public override verify(
    scope: IApiKeyCredentialScope,
    apiKey: string,
    signal: AbortSignal,
  ): Promise<IAiAuthStatus> {
    if (scope.driverId === 'openai') return this._openai.verify(scope, apiKey, signal);
    if (scope.driverId === 'anthropic') return this._anthropic.verify(scope, apiKey, signal);
    throw new Error('Unsupported API provider.');
  }
}
