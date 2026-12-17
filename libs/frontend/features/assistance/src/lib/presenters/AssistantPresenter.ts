// #region Imports
import { inject, Injectable } from '@angular/core';
import { Router } from '@angular/router';
import { asyncCommand, ViewPresenter } from '@pixel-brewery/presenter-angular';
import { assistanceLoc } from '../loc/assistance.de';
import { AssistantSession } from '../state/AssistantSession';
// #endregion

/** Starts the page-scoped assistant session and owns the page heading and feedback. */
@Injectable()
export class AssistantPresenter extends ViewPresenter {
  // #region Fields
  private readonly _session = inject(AssistantSession);
  private readonly _router = inject(Router);
  private readonly _openConnections = asyncCommand<void>(async () => {
    await this._router.navigate(['/connections']);
  });
  // #endregion

  // #region Properties
  public readonly loc = assistanceLoc;
  public readonly error = this._session.error;
  public readonly notice = this._session.notice;

  public get openConnectionsCommand() {
    return this._openConnections;
  }
  // #endregion

  // #region Methods
  public override initialize(): void {
    if (this.initialized() || this.disposed()) return;
    super.initialize();
    this._session.start();
  }

  public override dispose(): void {
    if (this.disposed()) return;
    super.dispose();
    this._session.stop();
  }
  // #endregion
}
