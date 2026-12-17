/**
 * Packaged locations supplied by an executable host, never inferred from a library source path.
 *
 * @public
 */
export interface IRuntimeHostPaths {
  readonly migrationsDirectory: string;
  readonly rendererDirectory: string;
}
