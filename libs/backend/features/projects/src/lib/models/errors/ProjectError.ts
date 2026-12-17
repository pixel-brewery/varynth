/** Safe application policy failure, without storage or provider details. */
export class ProjectError extends Error {
  public constructor(
    public readonly code: string,
    message: string,
    public readonly status: 404 | 409 | 422 = 422,
  ) {
    super(message);
    this.name = 'ProjectError';
  }
}
