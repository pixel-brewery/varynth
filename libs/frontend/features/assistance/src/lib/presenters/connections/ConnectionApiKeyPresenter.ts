// #region Imports
import { inject, Injectable } from '@angular/core';
import { asyncCommand, ViewPresenter } from '@pixel-brewery/presenter-angular';
import { assistanceLoc } from '../../loc/assistance.de';
import { ConnectionsSession } from '../../state/ConnectionsSession';
// #endregion

/** Verifies an API key for the session and checks the selected API connection. */
@Injectable()
export class ConnectionApiKeyPresenter extends ViewPresenter {
  // #region Fields
  private readonly _session = inject(ConnectionsSession);
  private readonly _connect = asyncCommand<void>(
    () => this._session.connect(),
    this._session.canConnect,
  );
  private readonly _check = asyncCommand<void>(() => this._session.check(), this._session.canCheck);
  // #endregion

  // #region Properties
  public readonly loc = assistanceLoc;
  public readonly busy = this._session.busy;

  public get keyForm() {
    return this._session.keyForm;
  }
  public get connectCommand() {
    return this._connect;
  }
  public get checkCommand() {
    return this._check;
  }
  // #endregion
}
