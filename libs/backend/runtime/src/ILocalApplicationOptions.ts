// #region Imports
import type { LocalHostAccess } from '@varynth/backend-core';
import type { IDatabaseModuleOptions } from '@varynth/backend-database';
// #endregion

/**
 * Runtime-owned assembly context after private storage admission.
 *
 * The host retains engine/admission ownership; application construction never binds a listener.
 *
 * @public
 */
export interface ILocalApplicationOptions extends IDatabaseModuleOptions {
  readonly dataDirectory: string;
  readonly access: LocalHostAccess;
  readonly rendererDirectory: string;
}
