/**
 * Absolute host-owned storage and packaged migration locations.
 *
 * @public
 */
export interface IEmbeddedDatabaseOptions {
  /** The local engine data directory; never an external PostgreSQL URL. */
  readonly dataDirectory: string;
  /** Directory containing the canonical ordered migration subdirectories. */
  readonly migrationsDirectory: string;
}
