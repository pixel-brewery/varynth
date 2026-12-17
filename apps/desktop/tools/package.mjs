import { packager } from '@electron/packager';
import { cp, mkdir, readFile, realpath, rm, stat, writeFile } from 'node:fs/promises';
import { builtinModules, createRequire } from 'node:module';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../../', import.meta.url));
const native = join(root, '.codex-work/native');
const staging = join(native, 'staging');
const output = join(native, 'out');
const temporary = join(native, 'tmp');
const built = join(root, 'dist/apps');
const manifest = JSON.parse(await readFile(join(root, 'package.json'), 'utf8'));
const builtins = new Set([
  ...builtinModules,
  ...builtinModules.map((name) => `node:${name}`),
  'electron',
]);
const iconFiles = ['varynth.svg', 'varynth.png', 'varynth.icns', 'varynth.ico'];

for (const file of [
  'desktop/main.mjs',
  'desktop/preload.cjs',
  'backend/api/main.mjs',
  'backend/api/dependencies.json',
  'web/portal/browser/index.html',
])
  await stat(join(built, file));
for (const file of iconFiles) await stat(join(built, 'desktop/assets/icons', file));
await rm(staging, { recursive: true, force: true });
await mkdir(staging, { recursive: true, mode: 0o700 });
await mkdir(temporary, { recursive: true, mode: 0o700 });
await cp(join(built, 'desktop/main.mjs'), join(staging, 'main.mjs'));
await cp(join(built, 'desktop/preload.cjs'), join(staging, 'preload.cjs'));
await mkdir(join(staging, 'assets/icons'), { recursive: true });
for (const file of iconFiles)
  await cp(join(built, 'desktop/assets/icons', file), join(staging, 'assets/icons', file), {
    dereference: true,
  });
await cp(join(built, 'backend/api'), join(staging, 'backend'), {
  recursive: true,
  filter: (path) => !path.endsWith('.map'),
});
await cp(join(built, 'web/portal/browser'), join(staging, 'web'), { recursive: true });
await writeFile(
  join(staging, 'package.json'),
  JSON.stringify(
    {
      name: 'varynth',
      productName: 'Varynth',
      version: manifest.version,
      private: true,
      type: 'module',
      main: 'main.mjs',
      description: 'Local design-system management for browser and desktop.',
      // Installer makers read publisher metadata from the packaged manifest.
      author: manifest.author,
      homepage: manifest.homepage,
      license: manifest.license,
    },
    null,
    2,
  ) + '\n',
);

const imports = JSON.parse(await readFile(join(built, 'backend/api/dependencies.json'), 'utf8'));
if (!Array.isArray(imports) || !imports.every((item) => typeof item === 'string'))
  throw new Error('The built backend dependency inventory is invalid.');
const installedModules = await realpath(join(root, 'node_modules'));
const seen = new Set();
const inventory = [];
for (const name of [
  ...new Set([...imports.map(packageName), '@nestjs/platform-express', 'zod']),
].filter(Boolean))
  await copyDependency(name, join(root, 'package.json'), true);
// Archipel's public Prisma client consumes the generated default client, not a handwritten projection.
await cp(join(installedModules, '.prisma/client'), join(staging, 'node_modules/.prisma/client'), {
  recursive: true,
});
for (const notice of ['THIRD_PARTY_NOTICES.md', 'LICENSE']) {
  try {
    await cp(join(root, notice), join(staging, notice));
  } catch (error) {
    if (error?.code !== 'ENOENT') throw error;
  }
}
await writeFile(
  join(staging, 'runtime-dependencies.json'),
  JSON.stringify(
    inventory.sort((left, right) => left.path.localeCompare(right.path)),
    null,
    2,
  ) + '\n',
);

const paths = await packager({
  dir: staging,
  out: output,
  tmpdir: temporary,
  name: 'Varynth',
  appBundleId: 'de.pixelbrewery.varynth',
  appVersion: manifest.version,
  appCopyright: `Copyright © ${manifest.author}`,
  win32metadata: {
    CompanyName: 'Pixel Brewery',
    FileDescription: 'Varynth',
    ProductName: 'Varynth',
  },
  // Apple Silicon needs a complete bundle seal even without publisher trust. The
  // ad-hoc identity has no Team ID, so Hardened Runtime library validation would
  // reject the embedded Electron Framework; no certificate or notarization is used.
  osxSign:
    process.platform === 'darwin'
      ? {
          identity: '-',
          identityValidation: false,
          optionsForFile: () => ({ hardenedRuntime: false }),
          continueOnError: false,
        }
      : undefined,
  electronVersion: manifest.dependencies.electron ?? manifest.devDependencies.electron,
  platform: process.platform,
  arch: process.arch,
  overwrite: true,
  prune: false,
  asar: false,
  icon:
    process.platform === 'darwin'
      ? join(staging, 'assets/icons/varynth.icns')
      : process.platform === 'win32'
        ? join(staging, 'assets/icons/varynth.ico')
        : undefined,
  download: { cacheRoot: join(native, 'electron-cache') },
});
if (!Array.isArray(paths) || paths.length !== 1)
  throw new Error('The packager did not return exactly one host artifact.');
const artifact = paths[0];
const resources =
  process.platform === 'darwin'
    ? join(artifact, 'Varynth.app/Contents/Resources/app')
    : join(artifact, 'resources/app');
for (const file of [
  'main.mjs',
  'preload.cjs',
  'backend/main.mjs',
  'backend/migrations/migration_lock.toml',
  'web/index.html',
  'node_modules/@prisma/client/package.json',
  'node_modules/.prisma/client/package.json',
])
  await stat(join(resources, file));
for (const file of iconFiles) await stat(join(resources, 'assets/icons', file));
await writeFile(
  join(native, 'artifact.json'),
  JSON.stringify(
    {
      application: 'varynth',
      platform: process.platform,
      arch: process.arch,
      artifact: relative(root, artifact),
      resources: relative(root, resources),
    },
    null,
    2,
  ) + '\n',
);
console.log(`Verified unpacked Varynth artifact: ${relative(root, artifact)}`);

function packageName(specifier) {
  if (builtins.has(specifier) || specifier.startsWith('node:')) return undefined;
  if (specifier.startsWith('.') || specifier.startsWith('/'))
    throw new Error('A built dependency cannot refer to a source checkout.');
  return specifier.startsWith('@')
    ? specifier.split('/').slice(0, 2).join('/')
    : specifier.split('/')[0];
}

async function copyDependency(name, parent, required) {
  if (builtins.has(name) || name.startsWith('@types/')) return;
  const parentRequire = createRequire(parent);
  let entry;
  try {
    entry = parentRequire.resolve(`${name}/package.json`);
  } catch {
    try {
      entry = parentRequire.resolve(name);
    } catch (cause) {
      // Type-only distributions can export neither package.json nor a JavaScript entry.
      // Resolve their exact installed metadata without importing/executing the package.
      for (const searchPath of parentRequire.resolve.paths(name) ?? []) {
        const candidate = join(searchPath, name, 'package.json');
        try {
          const distribution = JSON.parse(await readFile(candidate, 'utf8'));
          if (distribution.name === name) {
            entry = candidate;
            break;
          }
        } catch (error) {
          if (error?.code !== 'ENOENT') throw error;
        }
      }
      if (!entry) {
        if (!required) return;
        throw new Error(`Required runtime dependency is unavailable: ${name}`, { cause });
      }
    }
  }
  let directory = dirname(entry);
  let metadata;
  for (;;) {
    try {
      const candidate = JSON.parse(await readFile(join(directory, 'package.json'), 'utf8'));
      if (candidate.name === name) {
        metadata = candidate;
        break;
      }
    } catch (error) {
      if (error?.code !== 'ENOENT') throw error;
    }
    const parentDirectory = dirname(directory);
    if (parentDirectory === directory)
      throw new Error(`Could not find the manifest for runtime dependency: ${name}`);
    directory = parentDirectory;
  }
  directory = await realpath(directory);
  if (seen.has(directory)) return;
  const local = relative(installedModules, directory);
  if (!local || local.startsWith(`..${sep}`) || local === '..' || isAbsolutePath(local))
    throw new Error('A runtime dependency resolves outside the installed distribution tree.');
  seen.add(directory);
  const destination = join(staging, 'node_modules', local);
  await cp(directory, destination, {
    recursive: true,
    dereference: true,
    filter: (path) => !relative(directory, path).split(sep).includes('node_modules'),
  });
  inventory.push({
    name: metadata.name,
    version: metadata.version,
    path: `node_modules/${local.split(sep).join('/')}`,
  });
  const optional = new Set(Object.keys(metadata.optionalDependencies ?? {}));
  for (const dependency of Object.keys(metadata.dependencies ?? {}))
    await copyDependency(dependency, join(directory, 'package.json'), !optional.has(dependency));
  for (const dependency of optional)
    await copyDependency(dependency, join(directory, 'package.json'), false);
  for (const dependency of Object.keys(metadata.peerDependencies ?? {}))
    await copyDependency(dependency, join(directory, 'package.json'), false);
}

function isAbsolutePath(path) {
  return resolve(path) === path;
}
