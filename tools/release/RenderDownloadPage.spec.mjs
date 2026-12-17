// #region Imports

import { strict as assert } from 'node:assert';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import { RenderDownloadPage } from './RenderDownloadPage.mjs';
import { CreateCatalog } from './testing/ReleaseFixtures.mjs';

// #endregion

const template = readFileSync(new URL('../../site/index.html', import.meta.url), 'utf8');

describe('download page rendering', () => {
  it('keeps the reviewed landing page unchanged before the first release', () => {
    // act
    const page = RenderDownloadPage(template, CreateCatalog([]));

    // assert
    assert.equal(page, template);
    assert.match(page, /No\s+installers are published yet/u);
  });

  it('links the hero to Stable downloads with exact URLs and checksums', () => {
    // arrange
    const catalog = CreateCatalog(['0.1.0']);

    // act
    const page = RenderDownloadPage(template, catalog);

    // assert
    assert.doesNotMatch(page, /No\s+installers are published yet/u);
    assert.match(page, /<a class="button primary" href="#downloads">Download Varynth<\/a>/u);
    assert.match(page, /<section class="section downloads" id="downloads"/u);
    for (const file of catalog.releases[0].manifest.files) {
      assert.ok(page.includes(`href="${file.url}"`), file.name);
      assert.ok(page.includes(`<code>${file.sha256}</code>`), file.name);
    }
    assert.ok(page.includes('DMG installer <span aria-hidden="true">·</span> 200.3 MiB'));
    assert.doesNotMatch(page, /id="canary"/u);
    assert.doesNotMatch(page, /<script/u);
    assert.match(page, /Content-Security-Policy/u);
    assert.equal(page.match(/varynth:downloads:start/gu)?.length, 1);
  });

  it('adds a Canary section only when it is newer than Stable', () => {
    // act
    const page = RenderDownloadPage(template, CreateCatalog(['0.2.0', '0.1.0'], '0.1.0'));

    // assert
    assert.match(page, /Version 0\.1\.0 for macOS, Windows and Linux on ARM64/u);
    assert.match(page, /id="canary"/u);
    assert.ok(page.includes('releases/download/v0.2.0/VarynthSetup.exe'));
  });

  it('rejects catalogs and templates that break the publication contract', () => {
    const catalog = CreateCatalog(['0.1.0']);
    catalog.releases[0].manifest.files[1].url = 'https://example.invalid/VarynthSetup.exe';
    assert.throws(() => RenderDownloadPage(template, catalog), /valid Windows ARM64 installer/u);
    assert.throws(
      () => RenderDownloadPage(template, { ...CreateCatalog([]), stable: '0.1.0' }),
      /empty download catalog/u,
    );
    assert.throws(
      () =>
        RenderDownloadPage(
          template.replace('<!-- varynth:downloads:end -->', ''),
          CreateCatalog([]),
        ),
      /exactly one downloads region/u,
    );
  });
});
