// #region Imports

import { strict as assert } from 'node:assert';
import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { CollectDownloadMetadata } from './CollectDownloadMetadata.mjs';

// #endregion

const api = 'https://api.github.com/repos/pixel-brewery/varynth';
const site = 'https://github.com/pixel-brewery/varynth';
let workspace;
let nextAssetId;

function sha(bytes) {
  return createHash('sha256').update(bytes).digest('hex');
}

function installers(version) {
  return [
    ['darwin', `Varynth-darwin-arm64-${version}.dmg`],
    ['win32', 'VarynthSetup.exe'],
    ['linux', `varynth_${version}_arm64.deb`],
  ].map(([platform, name]) => ({
    platform,
    architecture: 'arm64',
    name,
    bytes: 100,
    sha256: sha(`${name}-${version}`),
    url: `${site}/releases/download/v${version}/${name}`,
  }));
}

/**
 * Creates a complete public release fixture and its downloadable metadata bytes.
 */
function release(id, version, { metadata = true } = {}) {
  const manifest = {
    schemaVersion: 1,
    version,
    sourceCommit: 'b'.repeat(40),
    createdAt: '2026-12-17T10:00:00.000Z',
    files: installers(version),
  };
  const downloads = new Map();
  const assets = manifest.files.map((file) => ({
    id: nextAssetId++,
    name: file.name,
    size: file.bytes,
    state: 'uploaded',
    digest: `sha256:${file.sha256}`,
    browser_download_url: file.url,
  }));
  if (metadata) {
    for (const [name, bytes] of [
      ['manifest.json', Buffer.from(JSON.stringify(manifest))],
      ['varynth.ico', Buffer.from(`icon-${version}`)],
    ]) {
      const assetId = nextAssetId++;
      assets.push({
        id: assetId,
        name,
        url: `${api}/releases/assets/${assetId}`,
        size: bytes.length,
        state: 'uploaded',
        digest: `sha256:${sha(bytes)}`,
        browser_download_url: `${site}/releases/download/v${version}/${name}`,
      });
      downloads.set(`${api}/releases/assets/${assetId}`, bytes);
    }
  }
  return {
    downloads,
    manifest,
    body: {
      id,
      tag_name: `v${version}`,
      draft: false,
      prerelease: false,
      url: `${api}/releases/${id}`,
      html_url: `${site}/releases/tag/v${version}`,
      published_at: '2026-12-17T11:00:00Z',
      assets,
    },
  };
}

/**
 * Serves the GitHub API, asset redirects and asset bytes from fixtures.
 */
function github(
  releases,
  latest,
  { redirect = 'https://release-assets.githubusercontent.com/x' } = {},
) {
  const downloads = new Map(releases.flatMap((entry) => [...entry.downloads]));
  const redirected = new Map();
  return async (url) => {
    const href = String(url);
    if (href === `${api}/releases?per_page=100&page=1`) {
      return Response.json(releases.map((entry) => entry.body));
    }
    if (href === `${api}/releases/latest`) {
      return latest ? Response.json(latest.body) : new Response('{}', { status: 404 });
    }
    if (downloads.has(href)) {
      const target = `${redirect}/${redirected.size}`;
      redirected.set(target, downloads.get(href));
      return new Response(null, { status: 302, headers: { location: target } });
    }
    if (redirected.has(href)) return new Response(redirected.get(href));
    return new Response('missing', { status: 404 });
  };
}

function collect(request) {
  return CollectDownloadMetadata({ outputDirectory: 'pages-source', request, workspace });
}

beforeEach(() => {
  workspace = mkdtempSync(join(tmpdir(), 'varynth-download-metadata-'));
  nextAssetId = 1;
});

afterEach(() => rmSync(workspace, { recursive: true, force: true }));

describe('download metadata collection', () => {
  it('writes an empty catalog before the first release', async () => {
    // act
    const catalog = await collect(github([], undefined));

    // assert
    assert.deepEqual(catalog, { schemaVersion: 1, stable: null, canary: null, releases: [] });
    assert.deepEqual(readdirSync(join(workspace, 'pages-source')), ['catalog.json']);
  });

  it('selects Latest as Stable, the highest version as Canary and preserves metadata bytes', async () => {
    // arrange
    const older = release(10, '0.1.0');
    const newer = release(11, '0.2.0');

    // act
    const catalog = await collect(github([newer, older], older));

    // assert
    assert.equal(catalog.stable, '0.1.0');
    assert.equal(catalog.canary, '0.2.0');
    assert.deepEqual(
      catalog.releases.map((entry) => entry.version),
      ['0.2.0', '0.1.0'],
    );
    assert.deepEqual(
      JSON.parse(
        readFileSync(join(workspace, 'pages-source/releases/0.1.0/manifest.json'), 'utf8'),
      ),
      older.manifest,
    );
    assert.equal(
      readFileSync(join(workspace, 'pages-source/releases/0.2.0/shared/varynth.ico'), 'utf8'),
      'icon-0.2.0',
    );
  });

  it('rejects a public release without its durable metadata', async () => {
    // arrange
    const incomplete = release(10, '0.1.0', { metadata: false });

    // act / assert
    await assert.rejects(
      collect(github([incomplete], incomplete)),
      /no complete version metadata/u,
    );
  });

  it('rejects a metadata redirect outside GitHub asset storage', async () => {
    // arrange
    const complete = release(10, '0.1.0');

    // act / assert
    await assert.rejects(
      collect(github([complete], complete, { redirect: 'https://example.invalid/x' })),
      /untrusted metadata redirect/u,
    );
  });
});
