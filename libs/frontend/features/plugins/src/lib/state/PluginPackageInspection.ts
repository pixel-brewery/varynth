// #region Imports
import { computed, inject, Injectable, signal } from '@angular/core';
import { form, required } from '@angular/forms/signals';
import { firstValueFrom } from 'rxjs';
import { FILE_DOWNLOADER } from '@pixel-brewery/ngpel-core/browser';
import { PluginsApiClient } from '../../api/services/PluginsApiClient';
import type { IPluginPreviewResponse } from '../../api/models/IPluginPreviewResponse';
import { PluginFiles } from '../browser/PluginFiles';
import { pluginsLoc } from '../loc/plugins.de';
import { pluginPermissions } from '../formatting/pluginPermissions';
import { PluginCatalog } from './PluginCatalog';
import sample from '../../../examples/document-note.varynth-plugin.json';
import importerSample from '../../../examples/snapshot-importer.varynth-plugin.json';
import exporterSample from '../../../examples/snapshot-exporter.varynth-plugin.json';
import checkSample from '../../../examples/documentation-check.varynth-plugin.json';
// #endregion

/** Owns package inspection, explicit permission consent and installation of a local plugin. */
@Injectable()
export class PluginPackageInspection {
  // #region Fields
  private readonly _api = inject(PluginsApiClient);
  private readonly _files = inject(PluginFiles);
  private readonly _downloads = inject(FILE_DOWNLOADER);
  private readonly _catalog = inject(PluginCatalog);
  private readonly _open = signal(false);
  private readonly _package = signal<unknown>(null);
  private readonly _preview = signal<IPluginPreviewResponse | null>(null);
  private readonly _checking = signal(false);
  private readonly _consentModel = signal({ confirmed: false });
  private readonly _consentForm = form(this._consentModel, (path) => required(path.confirmed));
  // #endregion

  // #region Properties
  public readonly open = this._open.asReadonly();
  public readonly preview = this._preview.asReadonly();
  public readonly checking = this._checking.asReadonly();
  public readonly permissions = computed(() =>
    pluginPermissions(this._preview()?.manifest.permissions),
  );
  public readonly canInstall = computed(
    () =>
      !!this._preview() &&
      this._consentModel().confirmed === true &&
      this._consentForm().valid() &&
      !this._checking(),
  );
  public readonly examples = [
    { kind: 'transform', label: pluginsLoc.sampleTransform, packet: sample },
    { kind: 'importer', label: pluginsLoc.sampleImporter, packet: importerSample },
    { kind: 'exporter', label: pluginsLoc.sampleExporter, packet: exporterSample },
    { kind: 'check', label: pluginsLoc.sampleCheck, packet: checkSample },
  ];

  public get consentForm() {
    return this._consentForm;
  }
  // #endregion

  // #region Methods
  public toggle(): void {
    this._open.update((open) => !open);
  }

  public choose(files: readonly File[]): Promise<void> {
    return this.inspect(files).catch(() => this._catalog.report('invalidPackage'));
  }

  public install(): Promise<void> {
    return this.installPackage().catch(() => this._catalog.report('generic'));
  }

  public downloadSample(kind: string): void {
    const example = this.examples.find((entry) => entry.kind === kind);
    if (example)
      this._downloads.downloadBlobAs(
        new Blob([JSON.stringify(example.packet, null, 2)], { type: 'application/json' }),
        `${kind}.varynth-plugin.json`,
      );
  }

  private async inspect(files: readonly File[]): Promise<void> {
    this._preview.set(null);
    this._package.set(null);
    this._consentModel.set({ confirmed: false });
    this._catalog.report(null);
    this._checking.set(true);
    try {
      const value = await this._files.read(files);
      const response = await firstValueFrom(
        this._api.previewLocalPlugin({ body: { package: value } }),
      );
      if (!response.success) throw new Error('PLUGIN_PACKAGE_INVALID');
      this._package.set(value);
      this._preview.set(response.data);
    } finally {
      this._checking.set(false);
    }
  }

  private async installPackage(): Promise<void> {
    const preview = this._preview();
    if (!preview || this._consentModel().confirmed !== true || !this._consentForm().valid()) return;
    const response = await firstValueFrom(
      this._api.installLocalPlugin({
        body: {
          package: this._package(),
          confirmedFingerprint: preview.fingerprint,
          confirmedPermissions: preview.manifest.permissions,
        },
      }),
    );
    if (!response.success)
      return this._catalog.report(response.status === 409 ? 'changed' : 'generic');
    this._catalog.report(null);
    this._consentModel.set({ confirmed: false });
    await this._catalog.load();
  }
  // #endregion
}
