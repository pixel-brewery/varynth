import type { IBackendLaunch } from './BackendProcess.js';
import { isRuntimeUrl } from './NavigationPolicy.js';

export interface ILocalSessionRecoveryOptions {
  readonly origin: () => string;
  readonly active: () => boolean;
  readonly probe: () => Promise<Response>;
  readonly requestAdmission: () => Promise<IBackendLaunch>;
  readonly load: (launch: IBackendLaunch) => Promise<void>;
  readonly failed: () => void;
}

export interface ILocalPageResponse {
  readonly url: string;
  readonly statusCode: number;
  readonly resourceType: string;
  readonly webContentsId?: number;
}

/** Re-admit rejected main-page navigations without reloading a live page holding unsaved drafts. */
export class LocalSessionRecovery {
  private _recovering: Promise<boolean> | undefined;
  private _loading = false;
  private _rejected = false;
  private _disposed = false;
  private _scheduled: ReturnType<typeof setImmediate> | undefined;

  public constructor(private readonly _options: ILocalSessionRecoveryOptions) {}

  public get pending(): boolean {
    return this._scheduled !== undefined || this._recovering !== undefined;
  }

  /** Cancel a denied page before Chromium commits its JSON/CSP document, then renew on the next turn. */
  public onHeadersReceived(
    details: ILocalPageResponse,
    windowId: number,
    callback: (response: { cancel?: boolean }) => void,
  ): void {
    if (
      details.statusCode !== 403 ||
      details.resourceType !== 'mainFrame' ||
      details.webContentsId !== windowId ||
      !isRuntimeUrl(details.url, this._options.origin()) ||
      !this.active()
    ) {
      callback({});
      return;
    }
    callback({ cancel: true });
    if (this._recovering) {
      if (this._loading) this._rejected = true;
      return;
    }
    if (this._scheduled) return;
    this._scheduled = setImmediate(() => {
      this._scheduled = undefined;
      void this.onNavigation(details.url, details.statusCode);
    });
  }

  public onNavigation(url: string, status: number): Promise<boolean> {
    if (
      status !== 403 ||
      !isRuntimeUrl(url, this._options.origin()) ||
      this._disposed ||
      !this._options.active()
    )
      return Promise.resolve(false);
    if (this._recovering) {
      if (this._loading) this._rejected = true;
      return this._recovering;
    }
    // The probe reads the ordinary root; one-use launch URLs are never replayed.
    this._recovering = this.recover().finally(() => {
      this._recovering = undefined;
    });
    return this._recovering;
  }

  public dispose(): void {
    this._disposed = true;
    if (this._scheduled) clearImmediate(this._scheduled);
    this._scheduled = undefined;
  }

  private async recover(): Promise<boolean> {
    try {
      const confirmed = await isSessionRequired(await this._options.probe());
      if (!this.active()) return false;
      if (!confirmed)
        throw new Error('The cancelled local page could not be confirmed as a stale session.');
      const launch = await this._options.requestAdmission();
      if (!this.active()) return false;
      this._loading = true;
      this._rejected = false;
      try {
        await this._options.load(launch);
      } finally {
        this._loading = false;
      }
      if (this._rejected) throw new Error('The renewed local session was rejected.');
      return true;
    } catch {
      if (this.active()) this._options.failed();
      return false;
    }
  }

  private active(): boolean {
    return !this._disposed && this._options.active();
  }
}

/** Read only a bounded local-admission denial; no project content or credentials are exposed. */
async function isSessionRequired(response: Response): Promise<boolean> {
  let reader: ReadableStreamDefaultReader<Uint8Array> | undefined;
  try {
    if (
      response.status !== 403 ||
      !response.headers.get('content-type')?.startsWith('application/problem+json')
    )
      return false;
    reader = response.body?.getReader();
    if (!reader) return false;
    const chunks: Uint8Array[] = [];
    let size = 0;
    for (;;) {
      const chunk = await reader.read();
      if (chunk.done) break;
      size += chunk.value.byteLength;
      if (size > 4_096) return false;
      chunks.push(chunk.value);
    }
    const problem: unknown = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    return (
      problem !== null &&
      typeof problem === 'object' &&
      'code' in problem &&
      problem.code === 'LOCAL_SESSION_REQUIRED'
    );
  } catch {
    return false;
  } finally {
    if (reader) await reader.cancel().catch(() => undefined);
    else await response.body?.cancel().catch(() => undefined);
  }
}
