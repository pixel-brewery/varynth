// #region Imports

import { readFile } from 'node:fs/promises';
import { isAbsolute, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { IsReleaseVersion, NormalizeHttpsOrigin, releaseArchitecture } from './ReleaseContract.mjs';

// #endregion

/**
 * Verifies that the packaged application carries the release version and update origin.
 *
 * The update origin is compiled into Electron Main as a string literal, so the packaged
 * `main.mjs` must contain exactly the configured origin. A release build without an
 * explicit origin is rejected.
 *
 * @param {{workspace?: string, expectedVersion: string, updateBaseUrl: string, platform?: string, architecture?: string}} options
 * Workspace containing `.codex-work/native/artifact.json` and the expected release identity.
 * @returns {Promise<{platform: string, architecture: string, version: string, resources: string}>} The verified artifact.
 * @public
 */
export async function VerifyReleasePackage({
  workspace = resolve('.'),
  expectedVersion,
  updateBaseUrl,
  platform = process.platform,
  architecture = process.arch,
}) {
  if (!IsReleaseVersion(expectedVersion)) {
    throw new Error('RELEASE_VERSION must be a numeric major.minor.patch version.');
  }
  const origin = NormalizeHttpsOrigin(updateBaseUrl, 'VARYNTH_UPDATE_BASE_URL');
  if (architecture !== releaseArchitecture) {
    throw new Error(`Release packages are built on ${releaseArchitecture} runners only.`);
  }
  const project = JSON.parse(await readFile(resolve(workspace, 'package.json'), 'utf8'));
  if (project.version !== expectedVersion) {
    throw new Error(`The checked-out version ${project.version} is not ${expectedVersion}.`);
  }
  const artifact = JSON.parse(
    await readFile(resolve(workspace, '.codex-work/native/artifact.json'), 'utf8'),
  );
  if (
    artifact.application !== 'varynth' ||
    artifact.platform !== platform ||
    artifact.arch !== architecture ||
    typeof artifact.resources !== 'string'
  ) {
    throw new Error('The packaged artifact does not match this release runner.');
  }
  const resources = resolve(workspace, artifact.resources);
  const native = resolve(workspace, '.codex-work/native/out');
  const inside = relative(native, resources);
  if (!inside || inside === '..' || inside.startsWith(`..${sep}`) || isAbsolute(inside)) {
    throw new Error('The packaged resources must stay inside the packaging output.');
  }
  const packaged = JSON.parse(await readFile(resolve(resources, 'package.json'), 'utf8'));
  if (packaged.version !== expectedVersion) {
    throw new Error(`The packaged version ${packaged.version} is not ${expectedVersion}.`);
  }
  const main = await readFile(resolve(resources, 'main.mjs'), 'utf8');
  if (!main.includes(JSON.stringify(origin))) {
    throw new Error('The packaged Electron Main does not contain the configured update origin.');
  }
  return { platform, architecture, version: expectedVersion, resources: artifact.resources };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  const result = await VerifyReleasePackage({
    expectedVersion: process.env['RELEASE_VERSION'] ?? '',
    updateBaseUrl: process.env['VARYNTH_UPDATE_BASE_URL'] ?? '',
  });
  process.stdout.write(`${JSON.stringify({ event: 'release.package.verified', ...result })}\n`);
}
