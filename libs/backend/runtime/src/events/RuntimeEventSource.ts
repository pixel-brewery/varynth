// #region Imports
import type { Observable } from 'rxjs';
import type { IRuntimeInvalidation } from './IRuntimeInvalidation.js';
// #endregion

/**
 * Runtime port for already committed feature invalidations.
 *
 * @public
 */
export abstract class RuntimeEventSource {
  /**
   * Supplies advisory events without owning feature transactions or snapshots.
   *
   * @public
   * @readonly
   */
  public abstract get events(): Observable<IRuntimeInvalidation>;
}
