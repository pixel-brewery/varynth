// #region Imports
import { computed, inject, Injectable } from '@angular/core';
import { ViewPresenter } from '@pixel-brewery/presenter-angular';
import { projectsLoc } from '../../loc/projects.de';
import { ProjectWorkspaceSession } from '../../state/ProjectWorkspaceSession';
// #endregion

/** Projects the session's error, notice and busy state into the workspace status region. */
@Injectable()
export class WorkspaceStatusPresenter extends ViewPresenter {
  // #region Fields
  private readonly _session = inject(ProjectWorkspaceSession);
  // #endregion

  // #region Properties
  public readonly loc = projectsLoc;
  public readonly error = this._session.error;
  public readonly notice = this._session.notice;
  public readonly noticeVariant = this._session.noticeVariant;
  public readonly noticeHeader = this._session.noticeHeader;
  public readonly busy = computed(() => this._session.loading() || this._session.mutating());
  public readonly busyLabel = computed(() =>
    this._session.mutating() ? projectsLoc.saving : projectsLoc.loading,
  );
  public readonly visible = computed(() => !!this.error() || !!this.notice() || this.busy());
  // #endregion
}
