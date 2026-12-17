// #region Imports
import { runRuntimeHost } from '@varynth/backend-runtime/host';
import { fileURLToPath } from 'node:url';
// #endregion

/** Explicit launcher IPC: stdout contains a one-use launch URL only when requested by the host. */
let RuntimeError: typeof import('@varynth/backend-runtime').LocalRuntimeError | undefined;

const main = (): Promise<void> =>
  runRuntimeHost({
    signals: process,
    acknowledgeBooting: () => {
      if (process.send && process.connected)
        process.send({ type: 'varynth:booting', version: 1 }, () => undefined);
    },
    isDisconnected: () => !!process.send && !process.connected,
    start: async () => {
      // Heavy composition loads only after stop/disconnect admission is installed.
      const runtime = await import('@varynth/backend-runtime');
      RuntimeError = runtime.LocalRuntimeError;
      return runtime.startLocalRuntime(
        runtime.resolveRuntimeOptions({
          migrationsDirectory: fileURLToPath(new URL('./migrations/', import.meta.url)),
          rendererDirectory: fileURLToPath(new URL('../../web/portal/browser/', import.meta.url)),
        }),
      );
    },
    ...(process.argv.includes('--print-launch-url')
      ? ({
          publishLaunch: (launch) => {
            process.stdout.write(`${JSON.stringify(launch)}\n`);
          },
        } satisfies Pick<
          import('@varynth/backend-runtime/host').IRuntimeHostOptions,
          'publishLaunch'
        >)
      : {}),
  });

void main().catch((error: unknown) => {
  process.stderr.write(
    RuntimeError && error instanceof RuntimeError
      ? `${error.code}: ${error.message}\n`
      : 'Varynth local runtime failed to start. No private error details were logged.\n',
  );
  process.exitCode = 1;
});
