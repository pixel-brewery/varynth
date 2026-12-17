import { Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@pixel-brewery/archipel-platform-configuration';
import {
  IntelligenceProviderAdapterBase,
  type IIntelligenceProviderLoadRequest,
} from '@pixel-brewery/archipel-platform-intelligence';
import { AnthropicIntelligenceProviderAdapter } from '@pixel-brewery/archipel-platform-intelligence/provider/anthropic';
import { SessionApiKeyStore } from '../connections/SessionApiKeyStore.js';

@Injectable()
export class SessionAnthropicAdapter extends IntelligenceProviderAdapterBase {
  public readonly provider = 'anthropic';
  public readonly capabilities = ['language'] as const;
  private readonly _adapter: AnthropicIntelligenceProviderAdapter;
  public constructor(
    @Inject(ConfigService) config: ConfigService,
    @Inject(SessionApiKeyStore) private readonly _keys: SessionApiKeyStore,
  ) {
    super();
    this._adapter = new AnthropicIntelligenceProviderAdapter(config);
  }
  public async load(request: IIntelligenceProviderLoadRequest): Promise<unknown> {
    return this._adapter.load({
      ...request,
      configuration: {
        ...request.configuration,
        apiKey: await this._keys.require('anthropic'),
        baseUrl: 'https://api.anthropic.com/v1',
      },
    });
  }
}
