/** Safe host-facing failure; causes and private descriptor contents are never printed by bootstrap. */
export class LocalRuntimeError extends Error {
  public constructor(
    public readonly code: string,
    message: string,
    cause?: unknown,
  ) {
    super(message, { cause });
    this.name = 'LocalRuntimeError';
  }
}
