// #region Imports

import { strict as assert } from 'node:assert';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { VerifyReleasePackage } from './VerifyReleasePackage.mjs';

// #endregion

const origin = 'https://pixel-brewery.github.io/varynth';
const resources = '.codex-work/native/out/Varynth-linux-arm64/resources/app';
let workspace;

function write(path, value) {
  mkdirSync(dirname(join(workspace, path)), { recursive: true });
  writeFileSync(join(workspace, path), typeof value === 'string' ? value : JSON.stringify(value));
}

function verify(overrides = {}) {
  return VerifyReleasePackage({
    workspace,
    expectedVersion: '0.1.0',
    updateBaseUrl: origin,
    platform: 'linux',
    architecture: 'arm64',
    ...overrides,
  });
}

beforeEach(() => {
  workspace = mkdtempSync(join(tmpdir(), 'varynth-release-package-'));
  write('package.json', { version: '0.1.0' });
  write('.codex-work/native/artifact.json', {
    application: 'varynth',
    platform: 'linux',
    arch: 'arm64',
    artifact: '.codex-work/native/out/Varynth-linux-arm64',
    resources,
  });
  write(`${resources}/package.json`, { name: 'varynth', version: '0.1.0' });
  write(`${resources}/main.mjs`, `const updates = { baseUrl: ${JSON.stringify(origin)} };\n`);
});

afterEach(() => rmSync(workspace, { recursive: true, force: true }));

describe('release package verification', () => {
  it('accepts the packaged version and compiled update origin', async () => {
    assert.deepEqual(await verify(), {
      platform: 'linux',
      architecture: 'arm64',
      version: '0.1.0',
      resources,
    });
    assert.ok(await verify({ updateBaseUrl: `${origin}/` }));
  });

  it('rejects another origin, version, architecture or a missing origin', async () => {
    await assert.rejects(
      verify({ updateBaseUrl: 'https://downloads.example.invalid' }),
      /configured update origin/u,
    );
    await assert.rejects(verify({ updateBaseUrl: '' }), /credential-free HTTPS/u);
    await assert.rejects(verify({ expectedVersion: '0.2.0' }), /checked-out version/u);
    await assert.rejects(verify({ architecture: 'x64' }), /arm64 runners only/u);
    write(`${resources}/package.json`, { name: 'varynth', version: '0.0.0' });
    await assert.rejects(verify(), /packaged version 0\.0\.0/u);
  });
});
