// #region Imports
import { computed, inject, Injectable } from '@angular/core';
import { asyncCommand, ViewPresenter } from '@pixel-brewery/presenter-angular';
import { projectsLoc } from '../../loc/projects.de';
import { ProjectRevisionHistory } from '../../state/ProjectRevisionHistory';
import { ProjectWorkspaceSession } from '../../state/ProjectWorkspaceSession';
// #endregion

/** Pages the revision history, picks the inspected revision and exports the current one. */
@Injectable()
export class ProjectVersionsPresenter extends ViewPresenter {
  // #region Fields
  private readonly _session = inject(ProjectWorkspaceSession);
  private readonly _history = inject(ProjectRevisionHistory);
  private readonly _inspect = asyncCommand<number>((revision) => this._history.inspect(revision));
  private readonly _more = asyncCommand<void>(
    () => this._history.load(true),
    this._history.hasMore,
  );
  private readonly _export = asyncCommand<number | undefined>((revision) =>
    this._history.export(revision),
  );
  // #endregion

  // #region Properties
  public readonly loc = projectsLoc;
  public readonly revisions = this._history.revisions;
  public readonly inspectedNumber = computed(() => this._history.revisionPreview()?.number);
  public readonly currentRevision = computed(() => this._session.project()?.currentRevision);

  public get inspectCommand() {
    return this._inspect;
  }
  public get moreCommand() {
    return this._more;
  }
  public get exportCommand() {
    return this._export;
  }
  // #endregion
}
