// #region Imports
import { inject, Injectable } from '@angular/core';
import { ViewPresenter } from '@pixel-brewery/presenter-angular';
import { projectsLoc } from '../../loc/projects.de';
import { ProjectFolderPresenter } from '../ProjectFolderPresenter';
// #endregion

/** Shows the bound repository folder and its choose, sync, refresh and detach actions. */
@Injectable()
export class ProjectFolderCardPresenter extends ViewPresenter {
  // #region Fields
  private readonly _folder = inject(ProjectFolderPresenter);
  // #endregion

  // #region Properties
  public readonly loc = projectsLoc;
  public readonly status = this._folder.status;
  public readonly loading = this._folder.loading;
  public readonly action = this._folder.action;
  public readonly pickerAvailable = this._folder.pickerAvailable;
  public readonly error = this._folder.error;
  public readonly notice = this._folder.notice;
  public readonly stateLabel = this._folder.stateLabel;
  public readonly stateVariant = this._folder.stateVariant;
  public readonly persistedError = this._folder.persistedError;

  public get chooseCommand() {
    return this._folder.choose;
  }
  public get syncCommand() {
    return this._folder.sync;
  }
  public get refreshCommand() {
    return this._folder.refresh;
  }
  public get detachCommand() {
    return this._folder.detach;
  }
  // #endregion
}
