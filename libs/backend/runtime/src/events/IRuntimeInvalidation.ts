/**
 * Advisory transport envelope; feature payloads remain owned by their producers.
 *
 * @public
 */
export interface IRuntimeInvalidation {
  readonly action: `${string}:${string}`;
  readonly payload: unknown;
}
