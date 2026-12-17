// #region Imports
import { inject, Injectable } from '@angular/core';
import { Router } from '@angular/router';
import { asyncCommand, ViewPresenter } from '@pixel-brewery/presenter-angular';
import { HostInfo, ThemePreferences } from '@varynth/frontend-core';
import { infoLoc } from '../../locale/info.de';
// #endregion

/** Explains the local workspace identity until cloud accounts exist. */
@Injectable()
export class WorkspaceAccountPresenter extends ViewPresenter {
  // #region Fields
  private readonly _router = inject(Router);
  private readonly _theme = inject(ThemePreferences);
  private readonly _host = inject(HostInfo);
  private readonly _navigate = asyncCommand<string>(async (path) => {
    await this._router.navigateByUrl(path);
  });
  // #endregion

  // #region Properties
  public readonly loc = infoLoc;
  public readonly copy = infoLoc.account;
  public readonly workspaceName = this._theme.workspaceName;
  public readonly surface = this._host.surface;

  public get navigateCommand() {
    return this._navigate;
  }
  // #endregion
}
