// #region Imports
import { inject, Injectable } from '@angular/core';
import { asyncCommand, ViewPresenter } from '@pixel-brewery/presenter-angular';
import { projectsLoc } from '../../loc/projects.de';
import { ProjectCatalogSession } from '../../state/ProjectCatalogSession';
// #endregion

/** Edits the new project's name and namespace and creates the empty local project. */
@Injectable()
export class ProjectCreatePresenter extends ViewPresenter {
  // #region Fields
  private readonly _session = inject(ProjectCatalogSession);
  private readonly _create = asyncCommand<void>(
    () => this._session.create(),
    this._session.canCreate,
  );
  // #endregion

  // #region Properties
  public readonly loc = projectsLoc;
  public readonly error = this._session.error;

  public get createForm() {
    return this._session.createForm;
  }
  public get create() {
    return this._create;
  }
  // #endregion
}
