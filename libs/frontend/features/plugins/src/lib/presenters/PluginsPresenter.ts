// #region Imports
import { inject, Injectable } from '@angular/core';
import { command, ViewPresenter } from '@pixel-brewery/presenter-angular';
import { pluginsLoc } from '../loc/plugins.de';
import { PluginCatalog } from '../state/PluginCatalog';
import { PluginPackageInspection } from '../state/PluginPackageInspection';
// #endregion

/** Starts the page-scoped plugin state and owns the page heading and its failure message. */
@Injectable()
export class PluginsPresenter extends ViewPresenter {
  // #region Fields
  private readonly _catalog = inject(PluginCatalog);
  private readonly _package = inject(PluginPackageInspection);
  private readonly _togglePackage = command<void>(() => this._package.toggle());
  // #endregion

  // #region Properties
  public readonly loc = pluginsLoc;
  public readonly showPackage = this._package.open;
  public readonly error = this._catalog.error;

  public get togglePackageCommand() {
    return this._togglePackage;
  }
  // #endregion

  // #region Methods
  public override initialize(): void {
    if (this.initialized() || this.disposed()) return;
    super.initialize();
    this._catalog.start();
  }

  public override dispose(): void {
    if (this.disposed()) return;
    super.dispose();
    this._catalog.stop();
  }
  // #endregion
}
