// #region Imports
import type { ILocalRuntimeHandle } from '../ILocalRuntimeHandle.js';
import type { IRuntimeHostOptions } from './IRuntimeHostOptions.js';
// #endregion

/**
 * Installs private stop admission before application imports, migration or launch publication.
 *
 * This lightweight owner has no runtime dependency on Nest, persistence or features.
 * The host supplies lazy startup and private IPC without exposing launch grants to logs.
 *
 * @param options - Process signals, lazy startup and optional private launch publication.
 * @returns Completion after owned shutdown or attachment detachment.
 * @public
 */
export async function runRuntimeHost(options: IRuntimeHostOptions): Promise<void> {
  let stopRequested = false;
  let runtime: ILocalRuntimeHandle | undefined;
  let stopping: Promise<void> | undefined;
  const stopOwnedRuntime = (): Promise<void> => {
    if (!runtime || runtime.reused) return Promise.resolve();
    stopping ??= runtime.stop();
    // A signal may request cleanup while start()/launch creation is still awaited.
    void stopping.catch(() => undefined);
    return stopping;
  };
  const requestStop = (): void => {
    stopRequested = true;
    void stopOwnedRuntime();
  };
  const onMessage = (message: unknown): void => {
    if (
      message !== null &&
      typeof message === 'object' &&
      'type' in message &&
      message.type === 'varynth:shutdown' &&
      'version' in message &&
      message.version === 1 &&
      Object.keys(message).length === 2
    )
      requestStop();
  };
  options.signals.on('SIGINT', requestStop);
  options.signals.on('SIGTERM', requestStop);
  options.signals.on('disconnect', requestStop);
  options.signals.on('message', onMessage);
  try {
    // A parent may have sent IPC before ESM evaluation installed these listeners.
    // Its pending request is redelivered only after this acknowledgement.
    options.acknowledgeBooting?.();
    if (options.isDisconnected?.()) requestStop();
    if (stopRequested) return;
    runtime = await options.start();
    if (stopRequested) {
      await stopOwnedRuntime();
      return;
    }
    if (options.publishLaunch) {
      try {
        const launchUrl = await runtime.requestLaunchUrl();
        if (!stopRequested)
          options.publishLaunch({
            application: 'varynth',
            origin: runtime.origin,
            launchUrl,
            reused: runtime.reused,
            dataDirectory: runtime.dataDirectory,
          });
      } catch (error) {
        if (!stopRequested) throw error;
      }
    }
    if (stopRequested) {
      await stopOwnedRuntime();
      return;
    }
    if (!runtime.reused) await runtime.stopped;
  } finally {
    try {
      await stopOwnedRuntime();
    } finally {
      options.signals.removeListener('SIGINT', requestStop);
      options.signals.removeListener('SIGTERM', requestStop);
      options.signals.removeListener('disconnect', requestStop);
      options.signals.removeListener('message', onMessage);
    }
  }
}
