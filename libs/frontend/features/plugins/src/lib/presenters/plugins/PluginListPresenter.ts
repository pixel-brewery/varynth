// #region Imports
import { computed, inject, Injectable, signal } from '@angular/core';
import { asyncCommand, command, ViewPresenter } from '@pixel-brewery/presenter-angular';
import { pluginPermissions } from '../../formatting/pluginPermissions';
import { pluginsLoc } from '../../loc/plugins.de';
import { PluginCatalog } from '../../state/PluginCatalog';
import { PluginPackageInspection } from '../../state/PluginPackageInspection';
import { PluginRun } from '../../state/PluginRun';
// #endregion

/** Lists installed plugins with their details, lifecycle actions and run selection. */
@Injectable()
export class PluginListPresenter extends ViewPresenter {
  // #region Fields
  private readonly _catalog = inject(PluginCatalog);
  private readonly _package = inject(PluginPackageInspection);
  private readonly _run = inject(PluginRun);
  private readonly _detailsId = signal<string | null>(null);
  private readonly _reload = command<void>(() => this._catalog.reload());
  private readonly _togglePackage = command<void>(() => this._package.toggle());
  private readonly _details = command<string | null>((id) => this._detailsId.set(id));
  private readonly _chooseForRun = command<string>(
    (id) => this._run.choosePlugin(id),
    computed(() => !this._run.running()),
  );
  private readonly _state = asyncCommand<{
    id: string;
    action: 'enable' | 'disable' | 'remove' | 'restore';
  }>((request) => this._catalog.changeState(request));
  // #endregion

  // #region Properties
  public readonly loc = pluginsLoc;
  public readonly plugins = this._catalog.plugins;
  public readonly loading = this._catalog.loading;
  public readonly packageListFailed = this._catalog.packageListFailed;
  public readonly showPackage = this._package.open;
  public readonly selectedDetails = computed(
    () => this._catalog.plugins().find((plugin) => plugin.id === this._detailsId()) ?? null,
  );
  public readonly detailPermissions = computed(() =>
    pluginPermissions(this.selectedDetails()?.manifest.permissions),
  );
  public readonly pluginCards = computed(() =>
    this._catalog.plugins().map((plugin) => ({
      plugin,
      selected: plugin.id === this._detailsId(),
      role:
        plugin.manifest.kind === 'importer'
          ? pluginsLoc.importerRole
          : plugin.manifest.kind === 'exporter'
            ? pluginsLoc.exporterRole
            : plugin.manifest.kind === 'check'
              ? pluginsLoc.checkRole
              : pluginsLoc.transformRole,
      icon:
        plugin.manifest.kind === 'importer'
          ? 'import'
          : plugin.manifest.kind === 'exporter'
            ? 'download'
            : plugin.manifest.kind === 'check'
              ? 'checkmark'
              : 'code',
    })),
  );

  public get reloadCommand() {
    return this._reload;
  }
  public get togglePackageCommand() {
    return this._togglePackage;
  }
  public get detailsCommand() {
    return this._details;
  }
  public get chooseForRunCommand() {
    return this._chooseForRun;
  }
  public get stateCommand() {
    return this._state;
  }
  // #endregion
}
