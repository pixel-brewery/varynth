import { isAbsolute } from 'node:path';
import type { DynamicModule } from '@nestjs/common';
import { IntelligenceModule } from '@pixel-brewery/archipel-platform-intelligence';
import { MappingModule } from '@pixel-brewery/archipel-platform-mapping';
import { AssistanceFeatureModule } from './AssistanceFeatureModule.js';
import { AssistanceCredentialsModule } from './connections/AssistanceCredentialsModule.js';
import { ApiConnections } from './connections/ApiConnections.js';
import { SessionApiKeyStore } from './connections/SessionApiKeyStore.js';
import { AssistanceController } from './controllers/AssistanceController.js';
import { AssistanceMappingProfile } from './mappers/AssistanceMappingProfile.js';
import { ASSISTANCE_LIMITS } from './models/AssistanceLimits.js';
import { AssistanceNativeBase } from './providers/AssistanceNativeBase.js';
import { SessionAnthropicAdapter } from './providers/SessionAnthropicAdapter.js';
import { SessionOpenAIAdapter } from './providers/SessionOpenAIAdapter.js';
import { SynapseNative } from './providers/SynapseNative.js';
import { AssistanceService } from './services/AssistanceService.js';

import type { IAssistanceModuleOptions } from './interfaces/IAssistanceModuleOptions.js';

/** Optional local AI, sharing the host lifecycle without startup authentication or network I/O. */
export class AssistanceModule {
  public static forRoot(options: IAssistanceModuleOptions): DynamicModule {
    if (!isAbsolute(options.dataDirectory))
      throw new Error('Assistance requires a host-owned absolute private data directory.');
    const intelligence = IntelligenceModule.register({
      providerAdapters: [SessionOpenAIAdapter, SessionAnthropicAdapter],
      requestTimeouts: { language: ASSISTANCE_LIMITS.providerTimeoutMs },
      providerRequestTimeoutMs: ASSISTANCE_LIMITS.providerTimeoutMs,
      maxTools: 1,
    });
    return {
      module: AssistanceFeatureModule,
      imports: [
        AssistanceCredentialsModule,
        {
          ...intelligence,
          imports: [...(intelligence.imports ?? []), AssistanceCredentialsModule],
        },
        MappingModule.withProfiles([AssistanceMappingProfile]),
      ],
      controllers: [AssistanceController],
      providers: [
        {
          provide: ApiConnections,
          inject: [SessionApiKeyStore],
          useFactory: (keys: SessionApiKeyStore) => new ApiConnections(keys, options.dataDirectory),
        },
        {
          provide: AssistanceNativeBase,
          useFactory: () => new SynapseNative(options.dataDirectory),
        },
        AssistanceService,
      ],
    };
  }
}
