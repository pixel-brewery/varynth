// #region Imports

import { createHash } from 'node:crypto';
import { lstat, mkdir, mkdtemp, rename, rm, writeFile } from 'node:fs/promises';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  CompareReleaseVersions,
  IsReleaseVersion,
  RequireWorkspaceDirectory,
  releaseArchitecture,
  releasePlatforms,
  releaseRepository,
} from './ReleaseContract.mjs';
import { VerifyPublishedReleaseAssets } from './VerifyPublishedReleaseAssets.mjs';

// #endregion

const metadataLimits = { 'manifest.json': 256 * 1024, 'varynth.ico': 2 * 1024 * 1024 };
const maximumReleases = 10_000;
const maximumDownloadedBytes = 256 * 1024 * 1024;
const maximumApiBytes = 8 * 1024 * 1024;
const requestTimeoutMs = 30_000;

/**
 * Reconstructs the update-origin metadata from verified public GitHub Releases.
 *
 * GitHub Releases are the durable store: each complete release carries its version
 * manifest and Windows icon as metadata assets. Stable is the release GitHub marks as
 * `Latest`; Canary is the highest complete numeric version. A repository without any
 * published desktop release yields an empty catalog so the landing page still deploys.
 *
 * @param {{repository?: string, outputDirectory?: string, token?: string, request?: typeof fetch, workspace?: string}} [options]
 * Repository identity, generated output directory, read token and injectable fetch boundary.
 * @returns {Promise<{schemaVersion: 1, stable: string | null, canary: string | null, releases: object[]}>} The written catalog.
 * @public
 */
export async function CollectDownloadMetadata({
  repository = releaseRepository,
  outputDirectory = '.codex-work/release/pages-source',
  token,
  request = fetch,
  workspace = resolve('.'),
} = {}) {
  if (
    typeof repository !== 'string' ||
    repository.length > 200 ||
    !/^[A-Za-z0-9_-]+\/[A-Za-z0-9_.-]+$/u.test(repository) ||
    repository.split('/').some((segment) => segment === '.' || segment === '..')
  ) {
    throw new Error('Expected a GitHub repository in owner/name form.');
  }
  const outputRoot = RequireWorkspaceDirectory(outputDirectory, 'VARYNTH_PAGES_SOURCE', workspace);
  await requireDirectoryOrAbsent(outputRoot);
  const apiRoot = `https://api.github.com/repos/${repository}`;
  const publicRoot = `https://github.com/${repository}`;
  const releases = [];
  const versions = new Set();
  let listedReleaseCount = 0;
  let downloadedBytes = 0;

  for (let page = 1; page <= maximumReleases / 100; page += 1) {
    const entries = await loadJson(`${apiRoot}/releases?per_page=100&page=${page}`);
    if (!Array.isArray(entries) || entries.length > 100) {
      throw new Error('GitHub returned an invalid release page.');
    }
    listedReleaseCount += entries.length;
    for (const release of entries) {
      if (
        !isRecord(release) ||
        typeof release.draft !== 'boolean' ||
        typeof release.prerelease !== 'boolean'
      ) {
        throw new Error('GitHub returned an invalid release.');
      }
      if (release.draft || release.prerelease) continue;
      const version = releaseVersion(release);
      if (!version) continue;
      validateRelease(release, version);
      if (versions.has(version))
        throw new Error(`GitHub listed version ${version} more than once.`);
      versions.add(version);
      releases.push({ version, release });
    }
    if (entries.length < 100) break;
  }
  if (listedReleaseCount >= maximumReleases) {
    throw new Error(`The release catalog exceeds the ${maximumReleases}-release collection limit.`);
  }

  const files = new Map();
  const catalogReleases = [];
  for (const { version, release } of releases) {
    const manifestAsset = findMetadataAsset(release, 'manifest.json');
    const iconAsset = findMetadataAsset(release, 'varynth.ico');
    if (!manifestAsset || !iconAsset) {
      throw new Error(`Public release ${version} has no complete version metadata.`);
    }
    const manifestBytes = await loadAsset(manifestAsset);
    const manifest = parseJson(manifestBytes, `the manifest for ${version}`);
    ValidateReleaseManifest(manifest, version, publicRoot);
    const failures = VerifyPublishedReleaseAssets(manifest, release);
    if (failures.length) throw new Error(`Release ${version} is incomplete: ${failures.join(' ')}`);
    files.set(`releases/${version}/manifest.json`, manifestBytes);
    files.set(`releases/${version}/shared/varynth.ico`, await loadAsset(iconAsset));
    catalogReleases.push({
      version,
      htmlUrl: release.html_url,
      publishedAt: release.published_at,
      manifest,
    });
  }
  catalogReleases.sort((left, right) => CompareReleaseVersions(right.version, left.version));

  let stable = null;
  if (catalogReleases.length > 0) {
    const latest = await loadJson(`${apiRoot}/releases/latest`);
    stable = releaseVersion(latest) ?? null;
    if (!stable || latest.draft !== false || latest.prerelease !== false) {
      throw new Error('GitHub Latest must select a published numeric desktop release.');
    }
    validateRelease(latest, stable);
    if (!releases.some((entry) => entry.version === stable && entry.release.id === latest.id)) {
      throw new Error('GitHub Latest does not select a complete release in the collected catalog.');
    }
  }
  const catalog = {
    schemaVersion: 1,
    stable,
    canary: catalogReleases[0]?.version ?? null,
    releases: catalogReleases,
  };
  await writeOutput(outputRoot, files, catalog);
  return catalog;

  function validateRelease(release, version) {
    if (
      !Number.isSafeInteger(release.id) ||
      release.id <= 0 ||
      release.url !== `${apiRoot}/releases/${release.id}` ||
      release.html_url !== `${publicRoot}/releases/tag/v${version}` ||
      !ValidTimestamp(release.published_at) ||
      !Array.isArray(release.assets) ||
      release.assets.length > 64
    ) {
      throw new Error(
        `GitHub release ${version} has invalid identity, publication time or assets.`,
      );
    }
  }

  function findMetadataAsset(release, name) {
    const matches = release.assets.filter((asset) => isRecord(asset) && asset.name === name);
    if (matches.length > 1)
      throw new Error(`A release contains duplicate ${name} metadata assets.`);
    const asset = matches[0];
    if (!asset) return undefined;
    if (
      !Number.isSafeInteger(asset.id) ||
      asset.id <= 0 ||
      asset.url !== `${apiRoot}/releases/assets/${asset.id}` ||
      asset.browser_download_url !==
        `${publicRoot}/releases/download/${release.tag_name}/${name}` ||
      asset.state !== 'uploaded' ||
      !Number.isSafeInteger(asset.size) ||
      asset.size <= 0 ||
      asset.size > metadataLimits[name] ||
      typeof asset.digest !== 'string' ||
      !/^sha256:[a-f0-9]{64}$/u.test(asset.digest)
    ) {
      throw new Error(`The ${name} metadata asset has invalid identity, size, state or digest.`);
    }
    return asset;
  }

  async function loadAsset(asset) {
    const bytes = await loadBytes(
      asset.url,
      metadataLimits[asset.name],
      asset.browser_download_url,
    );
    if (
      bytes.length !== asset.size ||
      `sha256:${createHash('sha256').update(bytes).digest('hex')}` !== asset.digest
    ) {
      throw new Error(
        `The downloaded ${asset.name} metadata does not match its GitHub size and digest.`,
      );
    }
    return bytes;
  }

  async function loadJson(url) {
    return parseJson(await loadBytes(url, maximumApiBytes), 'the GitHub API response');
  }

  async function loadBytes(initialUrl, limit, browserDownloadUrl) {
    const signal = AbortSignal.timeout(requestTimeoutMs);
    let url = initialUrl;
    for (let redirects = 0; redirects <= 3; redirects += 1) {
      const headers = {
        Accept: browserDownloadUrl ? 'application/octet-stream' : 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
      };
      if (token && new URL(url).origin === 'https://api.github.com') {
        headers.Authorization = `Bearer ${token}`;
      }
      const response = await request(url, { headers, signal, redirect: 'manual' });
      if ([301, 302, 303, 307, 308].includes(response.status)) {
        const location = response.headers.get('location');
        await response.body?.cancel();
        if (!browserDownloadUrl || !location || redirects === 3) {
          throw new Error('GitHub returned an unsupported metadata redirect.');
        }
        const next = new URL(location, url);
        if (
          next.protocol !== 'https:' ||
          next.username ||
          next.password ||
          next.hash ||
          next.port ||
          (!['release-assets.githubusercontent.com', 'objects.githubusercontent.com'].includes(
            next.hostname,
          ) &&
            next.href !== browserDownloadUrl)
        ) {
          throw new Error('GitHub returned an untrusted metadata redirect.');
        }
        url = next.href;
        continue;
      }
      if (!response.ok) {
        await response.body?.cancel();
        throw new Error(`GitHub metadata request failed with HTTP ${response.status}.`);
      }
      const advertisedBytes = response.headers.get('content-length');
      if (advertisedBytes && (!/^\d+$/u.test(advertisedBytes) || Number(advertisedBytes) > limit)) {
        await response.body?.cancel();
        throw new Error('A GitHub metadata response exceeds its size limit.');
      }
      if (!response.body) return Buffer.alloc(0);
      const reader = response.body.getReader();
      const chunks = [];
      let bytes = 0;
      try {
        for (;;) {
          const next = await reader.read();
          if (next.done) break;
          bytes += next.value.byteLength;
          downloadedBytes += next.value.byteLength;
          if (bytes > limit || downloadedBytes > maximumDownloadedBytes) {
            await reader.cancel();
            throw new Error('A GitHub metadata response exceeds its size limit.');
          }
          chunks.push(Buffer.from(next.value));
        }
      } finally {
        reader.releaseLock();
      }
      return Buffer.concat(chunks, bytes);
    }
    throw new Error('GitHub exceeded the metadata redirect limit.');
  }
}

/**
 * Validates a published version manifest against the installer contract.
 *
 * @param {unknown} manifest Parsed `manifest.json`.
 * @param {string} version Expected version.
 * @param {string} publicRoot Public repository URL, e.g. `https://github.com/pixel-brewery/varynth`.
 * @returns {void}
 * @public
 */
export function ValidateReleaseManifest(manifest, version, publicRoot) {
  if (
    !isRecord(manifest) ||
    manifest.schemaVersion !== 1 ||
    manifest.version !== version ||
    typeof manifest.sourceCommit !== 'string' ||
    !/^[a-f0-9]{40}$/u.test(manifest.sourceCommit) ||
    !ValidTimestamp(manifest.createdAt) ||
    !Array.isArray(manifest.files) ||
    manifest.files.length !== releasePlatforms.length
  ) {
    throw new Error(`The manifest for ${version} has an invalid schema or installer matrix.`);
  }
  const platforms = new Set();
  for (const file of manifest.files) {
    const platform = releasePlatforms.find((candidate) => candidate.id === file?.platform);
    if (
      !isRecord(file) ||
      !platform ||
      platforms.has(file.platform) ||
      file.architecture !== releaseArchitecture ||
      file.name !== platform.fileName(version) ||
      !Number.isSafeInteger(file.bytes) ||
      file.bytes <= 0 ||
      typeof file.sha256 !== 'string' ||
      !/^[a-f0-9]{64}$/u.test(file.sha256) ||
      file.url !== `${publicRoot}/releases/download/v${version}/${encodeURIComponent(file.name)}`
    ) {
      throw new Error(`The manifest for ${version} contains an invalid installer.`);
    }
    platforms.add(file.platform);
  }
}

/**
 * Checks for a canonical UTC ISO-8601 timestamp.
 *
 * @param {unknown} value Candidate timestamp.
 * @returns {boolean} Whether the value is a valid timestamp.
 * @public
 */
export function ValidTimestamp(value) {
  return (
    typeof value === 'string' &&
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/u.test(value) &&
    Number.isFinite(Date.parse(value)) &&
    new Date(value).toISOString().slice(0, 19) === value.slice(0, 19)
  );
}

async function requireDirectoryOrAbsent(outputRoot) {
  const existing = await lstat(outputRoot).catch((error) => {
    if (error.code === 'ENOENT') return undefined;
    throw error;
  });
  if (existing && (!existing.isDirectory() || existing.isSymbolicLink())) {
    throw new Error('Pages metadata output must be a directory, without a symbolic link.');
  }
}

async function writeOutput(outputRoot, files, catalog) {
  await mkdir(dirname(outputRoot), { recursive: true });
  const staging = await mkdtemp(join(dirname(outputRoot), `.${basename(outputRoot)}-`));
  try {
    for (const [path, bytes] of [...files.entries()].sort(([left], [right]) =>
      left.localeCompare(right),
    )) {
      const destination = join(staging, path);
      await mkdir(dirname(destination), { recursive: true });
      await writeFile(destination, bytes);
    }
    await writeFile(join(staging, 'catalog.json'), `${JSON.stringify(catalog, undefined, 2)}\n`);
    await requireDirectoryOrAbsent(outputRoot);
    await rm(outputRoot, { recursive: true, force: true });
    await rename(staging, outputRoot);
  } finally {
    await rm(staging, { recursive: true, force: true });
  }
}

function releaseVersion(release) {
  if (
    !isRecord(release) ||
    typeof release.tag_name !== 'string' ||
    !release.tag_name.startsWith('v')
  )
    return undefined;
  const version = release.tag_name.slice(1);
  return IsReleaseVersion(version) ? version : undefined;
}

function parseJson(bytes, description) {
  try {
    return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
  } catch {
    throw new Error(`Could not parse ${description} as UTF-8 JSON.`);
  }
}

function isRecord(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  const catalog = await CollectDownloadMetadata({
    outputDirectory: process.env['VARYNTH_PAGES_SOURCE'] ?? '.codex-work/release/pages-source',
    token: process.env['GH_TOKEN'],
  });
  process.stdout.write(
    `${JSON.stringify({
      event: 'download.metadata.collected',
      releaseCount: catalog.releases.length,
      stable: catalog.stable,
      canary: catalog.canary,
    })}\n`,
  );
}
