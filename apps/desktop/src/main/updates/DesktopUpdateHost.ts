// #region Imports
import type {
  IUpdateChannelResult,
  IUpdateDownloadResult,
  IUpdateInstallResult,
  UpdateState,
} from '../../contracts/UpdateContract.js';
import type { UpdateCoordinator } from './UpdateCoordinator.js';
// #endregion

export interface IDesktopUpdateHostOptions {
  readonly coordinator: UpdateCoordinator;
  readonly persistChannel: (channel: UpdateState['channel']) => void;
  /** Native confirmation; unsaved renderer input cannot be detected from Main. */
  readonly confirmInstall: (targetVersion: string) => Promise<boolean>;
  /** Logs out and stops only the runtime this host owns; `false` when cleanup is unconfirmed. */
  readonly stopRuntime: () => Promise<boolean>;
  readonly quit: () => void;
  readonly reportFailure: (failure: 'runtime-stop' | 'installer-open') => void;
}

/**
 * Mediates the renderer's bounded update intents. Installation is a deliberate sequence:
 * confirm, re-verify the installer, stop the owned local runtime, open the installer and quit.
 */
export class DesktopUpdateHost {
  private _install: Promise<IUpdateInstallResult> | undefined;
  private _installing = false;

  public constructor(private readonly _options: IDesktopUpdateHostOptions) {}

  public get installing(): boolean {
    return this._installing;
  }

  public get(): UpdateState {
    return this._options.coordinator.snapshot();
  }

  public check(): Promise<UpdateState> {
    return this._options.coordinator.check();
  }

  public download(): IUpdateDownloadResult {
    return { outcome: this._options.coordinator.download() ? 'started' : 'not-available' };
  }

  public setChannel(candidate: unknown): IUpdateChannelResult {
    const channel =
      candidate !== null && typeof candidate === 'object' && 'channel' in candidate
        ? candidate.channel
        : undefined;
    if (
      candidate === null ||
      typeof candidate !== 'object' ||
      Object.keys(candidate).length !== 1 ||
      (channel !== 'stable' && channel !== 'canary')
    )
      return { accepted: false, state: this._options.coordinator.snapshot() };
    const previous = this._options.coordinator.snapshot().channel;
    const result = this._options.coordinator.setChannel(channel);
    if (result.accepted && previous !== channel) {
      try {
        this._options.persistChannel(channel);
      } catch {
        // Keep the running selection; only its persistence for the next launch failed.
      }
    }
    return result;
  }

  public install(): Promise<IUpdateInstallResult> {
    this._install ??= this.runInstall().finally(() => {
      if (!this._installing) this._install = undefined;
    });
    return this._install;
  }

  private async runInstall(): Promise<IUpdateInstallResult> {
    const coordinator = this._options.coordinator;
    const state = coordinator.snapshot();
    if (state.kind !== 'ready') return { outcome: 'not-ready' };
    if (!(await this._options.confirmInstall(state.targetVersion))) return { outcome: 'deferred' };
    if (!(await coordinator.verifyReady())) return { outcome: 'not-ready' };
    this._installing = true;
    coordinator.suspend();
    if (!(await this._options.stopRuntime())) {
      this._options.reportFailure('runtime-stop');
      this._options.quit();
      return { outcome: 'installing' };
    }
    if (!(await coordinator.launchInstaller())) this._options.reportFailure('installer-open');
    this._options.quit();
    return { outcome: 'installing' };
  }
}
