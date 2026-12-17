// #region Imports

import { strict as assert } from 'node:assert';
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { PrepareUpdatePublication } from './PrepareUpdatePublication.mjs';

// #endregion

const version = '0.1.0';
const commit = 'a'.repeat(40);
const artifactBaseUrl = `https://github.com/pixel-brewery/varynth/releases/download/v${version}`;
const installers = {
  'update-darwin-arm64/Varynth-darwin-arm64-0.1.0.dmg': 'disk image',
  'update-win32-arm64/VarynthSetup.exe': 'windows installer',
  'update-linux-arm64/varynth_0.1.0_arm64.deb': 'debian package',
};
let workspace;

function write(path, value) {
  mkdirSync(dirname(join(workspace, path)), { recursive: true });
  writeFileSync(join(workspace, path), value);
}

function prepare(overrides = {}) {
  return PrepareUpdatePublication({
    inputDirectory: 'input',
    outputDirectory: 'output',
    version,
    artifactBaseUrl,
    iconPath: 'varynth.ico',
    sourceCommit: commit,
    createdAt: '2026-12-17T10:00:00.000Z',
    workspace,
    ...overrides,
  });
}

beforeEach(() => {
  workspace = mkdtempSync(join(tmpdir(), 'varynth-release-publication-'));
  for (const [path, value] of Object.entries(installers)) write(`input/${path}`, value);
  write('input/update-win32-arm64/RELEASES', 'maker index');
  write('input/update-win32-arm64/varynth-0.1.0-full.nupkg', 'payload');
  write('varynth.ico', 'icon');
});

afterEach(() => rmSync(workspace, { recursive: true, force: true }));

describe('update publication', () => {
  it('publishes exactly the three ARM64 installers with manifest, icon and both channels', async () => {
    // act
    const { manifest, channels } = await prepare();

    // assert
    assert.deepEqual(channels, ['stable', 'canary']);
    assert.deepEqual(readdirSync(join(workspace, 'output/assets')).sort(), [
      'Varynth-darwin-arm64-0.1.0.dmg',
      'VarynthSetup.exe',
      'varynth_0.1.0_arm64.deb',
    ]);
    assert.deepEqual(
      manifest.files.map((file) => [file.platform, file.architecture, file.name]),
      [
        ['darwin', 'arm64', 'Varynth-darwin-arm64-0.1.0.dmg'],
        ['win32', 'arm64', 'VarynthSetup.exe'],
        ['linux', 'arm64', 'varynth_0.1.0_arm64.deb'],
      ],
    );
    const exe = manifest.files[1];
    assert.equal(exe.bytes, Buffer.byteLength('windows installer'));
    assert.equal(exe.sha256, createHash('sha256').update('windows installer').digest('hex'));
    assert.equal(exe.url, `${artifactBaseUrl}/VarynthSetup.exe`);
    assert.deepEqual(
      JSON.parse(readFileSync(join(workspace, 'output/releases/0.1.0/manifest.json'), 'utf8')),
      {
        schemaVersion: 1,
        version,
        sourceCommit: commit,
        createdAt: '2026-12-17T10:00:00.000Z',
        files: manifest.files,
      },
    );
    assert.equal(
      readFileSync(join(workspace, 'output/releases/0.1.0/shared/varynth.ico'), 'utf8'),
      'icon',
    );
    assert.deepEqual(
      JSON.parse(
        readFileSync(join(workspace, 'output/channels/canary/linux/arm64/installer.json'), 'utf8'),
      ),
      {
        schemaVersion: 1,
        version,
        platform: 'linux',
        architecture: 'arm64',
        artifact: {
          name: 'varynth_0.1.0_arm64.deb',
          bytes: manifest.files[2].bytes,
          sha256: manifest.files[2].sha256,
          url: `${artifactBaseUrl}/varynth_0.1.0_arm64.deb`,
        },
      },
    );
  });

  it('rejects an incomplete or ambiguous installer matrix', async () => {
    // arrange
    rmSync(join(workspace, 'input/update-linux-arm64'), { recursive: true });

    // act / assert
    await assert.rejects(prepare(), /exactly one Linux arm64 installer/u);
    write('input/update-linux-arm64/varynth_0.1.0_arm64.deb', 'one');
    write('input/copy-linux-arm64/varynth_0.1.0_arm64.deb', 'two');
    await assert.rejects(prepare(), /found 2/u);
  });

  it('rejects unsafe release identities and destinations', async () => {
    await assert.rejects(prepare({ version: '1.0' }), /numeric major\.minor\.patch/u);
    await assert.rejects(prepare({ sourceCommit: 'main' }), /full lowercase Git object ID/u);
    await assert.rejects(
      prepare({
        artifactBaseUrl: `http://github.com/pixel-brewery/varynth/releases/download/v${version}`,
      }),
      /credential-free HTTPS/u,
    );
    await assert.rejects(
      prepare({
        artifactBaseUrl: 'https://github.com/pixel-brewery/varynth/releases/download/v9.9.9',
      }),
      /download path of this version/u,
    );
    await assert.rejects(prepare({ outputDirectory: '.' }), /inside the workspace/u);
    await assert.rejects(prepare({ outputDirectory: 'input/out' }), /must not overlap/u);
  });
});
