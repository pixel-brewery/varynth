// #region Imports
import { inject, Injectable } from '@angular/core';
import { asyncCommand, ViewPresenter } from '@pixel-brewery/presenter-angular';
import { assistanceLoc } from '../../loc/assistance.de';
import { ConnectionsSession } from '../../state/ConnectionsSession';
// #endregion

/** Describes the selected connection and disconnects it on explicit request. */
@Injectable()
export class ConnectionDetailPresenter extends ViewPresenter {
  // #region Fields
  private readonly _session = inject(ConnectionsSession);
  private readonly _disconnect = asyncCommand<void>(
    () => this._session.disconnect(),
    this._session.canDisconnect,
  );
  // #endregion

  // #region Properties
  public readonly loc = assistanceLoc;
  public readonly selected = this._session.selected;
  public readonly selectedCard = this._session.selectedCard;

  public get disconnectCommand() {
    return this._disconnect;
  }
  // #endregion
}
