// #region Imports

import { strict as assert } from 'node:assert';
import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { FetchPublishedRelease } from './FetchPublishedRelease.mjs';
import { CreateManifest } from './testing/ReleaseFixtures.mjs';

// #endregion

const baseUrl = 'https://pixel-brewery.github.io/varynth';
let workspace;

/**
 * Serves a manifest whose installer bytes match their recorded size and checksum.
 */
function published(version, { corrupt } = {}) {
  const manifest = CreateManifest(version);
  const bytes = new Map();
  for (const file of manifest.files) {
    const content = Buffer.from(`installer ${file.name}`);
    file.bytes = content.length;
    file.sha256 = createHash('sha256').update(content).digest('hex');
    bytes.set(file.url, file.name === corrupt ? Buffer.from('tampered bytes!!!') : content);
  }
  return async (url) => {
    if (String(url) === `${baseUrl}/releases/${version}/manifest.json`) {
      return Response.json(manifest);
    }
    const content = bytes.get(String(url));
    return content ? new Response(content) : new Response('missing', { status: 404 });
  };
}

function fetchRelease(request, version = '0.1.0') {
  return FetchPublishedRelease({
    version,
    baseUrl,
    outputDirectory: 'update-input',
    request,
    workspace,
  });
}

beforeEach(() => {
  workspace = mkdtempSync(join(tmpdir(), 'varynth-published-release-'));
});

afterEach(() => rmSync(workspace, { recursive: true, force: true }));

describe('published release verification', () => {
  it('downloads every installer whose bytes match the published manifest', async () => {
    // act
    const result = await fetchRelease(published('0.1.0'));

    // assert
    assert.deepEqual(result, { version: '0.1.0', sourceCommit: 'b'.repeat(40), artifactCount: 3 });
    assert.equal(
      readFileSync(join(workspace, 'update-input/win32-arm64/VarynthSetup.exe'), 'utf8'),
      'installer VarynthSetup.exe',
    );
  });

  it('rejects changed installer bytes and invalid requests', async () => {
    await assert.rejects(
      fetchRelease(published('0.1.0', { corrupt: 'VarynthSetup.exe' })),
      /VarynthSetup\.exe does not match/u,
    );
    await assert.rejects(fetchRelease(published('0.1.0'), '0.1'), /numeric major\.minor\.patch/u);
    await assert.rejects(fetchRelease(published('0.1.0'), '0.2.0'), /HTTP 404/u);
  });
});
