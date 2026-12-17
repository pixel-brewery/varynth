// #region Imports
import { inject, Injectable } from '@angular/core';
import { asyncCommand, ViewPresenter } from '@pixel-brewery/presenter-angular';
import type { IAssistanceStartNativeLoginRequest } from '../../../api/models/IAssistanceStartNativeLoginRequest';
import { assistanceLoc } from '../../loc/assistance.de';
import { ConnectionsSession } from '../../state/ConnectionsSession';
// #endregion

/** Starts, follows, answers and cancels an explicit native sign-in for the selected assistant. */
@Injectable()
export class ConnectionNativeSignInPresenter extends ViewPresenter {
  // #region Fields
  private readonly _session = inject(ConnectionsSession);
  private readonly _login = asyncCommand<IAssistanceStartNativeLoginRequest['methodId']>(
    (method) => this._session.login(method),
    this._session.canLogin,
  );
  private readonly _check = asyncCommand<void>(() => this._session.check(), this._session.canCheck);
  private readonly _refresh = asyncCommand<void>(
    () => this._session.refreshLogin(),
    this._session.canRefreshLogin,
  );
  private readonly _cancel = asyncCommand<void>(
    () => this._session.cancelLogin(),
    this._session.canCancelLogin,
  );
  private readonly _respond = asyncCommand<void>(
    () => this._session.respond(),
    this._session.canRespond,
  );
  // #endregion

  // #region Properties
  public readonly loc = assistanceLoc;
  public readonly selected = this._session.selected;
  public readonly busy = this._session.busy;
  public readonly auth = this._session.auth;
  public readonly authLabel = this._session.authLabel;
  public readonly authField = this._session.authField;
  public readonly multipleAuthFields = this._session.multipleAuthFields;
  public readonly authFailure = this._session.authFailure;

  public get responseForm() {
    return this._session.responseForm;
  }
  public get loginCommand() {
    return this._login;
  }
  public get checkCommand() {
    return this._check;
  }
  public get refreshCommand() {
    return this._refresh;
  }
  public get cancelCommand() {
    return this._cancel;
  }
  public get respondCommand() {
    return this._respond;
  }
  // #endregion
}
