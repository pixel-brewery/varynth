// #region Imports
import { inject, Injectable } from '@angular/core';
import { asyncCommand, ViewPresenter } from '@pixel-brewery/presenter-angular';
import { projectsLoc } from '../../loc/projects.de';
import { ProjectWorkspaceSession } from '../../state/ProjectWorkspaceSession';
// #endregion

/** Switches the active context whose resolved values the workspace shows and edits. */
@Injectable()
export class ProjectContextSwitchPresenter extends ViewPresenter {
  // #region Fields
  private readonly _session = inject(ProjectWorkspaceSession);
  private readonly _select = asyncCommand<string>((id) =>
    this._session.changeContext(id).catch(() => this._session.report('offline')),
  );
  // #endregion

  // #region Properties
  public readonly loc = projectsLoc;
  public readonly contexts = this._session.contexts;
  public readonly contextId = this._session.contextId;
  public readonly resolving = this._session.resolving;

  public get selectCommand() {
    return this._select;
  }
  // #endregion
}
