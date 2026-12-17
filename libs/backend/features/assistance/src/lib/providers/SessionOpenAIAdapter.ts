import { Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@pixel-brewery/archipel-platform-configuration';
import {
  IntelligenceProviderAdapterBase,
  type IIntelligenceProviderLoadRequest,
} from '@pixel-brewery/archipel-platform-intelligence';
import { OpenAIIntelligenceProviderAdapter } from '@pixel-brewery/archipel-platform-intelligence/provider/openai';
import { SessionApiKeyStore } from '../connections/SessionApiKeyStore.js';

@Injectable()
export class SessionOpenAIAdapter extends IntelligenceProviderAdapterBase {
  public readonly provider = 'openai';
  public readonly capabilities = ['language'] as const;
  private readonly _adapter: OpenAIIntelligenceProviderAdapter;
  public constructor(
    @Inject(ConfigService) config: ConfigService,
    @Inject(SessionApiKeyStore) private readonly _keys: SessionApiKeyStore,
  ) {
    super();
    this._adapter = new OpenAIIntelligenceProviderAdapter(config);
  }
  public async load(request: IIntelligenceProviderLoadRequest): Promise<unknown> {
    return this._adapter.load({
      ...request,
      configuration: {
        ...request.configuration,
        apiKey: await this._keys.require('openai'),
        baseUrl: 'https://api.openai.com/v1',
      },
    });
  }
}
