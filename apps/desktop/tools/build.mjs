import { build } from 'esbuild';
import { cp, mkdir, readFile, stat, writeFile } from 'node:fs/promises';

const manifest = JSON.parse(await readFile('package.json', 'utf8'));
const iconFiles = ['varynth.svg', 'varynth.png', 'varynth.icns', 'varynth.ico'];
for (const file of iconFiles) await stat(`apps/desktop/assets/icons/${file}`);

const mainBundle = await build({
  entryPoints: ['apps/desktop/src/main/main.ts'],
  outfile: 'dist/apps/desktop/main.mjs',
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node24',
  packages: 'external',
  tsconfig: 'apps/desktop/tsconfig.app.json',
  metafile: true,
  sourcemap: true,
  logLevel: 'warning',
});
if (
  Object.values(mainBundle.metafile.outputs).some((output) =>
    output.imports.some((entry) => entry.external && entry.path.startsWith('@varynth/')),
  )
)
  throw new Error('Desktop workspace dependencies must be bundled into the native artifact.');
await build({
  entryPoints: ['apps/desktop/src/preload/main.ts'],
  outfile: 'dist/apps/desktop/preload.cjs',
  bundle: true,
  platform: 'node',
  format: 'cjs',
  target: 'node24',
  external: ['electron'],
  define: { __VARYNTH_VERSION__: JSON.stringify(manifest.version) },
  logLevel: 'warning',
});
await mkdir('dist/apps/desktop/assets/icons', { recursive: true });
for (const file of iconFiles)
  await cp(`apps/desktop/assets/icons/${file}`, `dist/apps/desktop/assets/icons/${file}`, {
    dereference: true,
  });
await writeFile(
  'dist/apps/desktop/package.json',
  JSON.stringify(
    {
      name: 'varynth',
      productName: 'Varynth',
      version: manifest.version,
      private: true,
      type: 'module',
      main: 'main.mjs',
    },
    null,
    2,
  ) + '\n',
);
