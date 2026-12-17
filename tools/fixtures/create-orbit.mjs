import { build } from 'esbuild';
import { randomUUID } from 'node:crypto';
import { mkdir, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
const work = join(root, '.codex-work/fixtures', randomUUID());
await mkdir(work, { recursive: true, mode: 0o700 });
try {
  const modulePath = join(work, 'orbit.mjs');
  await build({
    entryPoints: [join(root, 'tools/fixtures/createOrbitArchive.ts')],
    outfile: modulePath,
    bundle: true,
    platform: 'node',
    format: 'esm',
    target: 'node24',
    packages: 'external',
    logLevel: 'silent',
  });
  const { generateOrbitArchive } = await import(pathToFileURL(modulePath).href);
  await generateOrbitArchive(root);
  process.stdout.write(
    'Orbit example generated and round-trip verified: 24 tokens, six aliases, two contexts, three components.\n',
  );
} finally {
  await rm(work, { recursive: true, force: true });
}
