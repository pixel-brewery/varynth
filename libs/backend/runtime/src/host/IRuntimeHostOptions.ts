// #region Imports
import type { EventEmitter } from 'node:events';
import type { ILocalRuntimeHandle } from '../ILocalRuntimeHandle.js';
import type { IRuntimeHostLaunch } from './IRuntimeHostLaunch.js';
// #endregion

/**
 * Host-owned process/IPC callbacks keep signal admission independent of application imports.
 *
 * @public
 */
export interface IRuntimeHostOptions {
  readonly start: () => Promise<ILocalRuntimeHandle>;
  readonly signals: Pick<EventEmitter, 'on' | 'removeListener'>;
  readonly acknowledgeBooting?: () => void;
  readonly isDisconnected?: () => boolean;
  readonly publishLaunch?: (launch: IRuntimeHostLaunch) => void;
}
