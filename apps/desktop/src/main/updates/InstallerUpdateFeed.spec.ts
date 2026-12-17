import { createHash, randomUUID } from 'node:crypto';
import { mkdir, readdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  InstallerUpdateFeed,
  parseUpdateOrigin,
  type IInstallerUpdate,
} from './InstallerUpdateFeed.js';

const bytes = Buffer.from('verified installer bytes');
const sha256 = createHash('sha256').update(bytes).digest('hex');
const url =
  'https://github.com/pixel-brewery/varynth/releases/download/v1.3.0/Varynth-darwin-arm64-1.3.0.dmg';
const manifest = {
  schemaVersion: 1,
  version: '1.3.0',
  platform: 'darwin',
  architecture: 'arm64',
  artifact: { name: 'Varynth-darwin-arm64-1.3.0.dmg', bytes: bytes.length, sha256, url },
};
const installer: IInstallerUpdate = {
  version: '1.3.0',
  fileName: 'Varynth-darwin-arm64-1.3.0.dmg',
  bytes: bytes.length,
  sha256,
  downloadUrl: url,
};

function response(body: BodyInit | null, init: ResponseInit & { url?: string } = {}): Response {
  const result = new Response(body, init);
  Object.defineProperty(result, 'url', { value: init.url ?? '' });
  return result;
}

let root: string;
beforeEach(async () => {
  root = resolve('.codex-work/in-app-updates/tests', randomUUID());
  await mkdir(root, { recursive: true, mode: 0o700 });
});
afterEach(async () => {
  await rm(root, { recursive: true, force: true });
});

function setup(fetch: typeof globalThis.fetch, platform: 'darwin' | 'win32' = 'darwin') {
  const openPath = vi.fn<(path: string) => Promise<string>>().mockResolvedValue('');
  const feed = new InstallerUpdateFeed({
    origin: 'https://pixel-brewery.github.io/varynth',
    platform,
    fetch,
    openPath,
    downloadRoot: join(root, 'downloads'),
    stallTimeoutMilliseconds: 200,
  });
  return { feed, openPath };
}

describe('parseUpdateOrigin', () => {
  it.each([
    ['https://pixel-brewery.github.io/varynth', 'https://pixel-brewery.github.io/varynth'],
    ['https://pixel-brewery.github.io/varynth/', 'https://pixel-brewery.github.io/varynth'],
    ['https://updates.example.test', 'https://updates.example.test'],
  ])('accepts the HTTPS origin %s', (value, expected) => {
    expect(parseUpdateOrigin(value)).toBe(expected);
  });

  it.each([
    undefined,
    '',
    'http://pixel-brewery.github.io/varynth',
    'https://user:secret@pixel-brewery.github.io/varynth',
    'https://pixel-brewery.github.io/varynth?channel=stable',
    'https://pixel-brewery.github.io/varynth#x',
    'file:///tmp/updates',
    'not a url',
  ])('rejects %s', (value) => {
    expect(parseUpdateOrigin(value)).toBeUndefined();
  });
});

describe('InstallerUpdateFeed', () => {
  it('reads the exact channel pointer without a query and returns the trusted installer', async () => {
    const fetch = vi.fn<typeof globalThis.fetch>().mockResolvedValue(
      response(JSON.stringify(manifest), {
        status: 200,
        url: 'https://pixel-brewery.github.io/varynth/channels/canary/darwin/arm64/installer.json',
      }),
    );
    const { feed } = setup(fetch);
    expect(await feed.check('canary')).toEqual(installer);
    expect(fetch).toHaveBeenCalledWith(
      'https://pixel-brewery.github.io/varynth/channels/canary/darwin/arm64/installer.json',
      expect.objectContaining({
        cache: 'no-cache',
        headers: { accept: 'application/json' },
      }),
    );
  });

  it('treats a missing channel pointer as no published release', async () => {
    const { feed } = setup(
      vi.fn<typeof globalThis.fetch>().mockResolvedValue(response(null, { status: 404 })),
    );
    expect(await feed.check('stable')).toBeUndefined();
  });

  it('accepts the fixed Windows setup name', async () => {
    const windowsUrl =
      'https://github.com/pixel-brewery/varynth/releases/download/v1.3.0/VarynthSetup.exe';
    const { feed } = setup(
      vi.fn<typeof globalThis.fetch>().mockResolvedValue(
        response(
          JSON.stringify({
            ...manifest,
            platform: 'win32',
            artifact: { ...manifest.artifact, name: 'VarynthSetup.exe', url: windowsUrl },
          }),
          { status: 200 },
        ),
      ),
      'win32',
    );
    expect(await feed.check('stable')).toMatchObject({
      fileName: 'VarynthSetup.exe',
      downloadUrl: windowsUrl,
    });
  });

  it.each([
    { ...manifest, platform: 'win32' },
    { ...manifest, architecture: 'x64' },
    { ...manifest, version: '1.3' },
    { ...manifest, artifact: { ...manifest.artifact, name: '../Varynth.dmg' } },
    { ...manifest, artifact: { ...manifest.artifact, name: 'Varynth-darwin-arm64-1.2.0.dmg' } },
    {
      ...manifest,
      artifact: { ...manifest.artifact, url: url.replace('pixel-brewery', 'attacker') },
    },
    { ...manifest, artifact: { ...manifest.artifact, url: `${url}?download=1` } },
    { ...manifest, artifact: { ...manifest.artifact, url: url.replace('https:', 'http:') } },
    { ...manifest, artifact: { ...manifest.artifact, url: url.replace('v1.3.0', 'v1.4.0') } },
    { ...manifest, artifact: { ...manifest.artifact, sha256: 'A'.repeat(64) } },
    { ...manifest, schemaVersion: 2 },
  ])('rejects an untrusted or mismatched manifest', async (candidate) => {
    const { feed } = setup(
      vi
        .fn<typeof globalThis.fetch>()
        .mockResolvedValue(response(JSON.stringify(candidate), { status: 200 })),
    );
    await expect(feed.check('stable')).rejects.toThrow();
  });

  it('rejects oversized manifests and server failures', async () => {
    const large = setup(
      vi
        .fn<typeof globalThis.fetch>()
        .mockResolvedValue(response('x'.repeat(20_000), { status: 200 })),
    );
    await expect(large.feed.check('stable')).rejects.toThrow(/too large/);
    const failed = setup(
      vi.fn<typeof globalThis.fetch>().mockResolvedValue(response('', { status: 500 })),
    );
    await expect(failed.feed.check('stable')).rejects.toThrow();
  });

  it('streams into a private file with progress, removing earlier downloads', async () => {
    const downloads = join(root, 'downloads');
    await mkdir(join(downloads, 'old'), { recursive: true, mode: 0o700 });
    await writeFile(join(downloads, 'old', 'stale.dmg'), 'stale');
    const fetch = vi.fn<typeof globalThis.fetch>().mockResolvedValue(
      response(bytes, {
        status: 200,
        headers: { 'content-length': String(bytes.length) },
        url: 'https://release-assets.githubusercontent.com/asset',
      }),
    );
    const { feed } = setup(fetch);
    const progress: number[] = [];
    const path = await feed.download(installer, {
      onProgress: (received) => progress.push(received),
      signal: new AbortController().signal,
    });
    expect(await readFile(path)).toEqual(bytes);
    expect(progress.at(-1)).toBe(bytes.length);
    expect(await readdir(downloads)).toHaveLength(1);
    if (process.platform !== 'win32') {
      expect((await stat(path)).mode & 0o777).toBe(0o600);
      expect((await stat(downloads)).mode & 0o777).toBe(0o700);
    }
    await expect(feed.verify(installer, path)).resolves.toBeUndefined();
  });

  it.each([
    [
      'a mismatching Content-Length',
      response(bytes, { status: 200, headers: { 'content-length': '3' } }),
    ],
    ['a checksum mismatch', response(Buffer.from('tampered installer bytes'), { status: 200 })],
    ['a larger body', response(Buffer.concat([bytes, bytes]), { status: 200 })],
    ['a redirect away from HTTPS', response(bytes, { status: 200, url: 'http://example.test/a' })],
    ['a failed status', response('missing', { status: 404 })],
  ])('removes the partial download after %s', async (_name, result) => {
    const { feed } = setup(vi.fn<typeof globalThis.fetch>().mockResolvedValue(result));
    await expect(
      feed.download(installer, {
        onProgress: () => undefined,
        signal: new AbortController().signal,
      }),
    ).rejects.toThrow();
    expect(await readdir(join(root, 'downloads'))).toEqual([]);
  });

  it('removes a cancelled partial download', async () => {
    const controller = new AbortController();
    const fetch = vi.fn<typeof globalThis.fetch>().mockImplementation(async (_input, init) => {
      const stream = new ReadableStream<Uint8Array>({
        start(source) {
          source.enqueue(bytes.subarray(0, 4));
          init?.signal?.addEventListener('abort', () => source.error(new Error('aborted')));
        },
      });
      return response(stream, { status: 200 });
    });
    const { feed } = setup(fetch);
    const running = feed.download(installer, {
      onProgress: () => controller.abort(),
      signal: controller.signal,
    });
    await expect(running).rejects.toThrow();
    expect(await readdir(join(root, 'downloads'))).toEqual([]);
  });

  it('rejects untrusted retained installers before any request', async () => {
    const fetch = vi.fn<typeof globalThis.fetch>();
    const { feed } = setup(fetch);
    await expect(
      feed.download(
        { ...installer, downloadUrl: 'https://example.test/Varynth-darwin-arm64-1.3.0.dmg' },
        { onProgress: () => undefined, signal: new AbortController().signal },
      ),
    ).rejects.toThrow(/not trusted/);
    expect(fetch).not.toHaveBeenCalled();
  });

  it('opens only verified installers below the download root', async () => {
    const { feed, openPath } = setup(
      vi.fn<typeof globalThis.fetch>().mockResolvedValue(response(bytes, { status: 200 })),
    );
    const path = await feed.download(installer, {
      onProgress: () => undefined,
      signal: new AbortController().signal,
    });
    await feed.launch(path);
    expect(openPath).toHaveBeenCalledWith(path);
    await expect(feed.launch(join(root, 'elsewhere.dmg'))).rejects.toThrow(/Only installers/);
    await expect(feed.launch(join(root, 'downloads', 'installer.dmg'))).rejects.toThrow();
    await writeFile(path, 'changed!');
    await expect(feed.verify(installer, path)).rejects.toThrow(/changed/);
    openPath.mockResolvedValueOnce('No application');
    await expect(feed.launch(path)).rejects.toThrow(/could not open/);
  });
});
