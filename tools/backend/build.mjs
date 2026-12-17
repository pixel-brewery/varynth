import { cp, mkdir, rm, writeFile } from 'node:fs/promises';
import { compileBackend } from './compile.mjs';

// Keep only current lazy runtime chunks; this directory contains generated output only.
await rm('dist/apps/backend/api/chunks', { recursive: true, force: true });
const result = await compileBackend({
  entry: 'apps/backend/api/src/main.ts',
  outfile: 'dist/apps/backend/api/main.mjs',
  splitting: true,
});

const hostEntry = Object.values(result.metafile.outputs).find(
  (output) => output.entryPoint === 'apps/backend/api/src/main.ts',
);
if (
  !hostEntry ||
  !hostEntry.imports.some((item) => item.kind === 'dynamic-import') ||
  hostEntry.imports.some((item) => item.external && !item.path.startsWith('node:'))
) {
  throw new Error(
    'The API host must install process admission before lazily loading backend SDKs.',
  );
}

await mkdir('dist/apps/backend/api', { recursive: true });
await rm('dist/apps/backend/api/migrations', { recursive: true, force: true });
await cp('apps/database/prisma/migrations', 'dist/apps/backend/api/migrations', {
  recursive: true,
  errorOnExist: true,
});
const dependencies = [
  ...new Set(
    Object.values(result.metafile.outputs).flatMap((output) =>
      output.imports.filter((item) => item.external).map((item) => item.path),
    ),
  ),
].sort();
await writeFile(
  'dist/apps/backend/api/dependencies.json',
  JSON.stringify(dependencies, null, 2) + '\n',
);
