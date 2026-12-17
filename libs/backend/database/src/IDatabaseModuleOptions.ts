// #region Imports
import type { PrismaPg } from '@prisma/adapter-pg';
// #endregion

/**
 * A host-owned, single-connection adapter for the one database service.
 *
 * @public
 */
export interface IDatabaseModuleOptions {
  readonly adapter: PrismaPg;
}
