// #region Imports
import { Module, type DynamicModule } from '@nestjs/common';
import { ConfigModule } from '@pixel-brewery/archipel-platform-configuration';
import { SseModule } from '@pixel-brewery/archipel-platform-core';
import { LocalHostAccess, LocalRuntimeConfigStrategy } from '@varynth/backend-core';
import { DatabaseModule } from '@varynth/backend-database';
import { ProjectsModule } from '@varynth/backend-projects';
import { AssistanceModule } from '@varynth/backend-assistance';
import { PluginsModule } from '@varynth/backend-plugins';
import type { ILocalApplicationOptions } from './ILocalApplicationOptions.js';
import { RuntimeEventsController } from './RuntimeEventsController.js';
import { NativeProjectFoldersController } from './NativeProjectFoldersController.js';
import { RuntimeEventsService } from './RuntimeEventsService.js';
import { LOCAL_RUNTIME_CONFIG_ENTRIES } from './configuration/LocalRuntimeConfigEntries.js';
import { FeatureRuntimeEventSource } from './events/FeatureRuntimeEventSource.js';
import { RuntimeEventSource } from './events/RuntimeEventSource.js';
// #endregion

/**
 * Composes public platform modules and actual feature owners for the single local backend.
 *
 * @public
 */
@Module({})
export class AppModule {
  // #region Methods

  /**
   * Registers one managed database, feature assembly and authenticated event transport.
   *
   * @param options - Infrastructure admitted by the runtime owner.
   * @returns The reusable application assembly without an executable-entry dependency.
   * @public
   */
  public static forRoot(options: ILocalApplicationOptions): DynamicModule {
    return {
      module: AppModule,
      imports: [
        ConfigModule.forRoot({ strategyFactory: () => new LocalRuntimeConfigStrategy() }),
        ConfigModule.register('varynth-runtime', LOCAL_RUNTIME_CONFIG_ENTRIES),
        DatabaseModule.forRoot({ adapter: options.adapter }),
        ProjectsModule,
        AssistanceModule.forRoot({ dataDirectory: options.dataDirectory }),
        PluginsModule,
        SseModule.register({ events: ['workspace'] }),
      ],
      controllers: [RuntimeEventsController, NativeProjectFoldersController],
      providers: [
        { provide: LocalHostAccess, useValue: options.access },
        FeatureRuntimeEventSource,
        { provide: RuntimeEventSource, useExisting: FeatureRuntimeEventSource },
        RuntimeEventsService,
      ],
    };
  }
  // #endregion
}
