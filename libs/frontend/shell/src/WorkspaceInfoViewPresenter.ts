// #region Imports
import { inject, Injectable } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { ViewPresenter } from '@pixel-brewery/presenter-angular';
// #endregion

/** Chooses the informational workspace page from the route data. */
@Injectable()
export class WorkspaceInfoViewPresenter extends ViewPresenter {
  // #region Fields
  private readonly _route = inject(ActivatedRoute);
  // #endregion

  // #region Properties
  public readonly kind: 'account' | 'foundations' | 'settings' =
    this._route.snapshot.data['page'] === 'account'
      ? 'account'
      : this._route.snapshot.data['page'] === 'foundations'
        ? 'foundations'
        : 'settings';
  // #endregion
}
