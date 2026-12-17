// #region Imports
import { inject, Injectable } from '@angular/core';
import { asyncCommand, ViewPresenter } from '@pixel-brewery/presenter-angular';
import { projectsLoc } from '../../loc/projects.de';
import { ProjectRevisionHistory } from '../../state/ProjectRevisionHistory';
// #endregion

/** Compares the inspected revision with the current one and restores or exports it. */
@Injectable()
export class RevisionPreviewPresenter extends ViewPresenter {
  // #region Fields
  private readonly _history = inject(ProjectRevisionHistory);
  private readonly _restore = asyncCommand<void>(
    () => this._history.restore(),
    this._history.canRestore,
  );
  private readonly _export = asyncCommand<number | undefined>((revision) =>
    this._history.export(revision),
  );
  // #endregion

  // #region Properties
  public readonly loc = projectsLoc;
  public readonly revision = this._history.revisionPreview;
  public readonly differences = this._history.revisionDifferences;

  public get restoreCommand() {
    return this._restore;
  }
  public get exportCommand() {
    return this._export;
  }
  // #endregion
}
