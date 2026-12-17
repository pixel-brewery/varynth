/** A transport-independent failure which the application can map to its API. */
export class DesignDomainError extends Error {
  public constructor(
    public readonly code: string,
    message: string,
    public readonly diagnostics: DesignDiagnostic[] = [],
  ) {
    super(message);
    this.name = 'DesignDomainError';
  }
}

/** A diagnostic is never substituted for a resolved token value. */
export type DesignDiagnostic = {
  severity: 'error' | 'warning';
  code: string;
  message: string;
  path?: string;
  contextId?: string;
};
