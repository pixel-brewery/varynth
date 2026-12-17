import { writeFile } from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';
if (process.env['VARYNTH_FIXTURE_EARLY_CANCEL'] === 'true') {
  // Model ESM loading before private IPC listeners exist. The parent's first
  // request can be lost here; booting acknowledges safe redelivery afterwards.
  await delay(30);
  let stopping = false;
  process.on('message', (message) => {
    if (message?.type === 'varynth:shutdown' && message.version === 1) stopping = true;
  });
  process.send?.({ type: 'varynth:booting', version: 1 });
  await delay(120);
  if (!stopping) throw new Error('The fixture expected startup cancellation.');
  await writeFile(process.env['VARYNTH_FIXTURE_SHUTDOWN'], 'graceful-before-ready');
  process.disconnect();
} else {
  const reused = process.env['VARYNTH_FIXTURE_REUSED'] === 'true';
  const origin = process.env['VARYNTH_FIXTURE_ORIGIN'] ?? 'http://127.0.0.1:4180';
  const dataDirectory = process.env['VARYNTH_FIXTURE_DATA_DIR'];
  process.stdout.write(
    JSON.stringify({
      application: 'varynth',
      origin,
      launchUrl: `${origin}/__host/launch?token=${'a'.repeat(43)}`,
      reused,
      ...(dataDirectory ? { dataDirectory } : {}),
    }) + '\n',
  );
  if (reused) process.exit(0);
  process.on('message', async (message) => {
    if (message?.type === 'varynth:shutdown' && message.version === 1) {
      await writeFile(process.env['VARYNTH_FIXTURE_SHUTDOWN'], 'graceful');
      if (process.env['VARYNTH_FIXTURE_CLEANUP_FAILED'] === 'true') process.exitCode = 1;
      process.disconnect();
    }
  });
}
