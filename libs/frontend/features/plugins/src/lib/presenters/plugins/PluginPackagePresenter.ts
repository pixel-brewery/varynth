// #region Imports
import { inject, Injectable } from '@angular/core';
import { asyncCommand, command, ViewPresenter } from '@pixel-brewery/presenter-angular';
import { pluginsLoc } from '../../loc/plugins.de';
import { PluginPackageInspection } from '../../state/PluginPackageInspection';
// #endregion

/** Inspects a local package, asks for explicit permission consent and installs it. */
@Injectable()
export class PluginPackagePresenter extends ViewPresenter {
  // #region Fields
  private readonly _package = inject(PluginPackageInspection);
  private readonly _toggle = command<void>(() => this._package.toggle());
  private readonly _choose = asyncCommand<readonly File[]>((files) => this._package.choose(files));
  private readonly _install = asyncCommand<void>(
    () => this._package.install(),
    this._package.canInstall,
  );
  private readonly _downloadSample = command<string>((kind) => this._package.downloadSample(kind));
  // #endregion

  // #region Properties
  public readonly loc = pluginsLoc;
  public readonly open = this._package.open;
  public readonly preview = this._package.preview;
  public readonly checking = this._package.checking;
  public readonly permissions = this._package.permissions;
  public readonly examples = this._package.examples;

  public get consentForm() {
    return this._package.consentForm;
  }
  public get toggleCommand() {
    return this._toggle;
  }
  public get chooseCommand() {
    return this._choose;
  }
  public get installCommand() {
    return this._install;
  }
  public get downloadSampleCommand() {
    return this._downloadSample;
  }
  // #endregion
}
