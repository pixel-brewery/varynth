// #region Imports

import { strict as assert } from 'node:assert';
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { VerifyPagesDeployment } from './VerifyPagesDeployment.mjs';

// #endregion

const baseUrl = 'https://pixel-brewery.github.io/varynth';
const installerFeed = 'channels/stable/darwin/arm64/installer.json';
const expectedFiles = new Map([
  ['index.html', Buffer.from('<html>Varynth</html>\n')],
  [installerFeed, Buffer.from('{"version":"0.1.0"}\n')],
  ['releases/0.1.0/manifest.json', Buffer.from('{"version":"0.1.0"}\n')],
  ['releases/0.1.0/shared/varynth.ico', Buffer.from([0, 0, 1, 0, 255])],
]);
let workspace;
let outputDirectory;

function requestPath(input) {
  return new URL(String(input)).pathname.replace('/varynth/', '');
}

function matchingResponse(input) {
  const bytes = expectedFiles.get(requestPath(input));
  return new Response(bytes ? new Uint8Array(bytes) : undefined, { status: bytes ? 200 : 404 });
}

beforeEach(() => {
  workspace = mkdtempSync(join(tmpdir(), 'varynth-pages-deployment-'));
  outputDirectory = join(workspace, 'site');
  for (const [path, bytes] of expectedFiles) {
    const segments = path.split('/');
    mkdirSync(join(outputDirectory, ...segments.slice(0, -1)), { recursive: true });
    writeFileSync(join(outputDirectory, path), bytes);
  }
});

afterEach(() => rmSync(workspace, { recursive: true, force: true }));

describe('public Pages deployment verification', () => {
  it('verifies every page, feed and metadata file without credentials or redirects', async () => {
    // arrange
    const calls = [];
    const request = async (input, options) => {
      calls.push([input, options]);
      return matchingResponse(input);
    };

    // act
    const result = await VerifyPagesDeployment({ outputDirectory, baseUrl, request, attempts: 1 });

    // assert
    assert.deepEqual(result, { baseUrl, fileCount: expectedFiles.size });
    assert.deepEqual(
      new Set(calls.map(([input]) => requestPath(input))),
      new Set(expectedFiles.keys()),
    );
    for (const [input, options] of calls) {
      assert.equal(options.redirect, 'error');
      assert.equal(options.credentials, 'omit');
      if (requestPath(input) === installerFeed) {
        assert.equal(String(input), `${baseUrl}/${installerFeed}`);
        assert.equal(options.cache, 'no-cache');
      } else {
        assert.equal(new URL(String(input)).searchParams.has('varynth-deployment'), true);
      }
    }
  });

  it('retries until the canonical feed serves the deployed bytes, then reports the difference', async () => {
    // arrange
    const request = async (input) =>
      String(input) === `${baseUrl}/${installerFeed}`
        ? new Response('{"version":"0.0.9"}')
        : matchingResponse(input);

    // act / assert
    await assert.rejects(
      VerifyPagesDeployment({ outputDirectory, baseUrl, request, attempts: 2, retryDelayMs: 0 }),
      new RegExp(`different bytes: ${installerFeed}`, 'u'),
    );
  });

  it('rejects unsafe origins and linked output', async () => {
    await assert.rejects(
      VerifyPagesDeployment({ outputDirectory, baseUrl: 'http://pixel-brewery.github.io/varynth' }),
      /credential-free HTTPS origin/u,
    );
    symlinkSync(join(outputDirectory, 'index.html'), join(outputDirectory, 'linked.html'));
    await assert.rejects(
      VerifyPagesDeployment({ outputDirectory, baseUrl, request: matchingResponse, attempts: 1 }),
      /must not contain symbolic links/u,
    );
  });
});
