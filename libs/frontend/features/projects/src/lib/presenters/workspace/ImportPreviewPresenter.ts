// #region Imports
import { inject, Injectable } from '@angular/core';
import { asyncCommand, command, ViewPresenter } from '@pixel-brewery/presenter-angular';
import { projectsLoc } from '../../loc/projects.de';
import { ProjectImportFlow } from '../../state/ProjectImportFlow';
// #endregion

/** Reviews the server-side import preview and applies it as a new revision. */
@Injectable()
export class ImportPreviewPresenter extends ViewPresenter {
  // #region Fields
  private readonly _flow = inject(ProjectImportFlow);
  private readonly _changeSelection = command<void>(() => this._flow.changeSelection());
  private readonly _apply = asyncCommand<void>(() => this._flow.apply(), this._flow.canApply);
  // #endregion

  // #region Properties
  public readonly loc = projectsLoc;
  public readonly preview = this._flow.preview;
  public readonly differences = this._flow.differences;
  public readonly hasErrors = this._flow.hasErrors;

  public get changeSelectionCommand() {
    return this._changeSelection;
  }
  public get applyCommand() {
    return this._apply;
  }
  // #endregion
}
