// #region Imports

import { strict as assert } from 'node:assert';
import { describe, it } from 'node:test';
import { VerifyPublishedReleaseAssets } from './VerifyPublishedReleaseAssets.mjs';

// #endregion

const version = '1.2.3';
const name = 'VarynthSetup.exe';
const url = `https://github.com/pixel-brewery/varynth/releases/download/v${version}/${name}`;
const sha256 = 'a'.repeat(64);
const manifest = { version, files: [{ name, bytes: 42, sha256, url }] };

function asset(overrides = {}) {
  return {
    name,
    size: 42,
    state: 'uploaded',
    digest: `sha256:${sha256}`,
    browser_download_url: url,
    ...overrides,
  };
}

function metadataAsset(assetName) {
  return {
    name: assetName,
    size: 10,
    state: 'uploaded',
    digest: `sha256:${'c'.repeat(64)}`,
    browser_download_url: `https://github.com/pixel-brewery/varynth/releases/download/v${version}/${assetName}`,
  };
}

describe('published release assets', () => {
  it('accepts every advertised installer with its metadata assets', () => {
    // arrange
    const release = {
      tag_name: `v${version}`,
      assets: [asset(), metadataAsset('manifest.json'), metadataAsset('varynth.ico')],
    };

    // act
    const failures = VerifyPublishedReleaseAssets(manifest, release);

    // assert
    assert.deepEqual(failures, []);
  });

  it('rejects an incomplete, different or relocated installer', () => {
    // arrange
    const release = {
      tag_name: `v${version}`,
      assets: [
        asset({
          size: 41,
          state: 'new',
          digest: `sha256:${'b'.repeat(64)}`,
          browser_download_url: `${url}.missing`,
        }),
      ],
    };

    // act
    const failures = VerifyPublishedReleaseAssets(manifest, release);

    // assert
    assert.deepEqual(failures, [
      `GitHub release asset ${name} is not fully uploaded.`,
      `GitHub release asset ${name} has an unexpected byte count.`,
      `GitHub release asset ${name} has an unexpected SHA-256 digest.`,
      `GitHub release asset ${name} does not match its advertised URL.`,
    ]);
  });

  it('rejects unadvertised assets and a mismatched tag', () => {
    // arrange
    const release = {
      tag_name: 'v9.9.9',
      assets: [asset(), { ...asset(), name: 'Varynth.zip' }],
    };

    // act
    const failures = VerifyPublishedReleaseAssets(manifest, release);

    // assert
    assert.deepEqual(failures, [
      `The GitHub release tag v9.9.9 does not match version ${version}.`,
      'GitHub release asset Varynth.zip is not part of the release manifest.',
    ]);
  });

  it('accepts an untagged draft download URL only in draft mode', () => {
    // arrange
    const draftUrl = `https://github.com/pixel-brewery/varynth/releases/download/untagged-0123abcd/${name}`;
    const draft = {
      id: 7,
      draft: true,
      tag_name: `v${version}`,
      assets: [asset({ browser_download_url: draftUrl })],
    };

    // act
    const draftFailures = VerifyPublishedReleaseAssets(manifest, draft, { allowDraft: true });
    const publicFailures = VerifyPublishedReleaseAssets(manifest, draft);

    // assert
    assert.deepEqual(draftFailures, []);
    assert.deepEqual(publicFailures, [
      'Draft GitHub releases cannot pass public asset verification.',
      `GitHub release asset ${name} does not match its advertised URL.`,
    ]);
  });
});
