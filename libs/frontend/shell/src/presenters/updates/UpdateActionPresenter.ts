// #region Imports
import { computed, inject, Injectable } from '@angular/core';
import { Router } from '@angular/router';
import { asyncCommand, ViewPresenter } from '@pixel-brewery/presenter-angular';
import { DesktopUpdates } from '@varynth/frontend-core';
import { updatesLoc } from '../../locale/updates.de';
import { formatUpdateText, updatePercent } from './updateText';
// #endregion

/** The shell's compact update action: download, progress, restart or a failure pointer. */
@Injectable()
export class UpdateActionPresenter extends ViewPresenter {
  // #region Fields
  private readonly _updates = inject(DesktopUpdates);
  private readonly _router = inject(Router);
  private readonly _download = asyncCommand<void>(
    () => this._updates.download(),
    computed(() => this._updates.state()?.kind === 'available' && !this._updates.busy()),
  );
  private readonly _install = asyncCommand<void>(
    () => this._updates.install(),
    computed(() => this._updates.state()?.kind === 'ready' && !this._updates.busy()),
  );
  private readonly _openSettings = asyncCommand<void>(async () => {
    await this._router.navigateByUrl('/settings');
  });
  private readonly _action = computed(() => {
    const state = this._updates.state();
    const loc = updatesLoc.action;
    switch (state?.kind) {
      case 'available':
        return {
          label: formatUpdateText(loc.available, { version: state.targetVersion }),
          ariaLabel: formatUpdateText(loc.availableLabel, { version: state.targetVersion }),
          icon: 'download',
          variant: 'primary' as const,
          appearance: 'soft' as const,
          progress: null,
          command: this._download,
        };
      case 'downloading': {
        const values = {
          version: state.targetVersion,
          percent: updatePercent(state.progress),
        };
        return {
          label: formatUpdateText(loc.downloading, values),
          ariaLabel: formatUpdateText(loc.downloadingLabel, values),
          icon: 'download',
          variant: 'primary' as const,
          appearance: 'soft' as const,
          progress: state.progress,
          command: this._download,
        };
      }
      case 'ready':
        return {
          label: loc.ready,
          ariaLabel: formatUpdateText(loc.readyLabel, { version: state.targetVersion }),
          icon: 'restore',
          variant: 'primary' as const,
          appearance: 'solid' as const,
          progress: null,
          command: this._install,
        };
      case 'failed':
        return state.code === 'CHECK_FAILED'
          ? null
          : {
              label: loc.failed,
              ariaLabel: loc.failedLabel,
              icon: 'error-circle',
              variant: 'warning' as const,
              appearance: 'plain' as const,
              progress: null,
              command: this._openSettings,
            };
      default:
        return null;
    }
  });
  // #endregion

  // #region Properties
  public get action() {
    return this._action;
  }
  // #endregion

  public override initialize(): void {
    if (this.initialized() || this.disposed()) return;
    super.initialize();
    void this._updates.initialize();
  }
}
