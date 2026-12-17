// #region Imports
import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { lstat, mkdir, mkdtemp, open, readdir, rm, type FileHandle } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, isAbsolute, join, relative } from 'node:path';
import { z } from 'zod';
import { isReleaseVersion, type UpdateChannel } from '../../contracts/UpdateContract.js';
// #endregion

/** The only distribution owner whose release assets the desktop downloads. */
export const releaseDownloadPrefix = 'https://github.com/pixel-brewery/varynth/releases/download/';
/** Only ARM64 installers are published. */
export const publishedArchitecture = 'arm64';

const manifestByteLimit = 16_384;
const installerByteLimit = 4 * 1024 ** 3;
const fileNamePattern = /^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/;

const ManifestSchema = z.object({
  schemaVersion: z.literal(1),
  version: z.string().refine(isReleaseVersion),
  platform: z.enum(['darwin', 'win32', 'linux']),
  architecture: z.literal(publishedArchitecture),
  artifact: z.object({
    name: z.string().regex(fileNamePattern),
    bytes: z.number().int().positive().max(installerByteLimit),
    sha256: z.string().regex(/^[a-f0-9]{64}$/),
    url: z.string().max(512),
  }),
});

/** A validated installer advertised by the selected channel. Retained only in Main. */
export interface IInstallerUpdate {
  readonly version: string;
  readonly fileName: string;
  readonly bytes: number;
  readonly sha256: string;
  readonly downloadUrl: string;
}

export interface IInstallerUpdateFeed {
  check(channel: UpdateChannel): Promise<IInstallerUpdate | undefined>;
  download(
    installer: IInstallerUpdate,
    options: { readonly onProgress: (receivedBytes: number) => void; readonly signal: AbortSignal },
  ): Promise<string>;
  verify(installer: IInstallerUpdate, filePath: string): Promise<void>;
  launch(filePath: string): Promise<void>;
}

export interface IInstallerUpdateFeedOptions {
  /** Validated update origin, without a trailing slash. */
  readonly origin: string;
  readonly platform: 'darwin' | 'win32';
  readonly fetch?: typeof fetch;
  /** Electron's `shell.openPath`: resolves to an empty string or an error message. */
  readonly openPath: (path: string) => Promise<string>;
  readonly downloadRoot?: string;
  readonly stallTimeoutMilliseconds?: number;
  readonly checkTimeoutMilliseconds?: number;
}

/**
 * Validates a credential-free HTTPS update origin without query or fragment.
 *
 * @returns The canonical origin and path without trailing slashes, or `undefined`.
 */
export function parseUpdateOrigin(value: string | undefined): string | undefined {
  if (!value) return undefined;
  try {
    const url = new URL(value);
    if (
      url.protocol !== 'https:' ||
      url.username ||
      url.password ||
      url.search ||
      url.hash ||
      value.includes('?') ||
      value.includes('#')
    )
      return undefined;
    return `${url.origin}${url.pathname.replace(/\/+$/, '')}`;
  } catch {
    return undefined;
  }
}

/** The exact installer file name the release pipeline publishes for a platform and version. */
export function installerFileName(platform: 'darwin' | 'win32', version: string): string {
  return platform === 'darwin' ? `Varynth-darwin-arm64-${version}.dmg` : 'VarynthSetup.exe';
}

/**
 * Reads the selected channel's installer pointer over HTTPS and downloads the advertised
 * installer into a private temporary directory, enforcing the declared size and SHA-256.
 */
export class InstallerUpdateFeed implements IInstallerUpdateFeed {
  // #region Fields
  private readonly _fetch: typeof fetch;
  private readonly _downloadRoot: string;
  private readonly _stallTimeout: number;
  private readonly _checkTimeout: number;
  // #endregion

  public constructor(private readonly _options: IInstallerUpdateFeedOptions) {
    this._fetch = _options.fetch ?? ((input, init) => globalThis.fetch(input, init));
    this._downloadRoot = _options.downloadRoot ?? join(tmpdir(), 'varynth-updates');
    this._stallTimeout = _options.stallTimeoutMilliseconds ?? 60_000;
    this._checkTimeout = _options.checkTimeoutMilliseconds ?? 15_000;
  }

  /** The channel pointer URL; requested without a query string so caches revalidate it. */
  public manifestUrl(channel: UpdateChannel): string {
    return `${this._options.origin}/channels/${channel}/${this._options.platform}/${publishedArchitecture}/installer.json`;
  }

  /** @returns The advertised installer, or `undefined` while the channel has no release. */
  public async check(channel: UpdateChannel): Promise<IInstallerUpdate | undefined> {
    const response = await this._fetch(this.manifestUrl(channel), {
      cache: 'no-cache',
      headers: { accept: 'application/json' },
      redirect: 'follow',
      signal: AbortSignal.timeout(this._checkTimeout),
    });
    if (response.status === 404) {
      await response.body?.cancel();
      return undefined;
    }
    if (!response.ok || !response.body) {
      await response.body?.cancel();
      throw new Error('The update channel could not be read.');
    }
    if (response.url && new URL(response.url).protocol !== 'https:')
      throw new Error('The update channel was redirected away from HTTPS.');
    const manifest = ManifestSchema.parse(
      JSON.parse(await readBounded(response, manifestByteLimit)),
    );
    if (manifest.platform !== this._options.platform)
      throw new Error('The update channel does not match this platform.');
    const fileName = installerFileName(this._options.platform, manifest.version);
    const expectedUrl = `${releaseDownloadPrefix}v${manifest.version}/${fileName}`;
    if (manifest.artifact.name !== fileName || manifest.artifact.url !== expectedUrl)
      throw new Error('The update channel advertises an untrusted installer.');
    return {
      version: manifest.version,
      fileName,
      bytes: manifest.artifact.bytes,
      sha256: manifest.artifact.sha256,
      downloadUrl: expectedUrl,
    };
  }

  /**
   * Streams the installer into a fresh private directory below the download root. Earlier
   * downloads are removed first; any failure or cancellation removes the partial file.
   *
   * @returns The absolute path of the verified installer.
   */
  public async download(
    installer: IInstallerUpdate,
    options: { readonly onProgress: (receivedBytes: number) => void; readonly signal: AbortSignal },
  ): Promise<string> {
    this.assertTrusted(installer);
    await this.prepareRoot();
    const directory = await mkdtemp(join(this._downloadRoot, `${installer.version}-`));
    const filePath = join(directory, installer.fileName);
    const stall = new AbortController();
    let stallTimer = setTimeout(() => stall.abort(), this._stallTimeout);
    const signal = AbortSignal.any([options.signal, stall.signal]);
    let file: FileHandle | undefined;
    try {
      const response = await this._fetch(installer.downloadUrl, {
        headers: { accept: 'application/octet-stream' },
        redirect: 'follow',
        signal,
      });
      if (!response.ok || !response.body) throw new Error('The installer download failed.');
      if (response.url && new URL(response.url).protocol !== 'https:')
        throw new Error('The installer download was redirected away from HTTPS.');
      const declared = response.headers.get('content-length');
      if (
        declared !== null &&
        !response.headers.has('content-encoding') &&
        Number(declared) !== installer.bytes
      )
        throw new Error('The installer size does not match the update channel.');
      file = await open(filePath, 'wx', 0o600);
      const hash = createHash('sha256');
      const reader = response.body.getReader();
      let received = 0;
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        received += value.byteLength;
        if (received > installer.bytes) {
          await reader.cancel().catch(() => undefined);
          throw new Error('The installer is larger than the update channel declares.');
        }
        hash.update(value);
        await file.write(value);
        clearTimeout(stallTimer);
        stallTimer = setTimeout(() => stall.abort(), this._stallTimeout);
        options.onProgress(received);
      }
      if (received !== installer.bytes)
        throw new Error('The installer size does not match the update channel.');
      if (hash.digest('hex') !== installer.sha256)
        throw new Error('The installer checksum does not match the update channel.');
      await file.close();
      file = undefined;
      return filePath;
    } catch (error) {
      await file?.close().catch(() => undefined);
      await rm(directory, { recursive: true, force: true });
      throw error;
    } finally {
      clearTimeout(stallTimer);
    }
  }

  /** Re-reads a downloaded installer and requires the declared size and digest again. */
  public async verify(installer: IInstallerUpdate, filePath: string): Promise<void> {
    this.assertOwned(filePath);
    const metadata = await lstat(filePath);
    if (!metadata.isFile() || metadata.size !== installer.bytes)
      throw new Error('The downloaded installer changed.');
    const hash = createHash('sha256');
    for await (const chunk of createReadStream(filePath)) hash.update(chunk as Buffer);
    if (hash.digest('hex') !== installer.sha256)
      throw new Error('The downloaded installer changed.');
  }

  /** Opens a verified installer with the operating system (DMG mount or setup program). */
  public async launch(filePath: string): Promise<void> {
    this.assertOwned(filePath);
    const failure = await this._options.openPath(filePath);
    if (failure) throw new Error('The operating system could not open the installer.');
  }

  private assertTrusted(installer: IInstallerUpdate): void {
    const expected = installerFileName(this._options.platform, installer.version);
    if (
      !isReleaseVersion(installer.version) ||
      installer.fileName !== expected ||
      installer.downloadUrl !== `${releaseDownloadPrefix}v${installer.version}/${expected}`
    )
      throw new Error('The installer update is not trusted.');
  }

  private assertOwned(filePath: string): void {
    const location = relative(this._downloadRoot, dirname(filePath));
    if (
      !isAbsolute(filePath) ||
      !location ||
      location.startsWith('..') ||
      isAbsolute(location) ||
      location.includes('/') ||
      location.includes('\\')
    )
      throw new Error('Only installers Varynth downloaded can be opened.');
  }

  private async prepareRoot(): Promise<void> {
    await mkdir(this._downloadRoot, { recursive: true, mode: 0o700 });
    const metadata = await lstat(this._downloadRoot);
    if (
      !metadata.isDirectory() ||
      metadata.isSymbolicLink() ||
      (process.platform !== 'win32' &&
        ((metadata.mode & 0o077) !== 0 || metadata.uid !== process.getuid?.()))
    )
      throw new Error('The update download directory must be private.');
    const entries = await readdir(this._downloadRoot).catch(() => []);
    await Promise.all(
      entries.map((entry) =>
        rm(join(this._downloadRoot, entry), { recursive: true, force: true }).catch(
          () => undefined,
        ),
      ),
    );
  }
}

async function readBounded(response: Response, limit: number): Promise<string> {
  const reader = response.body!.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > limit) throw new Error('The update channel response is too large.');
      chunks.push(value);
    }
  } finally {
    await reader.cancel().catch(() => undefined);
  }
  return Buffer.concat(chunks).toString('utf8');
}
