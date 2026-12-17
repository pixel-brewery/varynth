// #region Imports
import {
  isReleaseVersion,
  isUpdateChannel,
  parseUpdateState,
  type IUpdateChannelResult,
  type UpdateChannel,
  type UpdateFailureCode,
  type UpdateState,
} from '../../contracts/UpdateContract.js';
import type { IInstallerUpdate, IInstallerUpdateFeed } from './InstallerUpdateFeed.js';
// #endregion

/** First automatic check after launch. */
export const initialCheckDelay = 15_000;
/** Interval between automatic checks. */
export const checkInterval = 60 * 60 * 1000;
/** Delay before checking a newly selected channel. */
export const channelCheckDelay = 1000;
/** One progress publication per whole percent, at most every 150 ms. */
export const progressInterval = 150;

export interface IUpdateCoordinatorOptions {
  /** Undefined when the build has no update origin or the host is not supported. */
  readonly feed: IInstallerUpdateFeed | undefined;
  readonly currentVersion: string;
  readonly channel: UpdateChannel;
  readonly packaged: boolean;
  readonly platform: NodeJS.Platform;
  readonly architecture: string;
  readonly now?: () => Date;
  readonly setTimer?: (callback: () => void, milliseconds: number) => unknown;
  readonly clearTimer?: (timer: unknown) => void;
}

/**
 * Owns the exhaustive desktop update state in Main: checks the channel's installer pointer,
 * downloads and verifies the installer on request and opens it for installation. Download URLs,
 * file paths and digests never leave this object.
 */
export class UpdateCoordinator {
  // #region Fields
  private readonly _listeners = new Set<(state: UpdateState) => void>();
  private readonly _now: () => Date;
  private readonly _setTimer: (callback: () => void, milliseconds: number) => unknown;
  private readonly _clearTimer: (timer: unknown) => void;
  private _state: UpdateState;
  private _available: IInstallerUpdate | undefined;
  private _downloaded: { readonly installer: IInstallerUpdate; readonly path: string } | undefined;
  private _download: AbortController | undefined;
  private _checking: Promise<UpdateState> | undefined;
  private _timer: unknown;
  private _generation = 0;
  private _disposed = false;
  private _suspended = false;
  // #endregion

  public constructor(private readonly _options: IUpdateCoordinatorOptions) {
    this._now = _options.now ?? (() => new Date());
    this._setTimer =
      _options.setTimer ?? ((callback, milliseconds) => setTimeout(callback, milliseconds));
    this._clearTimer = _options.clearTimer ?? ((timer) => clearTimeout(timer as NodeJS.Timeout));
    this._state = this.initialState(_options.channel);
  }

  // #region Methods
  public snapshot(): UpdateState {
    return this._state;
  }

  public subscribe(listener: (state: UpdateState) => void): () => void {
    this._listeners.add(listener);
    return () => this._listeners.delete(listener);
  }

  /** Schedules the first automatic check; later checks follow hourly. */
  public start(firstCheckDelay = initialCheckDelay): void {
    this.schedule(firstCheckDelay);
  }

  /** Checks after system resume or screen unlock unless an operation is already active. */
  public wake(): void {
    if (this._state.kind === 'disabled' || this._suspended || this._disposed) return;
    this.schedule(0);
  }

  public check(): Promise<UpdateState> {
    const kind = this._state.kind;
    if (this._disposed || this._suspended || kind === 'disabled' || kind === 'ready')
      return Promise.resolve(this._state);
    if (kind === 'downloading') return Promise.resolve(this._state);
    this._checking ??= this.runCheck().finally(() => {
      this._checking = undefined;
    });
    return this._checking;
  }

  /** Changes and returns the channel; refused while a check or download is active. */
  public setChannel(channel: unknown): IUpdateChannelResult {
    if (!isUpdateChannel(channel)) throw new Error('Unknown update channel.');
    if (channel === this._state.channel) return { accepted: true, state: this._state };
    if (this._state.kind === 'checking' || this._state.kind === 'downloading' || this._suspended)
      return { accepted: false, state: this._state };
    this._generation += 1;
    this._available = undefined;
    this._downloaded = undefined;
    this.transition(this.initialState(channel));
    this.schedule(channelCheckDelay);
    return { accepted: true, state: this._state };
  }

  /** Starts the in-app download of the available installer. */
  public download(): boolean {
    if (this._state.kind === 'downloading' && this._download) return true;
    const installer = this._available;
    if (this._state.kind !== 'available' || !installer || this._suspended) return false;
    const controller = new AbortController();
    this._download = controller;
    this._downloaded = undefined;
    this.transition({
      ...this.base(),
      kind: 'downloading',
      targetVersion: installer.version,
      progress: 0,
    });
    void this.runDownload(installer, controller);
    return true;
  }

  /**
   * Re-verifies the ready installer before Main stops the local runtime. Failure publishes
   * `INSTALL_FAILED`; the next check offers the update again.
   */
  public async verifyReady(): Promise<boolean> {
    const downloaded = this._downloaded;
    if (this._state.kind !== 'ready' || !downloaded || !this._options.feed) return false;
    try {
      await this._options.feed.verify(downloaded.installer, downloaded.path);
      return this._state.kind === 'ready' && this._downloaded === downloaded;
    } catch {
      this._downloaded = undefined;
      this.fail('INSTALL_FAILED');
      return false;
    }
  }

  /** Stops scheduled work before the installation handoff. */
  public suspend(): void {
    this._suspended = true;
    this.clearSchedule();
  }

  /** Opens the verified installer. The caller quits Varynth afterwards in either case. */
  public async launchInstaller(): Promise<boolean> {
    const downloaded = this._downloaded;
    if (this._state.kind !== 'ready' || !downloaded || !this._options.feed) return false;
    try {
      await this._options.feed.launch(downloaded.path);
      return true;
    } catch {
      this._downloaded = undefined;
      this.fail('INSTALL_FAILED');
      return false;
    }
  }

  public dispose(): void {
    this._disposed = true;
    this._generation += 1;
    this.clearSchedule();
    this._download?.abort();
    this._download = undefined;
    this._listeners.clear();
  }

  private async runCheck(): Promise<UpdateState> {
    const feed = this._options.feed;
    if (!feed) return this._state;
    const generation = this._generation;
    const channel = this._state.channel;
    this.transition({ ...this.base(), kind: 'checking' });
    try {
      const installer = await feed.check(channel);
      if (generation !== this._generation) return this._state;
      const lastCheckedAt = this._now().toISOString();
      if (installer && this.isNewer(installer.version)) {
        this._available = installer;
        this.transition({
          currentVersion: this._options.currentVersion,
          channel,
          lastCheckedAt,
          kind: 'available',
          targetVersion: installer.version,
        });
      } else {
        this._available = undefined;
        this.transition({
          currentVersion: this._options.currentVersion,
          channel,
          lastCheckedAt,
          kind: 'idle',
        });
      }
    } catch {
      if (generation !== this._generation) return this._state;
      this._available = undefined;
      this.fail('CHECK_FAILED');
    }
    return this._state;
  }

  private async runDownload(
    installer: IInstallerUpdate,
    controller: AbortController,
  ): Promise<void> {
    let publishedPercent = 0;
    let publishedAt = this._now().getTime();
    try {
      const path = await this._options.feed!.download(installer, {
        signal: controller.signal,
        onProgress: (received) => {
          if (this._download !== controller || this._state.kind !== 'downloading') return;
          const percent = Math.min(100, Math.floor((received / installer.bytes) * 100));
          const at = this._now().getTime();
          if (percent <= publishedPercent || at - publishedAt < progressInterval) return;
          publishedPercent = percent;
          publishedAt = at;
          this.transition({ ...this._state, progress: percent / 100 });
        },
      });
      if (this._download !== controller) return;
      this._download = undefined;
      this._available = undefined;
      this._downloaded = { installer, path };
      this.transition({
        ...this.base(),
        kind: 'ready',
        targetVersion: installer.version,
        downloadedAt: this._now().toISOString(),
      });
    } catch {
      if (this._download !== controller) return;
      this._download = undefined;
      this._available = undefined;
      this.fail('DOWNLOAD_FAILED');
    }
  }

  private schedule(milliseconds: number): void {
    this.clearSchedule();
    if (this._state.kind === 'disabled' || this._disposed || this._suspended) return;
    this._timer = this._setTimer(() => {
      this._timer = undefined;
      void this.check().finally(() => {
        if (!this._disposed && !this._suspended && this._timer === undefined)
          this.schedule(checkInterval);
      });
    }, milliseconds);
  }

  private clearSchedule(): void {
    if (this._timer !== undefined) this._clearTimer(this._timer);
    this._timer = undefined;
  }

  private initialState(channel: UpdateChannel): UpdateState {
    const base = { currentVersion: this._options.currentVersion, channel } as const;
    if (!this._options.packaged) return { ...base, kind: 'disabled', reason: 'development' };
    if (this._options.platform !== 'darwin' && this._options.platform !== 'win32')
      return { ...base, kind: 'disabled', reason: 'unsupported-platform' };
    if (this._options.architecture !== 'arm64')
      return { ...base, kind: 'disabled', reason: 'unsupported-architecture' };
    if (!this._options.feed) return { ...base, kind: 'disabled', reason: 'not-configured' };
    return { ...base, kind: 'idle' };
  }

  private base(): Pick<UpdateState, 'currentVersion' | 'channel' | 'lastCheckedAt'> {
    return {
      currentVersion: this._options.currentVersion,
      channel: this._state.channel,
      ...(this._state.lastCheckedAt ? { lastCheckedAt: this._state.lastCheckedAt } : {}),
    };
  }

  private isNewer(candidate: string): boolean {
    if (!isReleaseVersion(this._options.currentVersion) || !isReleaseVersion(candidate))
      throw new Error('Desktop update versions must be numeric major.minor.patch values.');
    const current = this._options.currentVersion.split('.').map(Number);
    const next = candidate.split('.').map(Number);
    for (let index = 0; index < 3; index += 1)
      if (next[index] !== current[index]) return next[index]! > current[index]!;
    return false;
  }

  private fail(code: UpdateFailureCode): void {
    this.transition({ ...this.base(), kind: 'failed', code });
  }

  private transition(state: UpdateState): void {
    const parsed = parseUpdateState(state);
    if (!parsed) throw new Error('The update state violates its contract.');
    this._state = Object.freeze(parsed);
    for (const listener of this._listeners) listener(this._state);
  }
  // #endregion
}
