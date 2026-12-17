/** Safe, stable failures; provider messages and causes never cross the HTTP boundary. */
export class AssistanceError extends Error {
  public constructor(
    public readonly code: string,
    public readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = 'AssistanceError';
  }
}
