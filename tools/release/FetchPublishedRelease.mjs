// #region Imports

import { createHash } from 'node:crypto';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import { basename, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ValidateReleaseManifest } from './CollectDownloadMetadata.mjs';
import {
  IsReleaseVersion,
  NormalizeHttpsOrigin,
  RequireWorkspaceDirectory,
  releaseRepository,
} from './ReleaseContract.mjs';

// #endregion

const maximumManifestBytes = 256 * 1024;
const maximumInstallerBytes = 2 * 1024 * 1024 * 1024;

/**
 * Downloads an already published release and proves its bytes match the recorded manifest.
 *
 * Selecting Stable never rebuilds or re-signs anything: the published installers are
 * fetched from their advertised URLs and matched against the size and SHA-256 that the
 * publishing run recorded before any channel may point at them.
 *
 * @param {{version: string, baseUrl: string, outputDirectory: string, request?: typeof fetch, workspace?: string}} options
 * Version to verify, update origin and a dedicated download directory inside the workspace.
 * @returns {Promise<{version: string, sourceCommit: string, artifactCount: number}>} Verified release identity.
 * @public
 */
export async function FetchPublishedRelease({
  version,
  baseUrl,
  outputDirectory,
  request = fetch,
  workspace = resolve('.'),
}) {
  if (!IsReleaseVersion(version)) {
    throw new Error('VARYNTH_RELEASE_VERSION must be a numeric major.minor.patch version.');
  }
  const origin = NormalizeHttpsOrigin(baseUrl, 'VARYNTH_UPDATE_BASE_URL');
  const output = RequireWorkspaceDirectory(outputDirectory, 'VARYNTH_UPDATE_INPUT', workspace);
  const manifestBytes = await fetchBytes(
    request,
    `${origin}/releases/${version}/manifest.json`,
    maximumManifestBytes,
  );
  const manifest = JSON.parse(manifestBytes.toString('utf8'));
  ValidateReleaseManifest(manifest, version, `https://github.com/${releaseRepository}`);

  await rm(output, { recursive: true, force: true });
  for (const file of manifest.files) {
    const bytes = await fetchBytes(request, file.url, maximumInstallerBytes);
    if (bytes.byteLength !== file.bytes) {
      throw new Error(`${file.name} does not match the byte count published for ${version}.`);
    }
    if (createHash('sha256').update(bytes).digest('hex') !== file.sha256) {
      throw new Error(`${file.name} does not match the checksum published for ${version}.`);
    }
    const directory = resolve(output, `${file.platform}-${file.architecture}`);
    await mkdir(directory, { recursive: true });
    await writeFile(resolve(directory, basename(file.name)), bytes);
  }
  return { version, sourceCommit: manifest.sourceCommit, artifactCount: manifest.files.length };
}

async function fetchBytes(request, url, limit) {
  const response = await request(url, { redirect: 'follow', credentials: 'omit' });
  if (!response.ok) {
    await response.body?.cancel();
    throw new Error(`${url} responded with HTTP ${response.status}.`);
  }
  const advertised = response.headers.get('content-length');
  if (advertised && Number(advertised) > limit) {
    await response.body?.cancel();
    throw new Error(`${url} exceeds its size limit.`);
  }
  const bytes = Buffer.from(await response.arrayBuffer());
  if (bytes.byteLength > limit) throw new Error(`${url} exceeds its size limit.`);
  return bytes;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  const result = await FetchPublishedRelease({
    version: process.env['VARYNTH_RELEASE_VERSION'] ?? '',
    baseUrl: process.env['VARYNTH_UPDATE_BASE_URL'] ?? '',
    outputDirectory: process.env['VARYNTH_UPDATE_INPUT'] ?? '.codex-work/release/update-input',
  });
  process.stdout.write(`${JSON.stringify({ event: 'release.download.verified', ...result })}\n`);
}
