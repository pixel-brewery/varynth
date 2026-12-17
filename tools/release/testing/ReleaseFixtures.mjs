// #region Imports

import { createHash } from 'node:crypto';

// #endregion

const site = 'https://github.com/pixel-brewery/varynth';

/**
 * Creates a valid version manifest for test fixtures.
 *
 * @param {string} version Release version.
 * @returns {object} Manifest with the three ARM64 installers.
 * @public
 */
export function CreateManifest(version) {
  return {
    schemaVersion: 1,
    version,
    sourceCommit: 'b'.repeat(40),
    createdAt: '2026-12-17T10:00:00.000Z',
    files: [
      ['darwin', `Varynth-darwin-arm64-${version}.dmg`, 210_000_000],
      ['win32', 'VarynthSetup.exe', 180_000_000],
      ['linux', `varynth_${version}_arm64.deb`, 150_000_000],
    ].map(([platform, name, bytes]) => ({
      platform,
      architecture: 'arm64',
      name,
      bytes,
      sha256: createHash('sha256').update(`${name}-${version}`).digest('hex'),
      url: `${site}/releases/download/v${version}/${name}`,
    })),
  };
}

/**
 * Creates a catalog entry for a published release.
 *
 * @param {string} version Release version.
 * @returns {object} Catalog release.
 * @public
 */
export function CreateCatalogRelease(version) {
  return {
    version,
    htmlUrl: `${site}/releases/tag/v${version}`,
    publishedAt: '2026-12-17T11:00:00Z',
    manifest: CreateManifest(version),
  };
}

/**
 * Creates a download catalog.
 *
 * @param {string[]} versions Published versions, newest first.
 * @param {string} [stable] Stable selection; defaults to the newest version.
 * @returns {object} Catalog.
 * @public
 */
export function CreateCatalog(versions, stable = versions[0] ?? null) {
  return {
    schemaVersion: 1,
    stable,
    canary: versions[0] ?? null,
    releases: versions.map(CreateCatalogRelease),
  };
}
