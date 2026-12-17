// #region Imports

import { createHash } from 'node:crypto';
import { cp, lstat, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { basename, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  InstallerFileName,
  IsReleaseVersion,
  NormalizeHttpsOrigin,
  RequireWorkspaceDirectory,
  releaseArchitecture,
  releaseChannels,
  releasePlatforms,
} from './ReleaseContract.mjs';

// #endregion

/**
 * Prepares the flat release asset store, the version manifest and the channel pointers.
 *
 * The input tree holds the per-platform build artifacts (for example
 * `update-darwin-arm64/Varynth-darwin-arm64-1.2.3.dmg`). Exactly one ARM64 installer per
 * platform is accepted; every other file is ignored so maker by-products never leak into
 * the publication.
 *
 * @param {{
 *   inputDirectory: string,
 *   outputDirectory: string,
 *   version: string,
 *   artifactBaseUrl: string,
 *   iconPath: string,
 *   sourceCommit: string,
 *   channel?: 'stable' | 'canary' | 'all',
 *   createdAt?: string,
 *   workspace?: string,
 * }} options Inputs, destination and release identity.
 * @returns {Promise<{manifest: object, channels: string[], outputDirectory: string}>} The written manifest and channel selection.
 * @public
 */
export async function PrepareUpdatePublication({
  inputDirectory,
  outputDirectory,
  version,
  artifactBaseUrl,
  iconPath,
  sourceCommit,
  channel = 'all',
  createdAt = new Date().toISOString(),
  workspace = resolve('.'),
}) {
  if (!IsReleaseVersion(version)) {
    throw new Error('VARYNTH_RELEASE_VERSION must be a numeric major.minor.patch version.');
  }
  if (!['stable', 'canary', 'all'].includes(channel)) {
    throw new Error('VARYNTH_UPDATE_CHANNEL must be stable, canary or all.');
  }
  if (typeof sourceCommit !== 'string' || !/^[a-f0-9]{40}$/u.test(sourceCommit)) {
    throw new Error('The release source commit must be a full lowercase Git object ID.');
  }
  const assetRoot = NormalizeHttpsOrigin(artifactBaseUrl, 'VARYNTH_UPDATE_ARTIFACT_BASE_URL');
  if (!assetRoot.endsWith(`/releases/download/v${version}`)) {
    throw new Error(
      'The artifact base URL must name the GitHub release download path of this version.',
    );
  }
  const input = resolve(workspace, inputDirectory);
  const output = RequireWorkspaceDirectory(outputDirectory, 'VARYNTH_UPDATE_OUTPUT', workspace);
  if (!relative(output, input).startsWith('..') || !relative(input, output).startsWith('..')) {
    throw new Error('The publication input and output directories must not overlap.');
  }
  const channels = channel === 'all' ? [...releaseChannels] : [channel];

  const candidates = await listFiles(input);
  const published = [];
  for (const platform of releasePlatforms) {
    const name = InstallerFileName(platform.id, version);
    const matches = candidates.filter(
      (path) =>
        basename(path) === name &&
        relative(input, path).replaceAll('\\', '/').toLowerCase().includes(platform.id) &&
        relative(input, path).toLowerCase().includes(releaseArchitecture),
    );
    if (matches.length !== 1) {
      throw new Error(
        `The release matrix requires exactly one ${platform.label} ${releaseArchitecture} installer named ${name}; found ${matches.length}.`,
      );
    }
    published.push({ platform: platform.id, source: matches[0], name });
  }

  await rm(output, { recursive: true, force: true });
  const assets = resolve(output, 'assets');
  await mkdir(assets, { recursive: true });
  const files = [];
  for (const file of published) {
    const target = resolve(assets, file.name);
    await cp(file.source, target);
    const bytes = await readFile(target);
    if (bytes.byteLength === 0) throw new Error(`${file.name} is empty.`);
    files.push({
      platform: file.platform,
      architecture: releaseArchitecture,
      name: file.name,
      bytes: bytes.byteLength,
      sha256: createHash('sha256').update(bytes).digest('hex'),
      url: `${assetRoot}/${encodeURIComponent(file.name)}`,
    });
  }

  const manifest = { schemaVersion: 1, version, sourceCommit, createdAt, files };
  const releaseDirectory = resolve(output, 'releases', version);
  await mkdir(resolve(releaseDirectory, 'shared'), { recursive: true });
  await cp(resolve(workspace, iconPath), resolve(releaseDirectory, 'shared', 'varynth.ico'));
  await writeJson(resolve(releaseDirectory, 'manifest.json'), manifest);

  for (const selected of channels) {
    for (const file of files) {
      const directory = resolve(output, 'channels', selected, file.platform, file.architecture);
      await mkdir(directory, { recursive: true });
      await writeJson(resolve(directory, 'installer.json'), InstallerPointer(version, file));
    }
  }

  return { manifest, channels, outputDirectory: output };
}

/**
 * Creates a channel pointer for one manifest entry.
 *
 * @param {string} version Selected release version.
 * @param {{platform: string, architecture: string, name: string, bytes: number, sha256: string, url: string}} file Manifest entry.
 * @returns {object} The `installer.json` document.
 * @public
 */
export function InstallerPointer(version, file) {
  return {
    schemaVersion: 1,
    version,
    platform: file.platform,
    architecture: file.architecture,
    artifact: { name: file.name, bytes: file.bytes, sha256: file.sha256, url: file.url },
  };
}

async function writeJson(path, value) {
  await writeFile(path, `${JSON.stringify(value, undefined, 2)}\n`, 'utf8');
}

async function listFiles(root) {
  const entries = await readdir(root, { recursive: true, withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const path = resolve(entry.parentPath, entry.name);
    if (entry.isSymbolicLink()) throw new Error(`Release input must not contain links: ${path}.`);
    if (entry.isFile() && (await lstat(path)).isFile()) files.push(path);
  }
  return files;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  const result = await PrepareUpdatePublication({
    inputDirectory: process.env['VARYNTH_UPDATE_INPUT'] ?? '.codex-work/release/update-input',
    outputDirectory:
      process.env['VARYNTH_UPDATE_OUTPUT'] ?? '.codex-work/release/update-publication',
    version: process.env['VARYNTH_RELEASE_VERSION'] ?? '',
    artifactBaseUrl: process.env['VARYNTH_UPDATE_ARTIFACT_BASE_URL'] ?? '',
    iconPath: 'apps/desktop/assets/icons/varynth.ico',
    sourceCommit: process.env['VARYNTH_RELEASE_COMMIT'] ?? '',
    channel: process.env['VARYNTH_UPDATE_CHANNEL'] ?? 'all',
  });
  process.stdout.write(
    `${JSON.stringify({
      event: 'update.publication.prepared',
      version: result.manifest.version,
      channels: result.channels,
      artifactCount: result.manifest.files.length,
    })}\n`,
  );
}
