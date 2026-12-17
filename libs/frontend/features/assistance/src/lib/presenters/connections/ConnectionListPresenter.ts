// #region Imports
import { inject, Injectable } from '@angular/core';
import { asyncCommand, ViewPresenter } from '@pixel-brewery/presenter-angular';
import type { IAssistanceConnectionResponse } from '../../../api/models/IAssistanceConnectionResponse';
import { assistanceLoc } from '../../loc/assistance.de';
import { ConnectionsSession } from '../../state/ConnectionsSession';
// #endregion

/** Lists the fixed connections with their state and selects one without contacting a provider. */
@Injectable()
export class ConnectionListPresenter extends ViewPresenter {
  // #region Fields
  private readonly _session = inject(ConnectionsSession);
  private readonly _select = asyncCommand<IAssistanceConnectionResponse['id']>((id) =>
    this._session.select(id),
  );
  // #endregion

  // #region Properties
  public readonly loc = assistanceLoc;
  public readonly cards = this._session.cards;
  public readonly busy = this._session.busy;

  public get selectCommand() {
    return this._select;
  }
  // #endregion
}
