// #region Imports
import { computed, inject, Injectable } from '@angular/core';
import { asyncCommand, ViewPresenter } from '@pixel-brewery/presenter-angular';
import { projectsLoc } from '../../loc/projects.de';
import { ProjectMetadataEditor } from '../../state/ProjectMetadataEditor';
import { ProjectWorkingCopy } from '../../state/ProjectWorkingCopy';
import { ProjectWorkspaceSession } from '../../state/ProjectWorkspaceSession';
// #endregion

/** Edits the project name and namespace and offers duplicate, archive and discard-all. */
@Injectable()
export class ProjectIdentityPresenter extends ViewPresenter {
  // #region Fields
  private readonly _session = inject(ProjectWorkspaceSession);
  private readonly _metadata = inject(ProjectMetadataEditor);
  private readonly _workingCopy = inject(ProjectWorkingCopy);
  private readonly _save = asyncCommand<void>(() => this._metadata.save(), this._metadata.canSave);
  private readonly _discardAll = asyncCommand<void>(() => this._workingCopy.discardAll());
  private readonly _duplicate = asyncCommand<void>(
    () => this._metadata.duplicate(),
    this._session.canWrite,
  );
  private readonly _toggleArchive = asyncCommand<void>(
    () => this._metadata.toggleArchive(),
    this._metadata.canToggleArchive,
  );
  // #endregion

  // #region Properties
  public readonly loc = projectsLoc;
  public readonly archived = computed(() => !!this._session.project()?.archivedAt);
  public readonly hasDrafts = this._workingCopy.hasDrafts;

  public get form() {
    return this._metadata.form;
  }
  public get saveCommand() {
    return this._save;
  }
  public get discardAllCommand() {
    return this._discardAll;
  }
  public get duplicateCommand() {
    return this._duplicate;
  }
  public get toggleArchiveCommand() {
    return this._toggleArchive;
  }
  // #endregion
}
