// #region Imports
import { inject, Injectable } from '@angular/core';
import { ViewPresenter } from '@pixel-brewery/presenter-angular';
import { pluginsLoc } from '../../loc/plugins.de';
import { PluginRun } from '../../state/PluginRun';
// #endregion

/** Shows the bounded before/after values of a plugin proposal. */
@Injectable()
export class PluginProposalDiffPresenter extends ViewPresenter {
  // #region Fields
  private readonly _run = inject(PluginRun);
  // #endregion

  // #region Properties
  public readonly loc = pluginsLoc;
  public readonly differences = this._run.differences;
  // #endregion
}
