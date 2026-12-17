// #region Imports

import { MakerDeb } from '@electron-forge/maker-deb';
import { MakerDMG } from '@electron-forge/maker-dmg';
import { MakerSquirrel } from '@electron-forge/maker-squirrel';
import { createHash } from 'node:crypto';
import { cp, lstat, mkdir, readFile, realpath, rm, writeFile } from 'node:fs/promises';
import { basename, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  InstallerFileName,
  IsReleaseVersion,
  NormalizeHttpsOrigin,
  releaseArchitecture,
} from '../../../tools/release/ReleaseContract.mjs';

// #endregion

const root = fileURLToPath(new URL('../../../', import.meta.url));
const icons = join(root, 'apps/desktop/assets/icons');
const macosFirstLaunchGuide = join(
  root,
  'apps/desktop/resources/macos/Read me first - Open Varynth.txt',
);
const productName = 'Varynth';

/**
 * Retries the transient lost-mount failure of `hdiutil detach` and returns the DMG.
 */
class MakerDMGWithDetachRetry extends MakerDMG {
  async make(options) {
    const maximumAttempts = 3;
    for (let attempt = 1; ; attempt += 1) {
      try {
        const artifacts = await super.make(options);
        if (artifacts.length !== 1) throw new Error('Expected exactly one macOS disk image.');
        return artifacts;
      } catch (error) {
        const message = error instanceof Error ? error.message : '';
        const lostMount =
          /hdiutil detach \/Volumes\/Varynth(?: \d+)?\s/u.test(message) &&
          message.includes('hdiutil: detach failed - No such file or directory');
        if (!lostMount || attempt === maximumAttempts) throw error;
        console.warn(`Retrying Varynth DMG creation (${attempt + 1}/${maximumAttempts}).`);
      }
    }
  }
}

/**
 * Creates the Electron Forge maker for one platform's ARM64 installer.
 *
 * Packaging stays with `package.mjs` (its staged runtime closure and ad-hoc macOS seal);
 * the makers only wrap that packaged application. No signing identity, certificate or
 * notarization option is configured: macOS keeps the packager's ad-hoc seal, Windows and
 * Debian installers are unsigned.
 *
 * @param {{platform: string, version: string, updateBaseUrl?: string}} options Target platform, release version and optional update origin.
 * @returns {MakerDMG | MakerSquirrel | MakerDeb} The configured maker.
 * @public
 */
export function CreateInstallerMaker({ platform, version, updateBaseUrl }) {
  if (!IsReleaseVersion(version)) throw new Error('A numeric release version is required.');
  const name = InstallerFileName(platform, version);
  switch (platform) {
    case 'darwin':
      return new MakerDMGWithDetachRetry(() => ({
        name: basename(name, '.dmg'),
        title: productName,
        icon: join(icons, 'varynth.icns'),
        format: 'UDZO',
        contents: ({ appPath }) => [
          { x: 320, y: 120, type: 'file', path: macosFirstLaunchGuide },
          { x: 192, y: 344, type: 'file', path: appPath },
          { x: 448, y: 344, type: 'link', path: '/Applications' },
        ],
        additionalDMGOptions: { window: { size: { width: 658, height: 498 } } },
      }));
    case 'win32': {
      const origin = updateBaseUrl
        ? NormalizeHttpsOrigin(updateBaseUrl, 'VARYNTH_UPDATE_BASE_URL')
        : undefined;
      return new MakerSquirrel({
        name: 'varynth',
        title: productName,
        exe: `${productName}.exe`,
        setupExe: name,
        setupIcon: join(icons, 'varynth.ico'),
        authors: 'Pixel Brewery',
        owners: 'Pixel Brewery',
        description: 'Local design-system management for browser and desktop.',
        noMsi: true,
        // The Control Panel icon is served beside the immutable version manifest.
        ...(origin ? { iconUrl: `${origin}/releases/${version}/shared/varynth.ico` } : {}),
      });
    }
    case 'linux':
      return new MakerDeb({
        options: {
          name: 'varynth',
          productName,
          genericName: 'Design-system workspace',
          bin: productName,
          icon: join(icons, 'varynth.png'),
          maintainer: 'Pixel Brewery',
          homepage: 'https://pixel-brewery.github.io/varynth/',
          categories: ['Development'],
          section: 'devel',
        },
      });
    default:
      throw new Error(`Varynth publishes no installer for ${platform}.`);
  }
}

/**
 * Wraps the packaged host artifact recorded by `package.mjs` in its platform installer.
 *
 * @param {{updateBaseUrl?: string}} [options] Optional update origin for the Windows Control Panel icon.
 * @returns {Promise<{platform: string, architecture: string, version: string, name: string, bytes: number, sha256: string, path: string}>} The installer record.
 * @public
 */
export async function MakeInstaller({ updateBaseUrl } = {}) {
  const native = join(root, '.codex-work/native');
  const manifest = JSON.parse(await readFile(join(root, 'package.json'), 'utf8'));
  const artifactRecord = JSON.parse(await readFile(join(native, 'artifact.json'), 'utf8'));
  if (
    artifactRecord.application !== 'varynth' ||
    artifactRecord.platform !== process.platform ||
    artifactRecord.arch !== process.arch
  ) {
    throw new Error('Package the host application with apps/desktop/tools/package.mjs first.');
  }
  if (process.arch !== releaseArchitecture) {
    throw new Error(`Varynth installers are produced for ${releaseArchitecture} only.`);
  }
  const output = await realpath(join(native, 'out'));
  const artifact = await admitted(join(root, artifactRecord.artifact), output);
  const resources = await admitted(join(root, artifactRecord.resources), artifact);
  const packageJSON = JSON.parse(await readFile(join(resources, 'package.json'), 'utf8'));
  if (packageJSON.version !== manifest.version) {
    throw new Error('The packaged application is older than the workspace version; repackage it.');
  }
  const version = manifest.version;
  const name = InstallerFileName(process.platform, version);
  const maker = CreateInstallerMaker({ platform: process.platform, version, updateBaseUrl });
  await maker.prepareConfig(releaseArchitecture);
  if (!maker.isSupportedOnCurrentPlatform()) {
    throw new Error(`The ${maker.name} maker is unavailable on this host.`);
  }
  maker.ensureExternalBinariesExist();

  const makeDirectory = join(output, 'make');
  const installerDirectory = join(native, 'installer');
  await rm(makeDirectory, { recursive: true, force: true });
  await rm(installerDirectory, { recursive: true, force: true });
  const results = await maker.make({
    dir: artifact,
    makeDir: makeDirectory,
    appName: productName,
    targetPlatform: process.platform,
    targetArch: releaseArchitecture,
    forgeConfig: { packagerConfig: { executableName: productName } },
    packageJSON,
  });
  const matches = results.filter((path) => basename(path) === name);
  if (matches.length !== 1) throw new Error(`The ${maker.name} maker did not produce ${name}.`);
  await mkdir(installerDirectory, { recursive: true, mode: 0o700 });
  const destination = join(installerDirectory, name);
  await cp(matches[0], destination);
  const bytes = await readFile(destination);
  const record = {
    platform: process.platform,
    architecture: releaseArchitecture,
    version,
    name,
    bytes: bytes.byteLength,
    sha256: createHash('sha256').update(bytes).digest('hex'),
    path: relative(root, destination).split(sep).join('/'),
  };
  await writeFile(join(native, 'installer.json'), `${JSON.stringify(record, undefined, 2)}\n`);
  return record;
}

async function admitted(path, parent) {
  const actual = await realpath(path);
  const inside = relative(parent, actual);
  if (!inside || inside === '..' || inside.startsWith(`..${sep}`) || isAbsolute(inside)) {
    throw new Error('The recorded artifact lies outside the packaging output.');
  }
  if (!(await lstat(actual)).isDirectory()) throw new Error('The recorded artifact is incomplete.');
  return actual;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  const record = await MakeInstaller({ updateBaseUrl: process.env['VARYNTH_UPDATE_BASE_URL'] });
  process.stdout.write(`${JSON.stringify({ event: 'desktop.installer.created', ...record })}\n`);
}
