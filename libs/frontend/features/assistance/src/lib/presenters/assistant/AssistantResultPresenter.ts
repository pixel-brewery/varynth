// #region Imports
import { inject, Injectable } from '@angular/core';
import { asyncCommand, ViewPresenter } from '@pixel-brewery/presenter-angular';
import { assistanceLoc } from '../../loc/assistance.de';
import { AssistantSession } from '../../state/AssistantSession';
// #endregion

/** Shows the transient answer or proposal and hands a proposal to the project for review. */
@Injectable()
export class AssistantResultPresenter extends ViewPresenter {
  // #region Fields
  private readonly _session = inject(AssistantSession);
  private readonly _review = asyncCommand<void>(
    () => this._session.reviewResult(),
    this._session.canReview,
  );
  // #endregion

  // #region Properties
  public readonly loc = assistanceLoc;
  public readonly busy = this._session.busy;
  public readonly result = this._session.result;
  public readonly resultStale = this._session.resultStale;
  public readonly differences = this._session.differences;

  public get reviewCommand() {
    return this._review;
  }
  // #endregion
}
