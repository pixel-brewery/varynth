// #region Imports
import { computed, inject, Injectable } from '@angular/core';
import { asyncCommand, ViewPresenter } from '@pixel-brewery/presenter-angular';
import { projectsLoc } from '../../loc/projects.de';
import { ProjectCheckpointEditor } from '../../state/ProjectCheckpointEditor';
import { ProjectRevisionHistory } from '../../state/ProjectRevisionHistory';
// #endregion

/** Commits the current revision as a named checkpoint with a message. */
@Injectable()
export class RevisionCheckpointPresenter extends ViewPresenter {
  // #region Fields
  private readonly _checkpoint = inject(ProjectCheckpointEditor);
  private readonly _history = inject(ProjectRevisionHistory);
  private readonly _create = asyncCommand<void>(
    () => this._checkpoint.create(),
    this._checkpoint.canCreate,
  );
  // #endregion

  // #region Properties
  public readonly loc = projectsLoc;
  public readonly open = this._checkpoint.open;
  /** The checkpoint steps back to a secondary action while a proposal waits for review. */
  public readonly secondary = computed(() => !!this._history.proposal());

  public get form() {
    return this._checkpoint.form;
  }
  public get createCommand() {
    return this._create;
  }
  // #endregion
}
