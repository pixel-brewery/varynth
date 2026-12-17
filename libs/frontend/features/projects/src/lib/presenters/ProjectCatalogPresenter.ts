// #region Imports
import { inject, Injectable } from '@angular/core';
import { Router } from '@angular/router';
import { asyncCommand, ViewPresenter } from '@pixel-brewery/presenter-angular';
import { projectsLoc } from '../loc/projects.de';
import { ProjectCatalogSession } from '../state/ProjectCatalogSession';
// #endregion

/** Starts the page-scoped catalog session and owns the page heading, notice and lifecycle. */
@Injectable()
export class ProjectCatalogPresenter extends ViewPresenter {
  // #region Fields
  private readonly _session = inject(ProjectCatalogSession);
  private readonly _router = inject(Router);
  private readonly _newProject = asyncCommand<void>(async () => {
    await this._router.navigate(['/projects/new']);
  });
  private readonly _importProject = asyncCommand<void>(async () => {
    await this._router.navigate(['/projects/new'], { queryParams: { next: 'import' } });
  });
  private readonly _back = asyncCommand<void>(async () => {
    await this._router.navigate(['/projects']);
  });
  // #endregion

  // #region Properties
  public readonly loc = projectsLoc;
  public readonly creating = this._session.creating;
  public readonly notice = this._session.notice;

  public get newProject() {
    return this._newProject;
  }
  public get importProject() {
    return this._importProject;
  }
  public get back() {
    return this._back;
  }
  // #endregion

  // #region Methods
  public override initialize(): void {
    if (this.initialized() || this.disposed()) return;
    super.initialize();
    this._session.start();
  }

  public override dispose(): void {
    if (this.disposed()) return;
    super.dispose();
    this._session.stop();
  }
  // #endregion
}
