// #region Imports
import type { INestApplication } from '@nestjs/common';
import { LocalRuntimeError } from './LocalRuntimeError.js';
// #endregion

/**
 * Retains partial application ownership when startup and its cleanup both fail.
 *
 * Consumers must preserve the engine and ownership claims. The application/cause
 * are internal recovery evidence and never belong in a transport response or log.
 *
 * @public
 */
export class ApplicationStartupCleanupError extends LocalRuntimeError {
  // #region Fields
  private readonly _application: INestApplication;
  // #endregion

  // #region Ctor

  /**
   * Transfers explicit knowledge of resources whose disposal was not confirmed.
   *
   * @param application - Partially created application that may retain Prisma/resources.
   * @param startupFailure - Original initialization/configuration failure.
   * @param cleanupFailure - Rejected or timed-out application cleanup.
   * @public
   */
  public constructor(
    application: INestApplication,
    startupFailure: unknown,
    cleanupFailure: unknown,
  ) {
    super(
      'RUNTIME_APPLICATION_CLEANUP_UNCONFIRMED',
      'Application startup and cleanup failed. Remaining resources and ownership claims must be preserved.',
      new AggregateError([startupFailure, cleanupFailure]),
    );
    this._application = application;
    Object.defineProperty(this, '_application', { enumerable: false });
    this.name = 'ApplicationStartupCleanupError';
  }

  // #endregion

  // #region Properties

  /**
   * Retains internal ownership without making the application graph enumerable in errors.
   *
   * @returns The partial application for explicit recovery by its owner.
   * @public
   * @readonly
   */
  public get application(): INestApplication {
    return this._application;
  }

  // #endregion
}
