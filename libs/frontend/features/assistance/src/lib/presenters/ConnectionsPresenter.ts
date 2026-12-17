// #region Imports
import { computed, inject, Injectable } from '@angular/core';
import { Router } from '@angular/router';
import { asyncCommand, ViewPresenter } from '@pixel-brewery/presenter-angular';
import { assistanceLoc } from '../loc/assistance.de';
import { ConnectionsSession } from '../state/ConnectionsSession';
// #endregion

/** Loads the connection list and owns the page heading, feedback and lifecycle. */
@Injectable()
export class ConnectionsPresenter extends ViewPresenter {
  // #region Fields
  private readonly _session = inject(ConnectionsSession);
  private readonly _router = inject(Router);
  private readonly _reload = asyncCommand<void>(() => this._session.reload());
  private readonly _openAssistant = asyncCommand<void>(async () => {
    await this._router.navigate(['/assistant']);
  });
  // #endregion

  // #region Properties
  public readonly loc = assistanceLoc;
  public readonly error = this._session.error;
  public readonly notice = this._session.notice;
  public readonly noticeVariant = this._session.noticeVariant;
  public readonly hasConnections = computed(() => this._session.cards().length > 0);

  public get reload() {
    return this._reload;
  }
  public get openAssistant() {
    return this._openAssistant;
  }
  // #endregion

  // #region Methods
  public override initialize(): void {
    if (this.initialized() || this.disposed()) return;
    super.initialize();
    this._reload.execute();
  }

  public override dispose(): void {
    if (this.disposed()) return;
    super.dispose();
    this._session.stop();
  }
  // #endregion
}
