// #region Imports
import { computed, inject, Injectable } from '@angular/core';
import { asyncCommand, command, ViewPresenter } from '@pixel-brewery/presenter-angular';
import { DesktopUpdates, HostInfo, type DesktopUpdateChannel } from '@varynth/frontend-core';
import { updatesLoc } from '../../locale/updates.de';
import {
  formatUpdateText,
  updateNoticeText,
  updatePercent,
  updateStatusText,
} from '../updates/updateText';
// #endregion

const checkedFormat = new Intl.DateTimeFormat('de-DE', { dateStyle: 'medium', timeStyle: 'short' });

/** Desktop settings card: installed version, release channel, explicit check and installation. */
@Injectable()
export class WorkspaceUpdatesPresenter extends ViewPresenter {
  // #region Fields
  private readonly _updates = inject(DesktopUpdates);
  private readonly _host = inject(HostInfo);
  private readonly _idle = computed(() => !this._updates.busy());
  private readonly _check = asyncCommand<void>(
    () => this._updates.check(),
    computed(() => {
      const kind = this._updates.state()?.kind;
      return (
        this._idle() &&
        kind !== undefined &&
        kind !== 'disabled' &&
        kind !== 'checking' &&
        kind !== 'downloading' &&
        kind !== 'ready'
      );
    }),
  );
  private readonly _download = asyncCommand<void>(
    () => this._updates.download(),
    computed(() => this._idle() && this._updates.state()?.kind === 'available'),
  );
  private readonly _install = asyncCommand<void>(
    () => this._updates.install(),
    computed(() => this._idle() && this._updates.state()?.kind === 'ready'),
  );
  private readonly _channelEditable = computed(() => {
    const kind = this._updates.state()?.kind;
    return (
      this._idle() &&
      kind !== undefined &&
      kind !== 'disabled' &&
      kind !== 'checking' &&
      kind !== 'downloading'
    );
  });
  private readonly _selectChannel = command<DesktopUpdateChannel>((channel) => {
    if (channel !== this._updates.state()?.channel) void this._updates.setChannel(channel);
  }, this._channelEditable);
  private readonly _dismiss = command<void>(() => this._updates.dismissNotice());
  // #endregion

  // #region Properties
  public readonly loc = updatesLoc;
  public readonly state = this._updates.state;
  public readonly status = computed(() => updateStatusText(this._updates.state()));
  public readonly notice = computed(() => {
    const notice = this._updates.notice();
    return notice ? updateNoticeText(notice) : null;
  });
  public readonly checking = computed(() => this._updates.state()?.kind === 'checking');
  public readonly lastChecked = computed(() => {
    const checked = this._updates.state()?.lastCheckedAt;
    return checked ? checkedFormat.format(new Date(checked)) : updatesLoc.neverChecked;
  });
  public readonly channelHint = computed(() =>
    this._updates.state()?.channel === 'canary' ? updatesLoc.canaryHint : updatesLoc.stableHint,
  );
  public readonly downloadLabel = computed(() => {
    const state = this._updates.state();
    return state?.kind === 'available'
      ? formatUpdateText(updatesLoc.download, { version: state.targetVersion })
      : '';
  });
  public readonly downloadingLabel = computed(() => {
    const state = this._updates.state();
    return state?.kind === 'downloading'
      ? formatUpdateText(updatesLoc.downloading, { percent: updatePercent(state.progress) })
      : '';
  });
  public readonly downloadProgress = computed(() => {
    const state = this._updates.state();
    return state?.kind === 'downloading' ? state.progress : null;
  });
  public readonly installHint = this._host.isMacDesktop
    ? `${updatesLoc.installHint} ${updatesLoc.installHintMac}`
    : updatesLoc.installHint;

  public get checkCommand() {
    return this._check;
  }
  public get downloadCommand() {
    return this._download;
  }
  public get installCommand() {
    return this._install;
  }
  public get selectChannelCommand() {
    return this._selectChannel;
  }
  public get channelEditable() {
    return this._channelEditable;
  }
  public get dismissNoticeCommand() {
    return this._dismiss;
  }
  // #endregion

  public override initialize(): void {
    if (this.initialized() || this.disposed()) return;
    super.initialize();
    void this._updates.initialize();
  }
}
