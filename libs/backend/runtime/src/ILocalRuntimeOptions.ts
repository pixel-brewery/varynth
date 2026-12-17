// #region Imports
import type { INestApplication } from '@nestjs/common';
import type { ILocalApplicationOptions } from './ILocalApplicationOptions.js';
// #endregion

/**
 * Explicit host paths and application factory keep the runtime independent of executable entries.
 *
 * @public
 */
export interface ILocalRuntimeOptions {
  readonly dataDirectory: string;
  readonly migrationsDirectory: string;
  readonly rendererDirectory: string;
  readonly port?: number;
  readonly createApplication: (options: ILocalApplicationOptions) => Promise<INestApplication>;
}
