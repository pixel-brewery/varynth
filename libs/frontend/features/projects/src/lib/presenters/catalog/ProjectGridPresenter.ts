// #region Imports
import { inject, Injectable } from '@angular/core';
import { Router } from '@angular/router';
import { asyncCommand, ViewPresenter } from '@pixel-brewery/presenter-angular';
import type { IProjectSummaryResponse } from '../../../api/models/IProjectSummaryResponse';
import { projectsLoc } from '../../loc/projects.de';
import { ProjectCatalogSession } from '../../state/ProjectCatalogSession';
// #endregion

/** Shows the catalog states and project cards and runs their open, duplicate, archive and delete actions. */
@Injectable()
export class ProjectGridPresenter extends ViewPresenter {
  // #region Fields
  private readonly _session = inject(ProjectCatalogSession);
  private readonly _router = inject(Router);
  private readonly _reload = asyncCommand<void>(() => this._session.reload());
  private readonly _importProject = asyncCommand<void>(async () => {
    await this._router.navigate(['/projects/new'], { queryParams: { next: 'import' } });
  });
  private readonly _open = asyncCommand<string>(async (id) => {
    await this._router.navigate(['/projects', id, 'overview']);
  });
  private readonly _duplicate = asyncCommand<IProjectSummaryResponse>(
    (project) => this._session.duplicate(project),
    this._session.canMutate,
  );
  private readonly _toggleArchive = asyncCommand<IProjectSummaryResponse>(
    (project) => this._session.toggleArchive(project),
    this._session.canMutate,
  );
  private readonly _deleteProject = asyncCommand<IProjectSummaryResponse>(
    (project) => this._session.delete(project),
    this._session.canMutate,
  );
  // #endregion

  // #region Properties
  public readonly loc = projectsLoc;
  public readonly projects = this._session.projects;
  public readonly loading = this._session.loading;
  public readonly searching = this._session.searching;
  public readonly error = this._session.error;
  public readonly deletingId = this._session.deletingId;
  public readonly deleteHoldDuration = 3_000;

  public get reload() {
    return this._reload;
  }
  public get importProject() {
    return this._importProject;
  }
  public get open() {
    return this._open;
  }
  public get duplicate() {
    return this._duplicate;
  }
  public get toggleArchive() {
    return this._toggleArchive;
  }
  public get deleteProject() {
    return this._deleteProject;
  }
  // #endregion
}
