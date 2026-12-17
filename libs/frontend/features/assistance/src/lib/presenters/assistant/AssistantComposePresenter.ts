// #region Imports
import { computed, inject, Injectable } from '@angular/core';
import { asyncCommand, ViewPresenter } from '@pixel-brewery/presenter-angular';
import { assistanceLoc } from '../../loc/assistance.de';
import { AssistantSession } from '../../state/AssistantSession';
// #endregion

/** Edits the visible context and prompt and sends an explain or proposal request. */
@Injectable()
export class AssistantComposePresenter extends ViewPresenter {
  // #region Fields
  private readonly _session = inject(AssistantSession);
  private readonly _explain = asyncCommand<void>(
    () => this._session.ask('explain'),
    this._session.canExplain,
  );
  private readonly _propose = asyncCommand<void>(
    () => this._session.ask('proposal'),
    this._session.canPropose,
  );
  private readonly _cancel = asyncCommand<void>(
    () => this._session.cancelRequest(),
    this._session.busy,
  );
  // #endregion

  // #region Properties
  public readonly loc = assistanceLoc;
  public readonly context = this._session.context;
  public readonly busy = this._session.busy;
  public readonly contextBadge = computed(() =>
    this._session.editedJson()
      ? assistanceLoc.localContext
      : this._session.context()?.source === 'working-copy'
        ? assistanceLoc.currentDraft
        : assistanceLoc.savedContext,
  );
  /** The propose button steps back to an outline once a proposal is on screen. */
  public readonly proposeAppearance = computed(() =>
    this._session.result()?.response?.proposal ? 'outline' : 'solid',
  );

  public get form() {
    return this._session.form;
  }
  public get explainCommand() {
    return this._explain;
  }
  public get proposeCommand() {
    return this._propose;
  }
  public get cancelCommand() {
    return this._cancel;
  }
  // #endregion
}
