/**
 * A safe startup or shutdown failure that retains the existing database.
 *
 * @public
 */
export class EmbeddedDatabaseError extends Error {
  // #region Ctor
  /**
   * Creates a failure with a stable machine-readable code.
   *
   * @param code - Startup or shutdown failure code.
   * @param message - Safe explanation without database content.
   * @param cause - Underlying failure for the owning runtime.
   * @public
   */
  public constructor(
    public readonly code: string,
    message: string,
    cause?: unknown,
  ) {
    super(message, { cause });
    this.name = 'EmbeddedDatabaseError';
  }
  // #endregion
}
