// #region Imports
import { HttpClient } from '@angular/common/http';
import { computed, effect, inject, Injectable, signal, untracked } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import type { IDialogRef } from '@pixel-brewery/mosaik-elements-angular/cdk/overlays';
import { ProjectsApiClient } from '../../api/services/ProjectsApiClient';
import type { IImportPreviewRequest } from '../../api/models/IImportPreviewRequest';
import type { IImportPreviewResponse } from '../../api/models/IImportPreviewResponse';
import { ProjectFiles } from '../browser/ProjectFiles';
import { documentDifference } from '../formatting/documentDifference';
import { ImportHelpDialog } from '../services/ImportHelpDialog';
import { ProjectDraftStore } from './ProjectDraftStore';
import { ProjectWorkspaceSession } from './ProjectWorkspaceSession';
// #endregion

/** Owns the selected import source, its server preview and the revision-bound apply step. */
@Injectable()
export class ProjectImportFlow {
  // #region Fields
  private readonly _api = inject(ProjectsApiClient);
  private readonly _http = inject(HttpClient);
  private readonly _session = inject(ProjectWorkspaceSession);
  private readonly _drafts = inject(ProjectDraftStore);
  private readonly _filesReader = inject(ProjectFiles);
  private readonly _helpDialog = inject(ImportHelpDialog);
  private readonly _files = signal<IImportPreviewRequest['files']>([]);
  private readonly _preview = signal<IImportPreviewResponse | null>(null);
  private readonly _previewBase = signal(0);
  private readonly _inputsVisible = signal(true);
  private readonly _formatModel = signal<{ format: IImportPreviewRequest['format'] }>({
    format: 'dtcg',
  });
  private _lastFormat: IImportPreviewRequest['format'] = 'dtcg';
  private _sequence = 0;
  private _help: IDialogRef | null = null;
  // #endregion

  // #region Ctor
  public constructor() {
    this._session.register({
      accept: () => this.hydrate(),
      remember: () => this.remember(),
      leave: (reason) => {
        this.closeHelp();
        if (reason === 'deleted' || reason === 'disposed') this._sequence++;
        if (reason === 'deleted') {
          this._files.set([]);
          this._preview.set(null);
        }
      },
    });
    effect(() => {
      const format = this._formatModel().format;
      if (format !== this._lastFormat) {
        this._lastFormat = format;
        this._sequence++;
        this._preview.set(null);
        untracked(() => this.remember());
      }
    });
  }
  // #endregion

  // #region Properties
  public readonly files = this._files.asReadonly();
  public readonly preview = this._preview.asReadonly();
  public readonly format = computed(() => this._formatModel().format);
  public readonly pending = computed(() => this._files().length > 0);
  public readonly stage = computed(() => (this._preview() ? 3 : this._files().length ? 2 : 1));
  public readonly showInputs = computed(() => this._inputsVisible() || !this._preview());
  public readonly hasErrors = computed(
    () =>
      this._preview()?.diagnostics.some((diagnostic) => diagnostic.severity === 'error') ?? false,
  );
  public readonly differences = computed(() => {
    const project = this._session.project();
    const preview = this._preview();
    return project && preview
      ? documentDifference(project.document, preview.document)
      : Object.assign([], { changeCount: 0, truncated: false });
  });
  public readonly stale = computed(
    () => !!this._preview() && this._previewBase() !== this._session.project()?.currentRevision,
  );
  public readonly canPreview = computed(() => this._session.canWrite() && this._files().length > 0);
  public readonly canApply = computed(
    () =>
      this._session.canWrite() &&
      !!this._preview() &&
      !this.hasErrors() &&
      this._previewBase() === this._session.project()?.currentRevision,
  );
  // #endregion

  // #region Methods
  public selectFormat(format: IImportPreviewRequest['format']): void {
    this._formatModel.set({ format });
  }

  public openHelp(): void {
    this.closeHelp();
    this._help = this._helpDialog.open(this._formatModel().format);
  }

  public changeSelection(): void {
    this._inputsVisible.set(true);
  }

  public reset(): void {
    this._files.set([]);
    this._preview.set(null);
  }

  public chooseFiles(files: readonly File[]): Promise<void> {
    return this.readFiles(files).catch(() => this._session.report('invalid'));
  }

  public chooseExample(): Promise<void> {
    return this.readExample().catch(() => this._session.report('errorGeneric'));
  }

  public requestPreview(): Promise<void> {
    return this.loadPreview().catch(() => this._session.report('invalid'));
  }

  public apply(): Promise<void> {
    return this.applyImport().catch(() => this._session.report('invalid'));
  }

  private async readFiles(files: readonly File[]): Promise<void> {
    const input = await this._filesReader.read(files);
    this._sequence++;
    this._files.set(input);
    this._preview.set(null);
    this._session.announce(null);
    this.remember();
  }

  private async readExample(): Promise<void> {
    const blob = await firstValueFrom(
      this._http.get('/examples/orbit.varynth.zip', { responseType: 'blob' }),
    );
    this._lastFormat = 'varynth';
    this._formatModel.set({ format: 'varynth' });
    this._files.set([await this._filesReader.encode(blob, 'orbit.varynth.zip', 'application/zip')]);
    this._preview.set(null);
    this.remember();
    await this.loadPreview();
  }

  private async loadPreview(): Promise<void> {
    const project = this._session.project();
    if (!project) return;
    const sequence = ++this._sequence;
    const response = await this._session.read(
      this._api.previewProjectImport({
        body: { format: this._formatModel().format, files: this._files() },
      }),
    );
    if (response && sequence === this._sequence) {
      this._preview.set(response);
      this._previewBase.set(project.currentRevision);
      this._inputsVisible.set(false);
      this.remember();
    }
  }

  private async applyImport(): Promise<void> {
    const project = this._session.project();
    if (!project || !this._preview()) return;
    this._session.rememberAll();
    const response = await this._session.mutate(
      this._api.importProject({
        id: project.id,
        body: {
          expectedRevision: this._previewBase(),
          format: this._formatModel().format,
          files: this._files(),
        },
      }),
    );
    if (response) {
      this._files.set([]);
      this._preview.set(null);
      this._drafts.setImport(project.id, null);
      await this._session.acceptProject(response);
      this._session.announce('importSuccess');
    }
  }

  private hydrate(): void {
    const draft = this._drafts.getImport(this._session.id());
    this._lastFormat = draft?.format ?? 'dtcg';
    this._formatModel.set({ format: this._lastFormat });
    this._files.set(draft?.files ?? []);
    this._preview.set(draft?.preview ?? null);
    this._previewBase.set(draft?.baseRevision ?? 0);
    this._inputsVisible.set(!draft?.preview);
  }

  private remember(): void {
    if (!this._session.id()) return;
    this._drafts.setImport(
      this._session.id(),
      this._files().length
        ? {
            files: this._files(),
            format: this._formatModel().format,
            baseRevision: this._previewBase(),
            preview: this._preview(),
          }
        : null,
    );
  }

  private closeHelp(): void {
    this._help?.close();
    this._help = null;
  }
  // #endregion
}
