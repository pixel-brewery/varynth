// #region Imports
import { inject, Injectable } from '@angular/core';
import { command, ViewPresenter } from '@pixel-brewery/presenter-angular';
import { projectsLoc } from '../../loc/projects.de';
import { ProjectImportFlow } from '../../state/ProjectImportFlow';
// #endregion

/** Frames the import steps and opens the export guides for the selected source. */
@Injectable()
export class ProjectImportPresenter extends ViewPresenter {
  // #region Fields
  private readonly _flow = inject(ProjectImportFlow);
  private readonly _openHelp = command<void>(() => this._flow.openHelp());
  // #endregion

  // #region Properties
  public readonly loc = projectsLoc;
  public readonly stage = this._flow.stage;
  public readonly hasErrors = this._flow.hasErrors;

  public get openHelpCommand() {
    return this._openHelp;
  }
  // #endregion
}
