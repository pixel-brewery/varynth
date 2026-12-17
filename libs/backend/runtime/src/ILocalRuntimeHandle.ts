/** A process owns the runtime it started; attached clients never shut down that other owner. */
export interface ILocalRuntimeHandle {
  readonly origin: string;
  readonly dataDirectory: string;
  readonly instanceId: string;
  readonly reused: boolean;
  readonly stopped: Promise<void>;
  requestLaunchUrl(): Promise<string>;
  stop(): Promise<void>;
}
