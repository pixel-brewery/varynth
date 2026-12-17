// #region Imports
import { inject, Injectable } from '@angular/core';
import { asyncCommand, command, ViewPresenter } from '@pixel-brewery/presenter-angular';
import { projectsLoc } from '../../loc/projects.de';
import { ProjectRevisionHistory } from '../../state/ProjectRevisionHistory';
// #endregion

/** Reviews a staged assistant or plugin proposal and commits or discards it. */
@Injectable()
export class RevisionProposalPresenter extends ViewPresenter {
  // #region Fields
  private readonly _history = inject(ProjectRevisionHistory);
  private readonly _save = asyncCommand<void>(
    () => this._history.saveProposal(),
    this._history.canSaveProposal,
  );
  private readonly _discard = command<void>(() => this._history.discardProposal());
  // #endregion

  // #region Properties
  public readonly loc = projectsLoc;
  public readonly proposal = this._history.proposal;
  public readonly stale = this._history.proposalStale;
  public readonly differences = this._history.proposalDifferences;

  public get saveCommand() {
    return this._save;
  }
  public get discardCommand() {
    return this._discard;
  }
  // #endregion
}
