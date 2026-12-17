// #region Imports

import { isAbsolute, relative, resolve, sep } from 'node:path';

// #endregion

/**
 * The canonical public repository that owns desktop releases.
 *
 * @public
 */
export const releaseRepository = 'pixel-brewery/varynth';

/**
 * The default update origin compiled into release builds.
 *
 * @public
 */
export const defaultUpdateBaseUrl = 'https://pixel-brewery.github.io/varynth';

/**
 * The only architecture published for every desktop platform.
 *
 * @public
 */
export const releaseArchitecture = 'arm64';

/**
 * The update channels served from the update origin.
 *
 * @public
 */
export const releaseChannels = ['stable', 'canary'];

/**
 * The published installer matrix, one ARM64 installer per desktop platform.
 *
 * @public
 */
export const releasePlatforms = [
  {
    id: 'darwin',
    label: 'macOS',
    hardware: 'Apple silicon',
    extension: 'DMG',
    instruction:
      'Open the disk image, read the first-launch guide and drag Varynth into Applications.',
    fileName: (version) => `Varynth-darwin-arm64-${version}.dmg`,
  },
  {
    id: 'win32',
    label: 'Windows',
    hardware: 'ARM64',
    extension: 'EXE',
    instruction: 'Run the installer; Varynth installs for the current user and starts.',
    fileName: () => 'VarynthSetup.exe',
  },
  {
    id: 'linux',
    label: 'Linux',
    hardware: 'ARM64 · Debian / Ubuntu',
    extension: 'DEB',
    instruction: 'Install the Debian package with your package manager.',
    fileName: (version) => `varynth_${version}_arm64.deb`,
  },
];

/**
 * Release metadata assets attached beside the installers.
 *
 * @public
 */
export const releaseMetadataAssets = ['manifest.json', 'varynth.ico'];

const versionPattern = /^(?:0|[1-9][0-9]*)\.(?:0|[1-9][0-9]*)\.(?:0|[1-9][0-9]*)$/u;

/**
 * Checks for a numeric `major.minor.patch` version that fits Windows version fields.
 *
 * @param {unknown} value Candidate version.
 * @returns {boolean} Whether the value is a publishable release version.
 * @public
 */
export function IsReleaseVersion(value) {
  return (
    typeof value === 'string' &&
    versionPattern.test(value) &&
    value.split('.').every((part) => Number(part) <= 65_535)
  );
}

/**
 * Returns the canonical installer name for a platform and version.
 *
 * @param {string} platform Node platform identifier.
 * @param {string} version Release version.
 * @returns {string} Installer file name.
 * @public
 */
export function InstallerFileName(platform, version) {
  const entry = releasePlatforms.find((candidate) => candidate.id === platform);
  if (!entry) throw new Error(`Varynth publishes no installer for ${platform}.`);
  if (!IsReleaseVersion(version)) throw new Error('A numeric release version is required.');
  return entry.fileName(version);
}

/**
 * Normalizes and validates a credential-free HTTPS origin without query or fragment.
 *
 * @param {unknown} candidate Configured URL.
 * @param {string} label Name used in the error message.
 * @returns {string} The URL without trailing slashes.
 * @public
 */
export function NormalizeHttpsOrigin(candidate, label) {
  let url;
  try {
    url = new URL(String(candidate));
  } catch {
    throw new Error(`${label} must be a credential-free HTTPS URL.`);
  }
  if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash) {
    throw new Error(`${label} must be a credential-free HTTPS URL.`);
  }
  return url.href.replace(/\/+$/u, '');
}

/**
 * Requires a dedicated directory strictly inside the workspace.
 *
 * @param {string} path Candidate directory.
 * @param {string} label Name used in the error message.
 * @param {string} [workspace] Workspace root.
 * @returns {string} The absolute directory.
 * @public
 */
export function RequireWorkspaceDirectory(path, label, workspace = resolve('.')) {
  const absolute = resolve(workspace, path);
  const inside = relative(workspace, absolute);
  if (!inside || inside === '..' || inside.startsWith(`..${sep}`) || isAbsolute(inside)) {
    throw new Error(`${label} must be a dedicated directory inside the workspace.`);
  }
  return absolute;
}

/**
 * Compares two numeric release versions.
 *
 * @param {string} left First version.
 * @param {string} right Second version.
 * @returns {number} Negative, zero or positive like `Array.prototype.sort`.
 * @public
 */
export function CompareReleaseVersions(left, right) {
  const leftParts = left.split('.').map(Number);
  const rightParts = right.split('.').map(Number);
  for (let index = 0; index < 3; index += 1) {
    if (leftParts[index] !== rightParts[index]) return leftParts[index] - rightParts[index];
  }
  return 0;
}
