// #region Imports

import { strict as assert } from 'node:assert';
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { BuildDownloadSite } from './BuildDownloadSite.mjs';
import { CreateCatalog } from './testing/ReleaseFixtures.mjs';

// #endregion

const siteSource = fileURLToPath(new URL('../../site', import.meta.url));
let workspace;

function write(path, value) {
  mkdirSync(dirname(join(workspace, path)), { recursive: true });
  writeFileSync(join(workspace, path), value);
}

function writeCatalog(catalog) {
  write('.codex-work/release/pages-source/catalog.json', JSON.stringify(catalog));
  for (const release of catalog.releases) {
    write(
      `.codex-work/release/pages-source/releases/${release.version}/manifest.json`,
      JSON.stringify(release.manifest),
    );
    write(`.codex-work/release/pages-source/releases/${release.version}/shared/varynth.ico`, 'ico');
  }
}

function build() {
  return BuildDownloadSite({
    siteDirectory: 'site',
    iconPath: 'icon.png',
    sourceDirectory: '.codex-work/release/pages-source',
    outputDirectory: '.codex-work/release/pages',
    workspace,
  });
}

function output(path) {
  return join(workspace, '.codex-work/release/pages', path);
}

beforeEach(() => {
  workspace = mkdtempSync(join(tmpdir(), 'varynth-download-site-'));
  cpSync(siteSource, join(workspace, 'site'), { recursive: true });
  write('icon.png', 'png');
});

afterEach(() => rmSync(workspace, { recursive: true, force: true }));

describe('download site build', () => {
  it('deploys the unchanged landing page without channels before the first release', async () => {
    // arrange
    writeCatalog(CreateCatalog([]));

    // act
    const result = await build();

    // assert
    assert.deepEqual(
      { stable: result.stable, canary: result.canary, releaseCount: result.releaseCount },
      { stable: null, canary: null, releaseCount: 0 },
    );
    assert.equal(
      readFileSync(output('index.html'), 'utf8'),
      readFileSync(join(siteSource, 'index.html'), 'utf8'),
    );
    assert.ok(existsSync(output('styles.css')));
    assert.ok(existsSync(output('assets/hero.webp')));
    assert.equal(readFileSync(output('assets/varynth-icon.png'), 'utf8'), 'png');
    assert.equal(existsSync(output('channels')), false);
    assert.equal(existsSync(output('releases')), false);
  });

  it('publishes version metadata and independent Stable and Canary pointers', async () => {
    // arrange
    const catalog = CreateCatalog(['0.2.0', '0.1.0'], '0.1.0');
    writeCatalog(catalog);

    // act
    await build();

    // assert
    const stable = JSON.parse(
      readFileSync(output('channels/stable/win32/arm64/installer.json'), 'utf8'),
    );
    const canary = JSON.parse(
      readFileSync(output('channels/canary/darwin/arm64/installer.json'), 'utf8'),
    );
    assert.equal(stable.version, '0.1.0');
    assert.deepEqual(stable.artifact, {
      name: 'VarynthSetup.exe',
      bytes: catalog.releases[1].manifest.files[1].bytes,
      sha256: catalog.releases[1].manifest.files[1].sha256,
      url: 'https://github.com/pixel-brewery/varynth/releases/download/v0.1.0/VarynthSetup.exe',
    });
    assert.equal(canary.version, '0.2.0');
    assert.equal(canary.artifact.name, 'Varynth-darwin-arm64-0.2.0.dmg');
    assert.equal(readFileSync(output('releases/0.2.0/shared/varynth.ico'), 'utf8'), 'ico');
    assert.match(readFileSync(output('index.html'), 'utf8'), /id="downloads"/u);
  });

  it('rejects manifests that differ from the catalog and unsafe sources', async () => {
    // arrange
    const catalog = CreateCatalog(['0.1.0']);
    writeCatalog(catalog);
    write(
      '.codex-work/release/pages-source/releases/0.1.0/manifest.json',
      JSON.stringify({ ...catalog.releases[0].manifest, createdAt: '2026-12-18T10:00:00.000Z' }),
    );

    // act / assert
    await assert.rejects(build(), /does not match its preserved version metadata/u);
    writeCatalog(catalog);
    symlinkSync(join(workspace, 'icon.png'), join(workspace, 'site/assets/linked.png'));
    await assert.rejects(build(), /must not contain links/u);
    await assert.rejects(
      BuildDownloadSite({
        siteDirectory: 'site',
        iconPath: 'icon.png',
        sourceDirectory: '.codex-work/release/pages-source',
        outputDirectory: 'site/out',
        workspace,
      }),
      /below \.codex-work/u,
    );
  });
});
