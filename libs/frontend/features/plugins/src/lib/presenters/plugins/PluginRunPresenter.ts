// #region Imports
import { computed, inject, Injectable } from '@angular/core';
import { asyncCommand, command, ViewPresenter } from '@pixel-brewery/presenter-angular';
import { pluginsLoc } from '../../loc/plugins.de';
import { PluginCatalog } from '../../state/PluginCatalog';
import { PluginPackageInspection } from '../../state/PluginPackageInspection';
import { PluginRun } from '../../state/PluginRun';
// #endregion

/** Selects a plugin and project, runs it locally and offers its proposal, file or diagnostics. */
@Injectable()
export class PluginRunPresenter extends ViewPresenter {
  // #region Fields
  private readonly _catalog = inject(PluginCatalog);
  private readonly _package = inject(PluginPackageInspection);
  private readonly _run = inject(PluginRun);
  private readonly _reload = command<void>(() => this._catalog.reload());
  private readonly _execute = asyncCommand<void>(() => this._run.run(), this._run.canRun);
  private readonly _cancel = command<void>(() => this._run.cancel());
  private readonly _review = asyncCommand<void>(
    () => this._run.review(),
    computed(() => !!this._run.proposal()),
  );
  private readonly _chooseInput = asyncCommand<readonly File[]>((files) =>
    this._run.chooseInput(files),
  );
  private readonly _downloadResult = command<void>(
    () => this._run.downloadResult(),
    this._run.canDownloadResult,
  );
  // #endregion

  // #region Properties
  public readonly loc = pluginsLoc;
  public readonly visible = computed(
    () => !this._catalog.packageListFailed() && this._catalog.enabledPlugins().length > 0,
  );
  public readonly showActivateHint = computed(
    () => !this._catalog.packageListFailed() && this._catalog.plugins().length > 0,
  );
  public readonly enabledPlugins = this._catalog.enabledPlugins;
  public readonly projects = this._catalog.projects;
  public readonly loading = this._catalog.loading;
  public readonly projectListFailed = this._catalog.projectListFailed;
  public readonly notice = this._catalog.notice;
  public readonly supported = this._run.supported;
  public readonly selectedKind = this._run.selectedKind;
  public readonly input = this._run.input;
  public readonly result = this._run.result;
  public readonly proposal = this._run.proposal;
  public readonly differences = this._run.differences;
  /** The run button steps back to an outline while a package inspection result is open. */
  public readonly runAppearance = computed(() =>
    this._package.open() && this._package.preview() ? 'outline' : 'solid',
  );
  public readonly runLabel = computed(() =>
    this.selectedKind() === 'importer'
      ? pluginsLoc.importerRun
      : this.selectedKind() === 'exporter'
        ? pluginsLoc.exporterRun
        : this.selectedKind() === 'check'
          ? pluginsLoc.checkRun
          : pluginsLoc.run,
  );
  public readonly runHint = computed(() =>
    this.selectedKind() === 'importer' ? pluginsLoc.importerInputHint : pluginsLoc.runHint,
  );

  public get selectionForm() {
    return this._run.selectionForm;
  }
  public get reloadCommand() {
    return this._reload;
  }
  public get runCommand() {
    return this._execute;
  }
  public get cancelCommand() {
    return this._cancel;
  }
  public get reviewCommand() {
    return this._review;
  }
  public get chooseInputCommand() {
    return this._chooseInput;
  }
  public get downloadResultCommand() {
    return this._downloadResult;
  }
  // #endregion
}
