// #region Imports
import { Module, type DynamicModule } from '@nestjs/common';
import { ConfigService } from '@pixel-brewery/archipel-platform-configuration';
import {
  DatabaseService,
  DB_AUTO_CONNECTION,
  PrismaService,
} from '@pixel-brewery/archipel-platform-database';
import type { IDatabaseModuleOptions } from './IDatabaseModuleOptions.js';
// #endregion

/**
 * Composes one public Archipel client and its Prisma service alias.
 *
 * @public
 */
@Module({})
export class DatabaseModule {
  // #region Methods
  /**
   * Registers the host-owned adapter with one managed client lifecycle.
   *
   * @param options - Adapter owned by the local runtime.
   * @returns The global database module.
   * @public
   */
  public static forRoot(options: IDatabaseModuleOptions): DynamicModule {
    return {
      module: DatabaseModule,
      global: true,
      providers: [
        {
          provide: DatabaseService,
          inject: [ConfigService],
          useFactory: (configuration: ConfigService): DatabaseService => {
            // In the consumed Archipel version true disables both lifecycle hooks.
            if (configuration.tryGet<boolean>(DB_AUTO_CONNECTION.key, true) !== false) {
              throw new Error(
                'DB_AUTO_CONNECTION must be false to manage the embedded client lifecycle.',
              );
            }
            return new DatabaseService(configuration, { adapter: options.adapter });
          },
        },
        { provide: PrismaService, useExisting: DatabaseService },
      ],
      exports: [DatabaseService, PrismaService],
    };
  }
  // #endregion
}
