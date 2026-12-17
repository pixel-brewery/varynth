export interface IPluginExecution {
  readonly source: string;
  readonly input: unknown;
}

/** Browser isolation is a host adapter; presenters never own iframe or Worker objects. */
export abstract class PluginExecutionPort {
  public abstract readonly supported: boolean;
  public abstract run(input: IPluginExecution, signal: AbortSignal): Promise<unknown>;
}
