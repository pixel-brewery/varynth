// #region Imports
import { LocalRuntimeError } from './LocalRuntimeError.js';
// #endregion

/**
 * Confirms one runtime-owned resource close within the established ten-second grace.
 *
 * The caller retains dependent resources and claims if disposal cannot be confirmed.
 *
 * @param close - One actual resource owner's cleanup operation.
 * @param resource - Safe technical resource label without private values.
 * @returns Confirmed cleanup or a typed timeout; underlying work is never claimed cancelled.
 * @public
 */
export async function closeWithinDeadline(
  close: () => Promise<void>,
  resource: string,
): Promise<void> {
  let timer: NodeJS.Timeout | undefined;
  try {
    await Promise.race([
      close(),
      new Promise<never>((_resolve, reject) => {
        timer = setTimeout(
          () =>
            reject(
              new LocalRuntimeError(
                'RUNTIME_SHUTDOWN_TIMEOUT',
                `The ${resource} did not close within ten seconds.`,
              ),
            ),
          10_000,
        );
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}
