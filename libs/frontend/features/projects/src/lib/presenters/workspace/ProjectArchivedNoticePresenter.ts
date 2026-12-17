// #region Imports
import { computed, inject, Injectable } from '@angular/core';
import { asyncCommand, ViewPresenter } from '@pixel-brewery/presenter-angular';
import { projectsLoc } from '../../loc/projects.de';
import { ProjectMetadataEditor } from '../../state/ProjectMetadataEditor';
import { ProjectWorkspaceSession } from '../../state/ProjectWorkspaceSession';
// #endregion

/** Explains that an archived project is read-only and offers to restore it. */
@Injectable()
export class ProjectArchivedNoticePresenter extends ViewPresenter {
  // #region Fields
  private readonly _session = inject(ProjectWorkspaceSession);
  private readonly _metadata = inject(ProjectMetadataEditor);
  private readonly _restore = asyncCommand<void>(
    () => this._metadata.toggleArchive(),
    this._metadata.canToggleArchive,
  );
  // #endregion

  // #region Properties
  public readonly loc = projectsLoc;
  public readonly archived = computed(() => !!this._session.project()?.archivedAt);

  public get restoreCommand() {
    return this._restore;
  }
  // #endregion
}
