// #region Imports
import { computed, effect, inject, Injectable, signal } from '@angular/core';
import { form, required } from '@angular/forms/signals';
import { Router } from '@angular/router';
import { FILE_DOWNLOADER } from '@pixel-brewery/ngpel-core/browser';
import {
  ProjectWorkspaceStore,
  ProjectsApiClient,
  documentDifference,
  type IDesignDocument,
  type IProjectProposal,
  type IDocumentDifference,
} from '@varynth/frontend-projects';
import { PluginsApiClient } from '../../api/services/PluginsApiClient';
import type { IPluginResultResponse } from '../../api/models/IPluginResultResponse';
import { PluginFiles } from '../browser/PluginFiles';
import { PluginExecutionPort } from '../browser/PluginExecutionPort';
import { parsePluginResult } from '../browser/parsePluginResult';
import { abortableRequest } from '../browser/abortableRequest';
import { pluginsLoc } from '../loc/plugins.de';
import { PluginCatalog } from './PluginCatalog';
// #endregion

/** Owns the plugin/project selection, one cancellable execution and its transient result. */
@Injectable()
export class PluginRun {
  // #region Fields
  private readonly _api = inject(PluginsApiClient);
  private readonly _projectsApi = inject(ProjectsApiClient);
  private readonly _workspace = inject(ProjectWorkspaceStore);
  private readonly _files = inject(PluginFiles);
  private readonly _downloads = inject(FILE_DOWNLOADER);
  private readonly _runner = inject(PluginExecutionPort);
  private readonly _router = inject(Router);
  private readonly _catalog = inject(PluginCatalog);
  private readonly _running = signal(false);
  private readonly _proposal = signal<IProjectProposal | null>(null);
  private readonly _difference = signal<IDocumentDifference[]>([]);
  private readonly _input = signal<{ name: string; text: string } | null>(null);
  private readonly _result = signal<IPluginResultResponse | null>(null);
  private readonly _selection = signal({ pluginId: '', projectId: '' });
  private readonly _selectionForm = form(this._selection, (path) => {
    required(path.pluginId);
    required(path.projectId);
  });
  private _active: AbortController | undefined;
  private _proposalBaseline: {
    projectId: string;
    revision: number;
    document: string;
    fromWorkingCopy: boolean;
  } | null = null;
  private _proposalInput: { name: string; text: string } | null = null;
  // #endregion

  // #region Ctor
  public constructor() {
    this._catalog.observe({
      invalidated: (pluginId) => {
        if (pluginId === this._selection().pluginId) {
          this._active?.abort();
          this._proposal.set(null);
        }
      },
      loaded: (items) => {
        if (
          !items.some(
            (plugin) =>
              plugin.id === this._selection().pluginId && plugin.enabled && !plugin.removedAt,
          )
        )
          this._active?.abort();
      },
      stopped: () => this._active?.abort(),
    });
    effect(() => {
      this._selection();
      this._proposal.set(null);
      this._difference.set([]);
      this._result.set(null);
    });
  }
  // #endregion

  // #region Properties
  public readonly supported = this._runner.supported;
  public readonly running = this._running.asReadonly();
  public readonly input = this._input.asReadonly();
  public readonly result = this._result.asReadonly();
  public readonly proposal = this._proposal.asReadonly();
  public readonly differences = this._difference.asReadonly();
  public readonly selectedKind = computed(
    () =>
      this._catalog.plugins().find((plugin) => plugin.id === this._selection().pluginId)?.manifest
        .kind ?? null,
  );
  public readonly canRun = computed(() => {
    const selection = this._selection();
    return (
      !this._running() &&
      this._runner.supported &&
      !this._catalog.loading() &&
      !this._catalog.packageListFailed() &&
      !this._catalog.projectListFailed() &&
      this._selectionForm().valid() &&
      this._catalog.enabledPlugins().some((plugin) => plugin.id === selection.pluginId) &&
      this._catalog.projects().some((project) => project.id === selection.projectId) &&
      (this.selectedKind() !== 'importer' || this._input() !== null)
    );
  });
  public readonly canDownloadResult = computed(() => !!this._result()?.file);

  public get selectionForm() {
    return this._selectionForm;
  }
  // #endregion

  // #region Methods
  public choosePlugin(id: string): void {
    this._selection.update((selection) => ({ ...selection, pluginId: id }));
  }

  /** Runs the selected plugin once; a second request while one is running is ignored. */
  public async run(): Promise<void> {
    if (!this.canRun()) return;
    this._running.set(true);
    try {
      await this.executePlugin().catch((error) => this.executionError(error));
    } finally {
      this._running.set(false);
    }
  }

  public cancel(): void {
    this._active?.abort('user-cancelled');
  }

  public review(): Promise<void> {
    return this.reviewProposal().catch(() => this._catalog.report('changed'));
  }

  public async chooseInput(files: readonly File[]): Promise<void> {
    this._active?.abort();
    this._input.set(null);
    this._result.set(null);
    this._proposal.set(null);
    this._difference.set([]);
    try {
      this._input.set(await this._files.readJson(files));
    } catch {
      this._catalog.report('invalidPackage');
    }
  }

  public downloadResult(): void {
    const file = this._result()?.file;
    if (file)
      this._downloads.downloadBlobAs(new Blob([file.content], { type: file.mediaType }), file.name);
  }

  private async executePlugin(): Promise<void> {
    this._catalog.report(null);
    this._proposal.set(null);
    this._difference.set([]);
    this._result.set(null);
    const selected = { ...this._selection() };
    const abort = new AbortController();
    this._active = abort;
    try {
      const source = await abortableRequest(
        this._api.getLocalPluginSource({ id: selected.pluginId }),
        abort.signal,
      );
      if (abort.signal.aborted) throw new Error('PLUGIN_CANCELLED');
      if (!source.success) throw new Error('PLUGIN_CONTEXT_CHANGED');
      const working = this._workspace.current();
      let document: IDesignDocument;
      let baseRevision: number;
      let workingIdentity: string | null = null;
      if (working?.projectId === selected.projectId) {
        if (working.stale || working.invalidDrafts || working.pendingImport)
          throw new Error('PLUGIN_CONTEXT_INVALID');
        workingIdentity = JSON.stringify(working.document);
        if (new TextEncoder().encode(workingIdentity).byteLength > 8 * 1024 * 1024)
          throw new Error('PLUGIN_INPUT_LIMIT');
        document = structuredClone(working.document);
        baseRevision = working.baseRevision;
      } else {
        const project = await abortableRequest(
          this._projectsApi.getProject({ id: selected.projectId }),
          abort.signal,
        );
        if (abort.signal.aborted) throw new Error('PLUGIN_CANCELLED');
        if (!project.success || project.data.archivedAt) throw new Error('PLUGIN_CONTEXT_INVALID');
        document = project.data.document;
        baseRevision = project.data.currentRevision;
      }
      const kind = source.data.package.manifest.kind;
      const input = kind === 'importer' ? this._input() : null;
      if (kind === 'importer' && !input) throw new Error('PLUGIN_INPUT_INVALID');
      const payload: unknown = input ? JSON.parse(input.text.replace(/^\uFEFF/, '')) : document;
      const raw = await this._runner.run(
        { source: source.data.package.source, input: payload },
        abort.signal,
      );
      const result: unknown =
        kind === 'transform' || kind === 'importer'
          ? parsePluginResult(raw, pluginsLoc.proposalMessage)
          : raw;
      const response = await abortableRequest(
        this._api.previewLocalPluginResult({
          id: selected.pluginId,
          body: {
            projectId: selected.projectId,
            expectedRevision: baseRevision,
            fingerprint: source.data.fingerprint,
            result,
            ...(input ? { input } : {}),
          },
        }),
        abort.signal,
      );
      if (abort.signal.aborted) throw new Error('PLUGIN_CANCELLED');
      if (!response.success)
        throw new Error(
          response.status === 409 ? 'PLUGIN_CONTEXT_CHANGED' : 'PLUGIN_OUTPUT_INVALID',
        );
      const latest = this._workspace.current();
      if (
        selected.projectId !== this._selection().projectId ||
        selected.pluginId !== this._selection().pluginId ||
        (input && (this._input()?.name !== input.name || this._input()?.text !== input.text)) ||
        (workingIdentity !== null &&
          (!latest ||
            latest.projectId !== selected.projectId ||
            latest.baseRevision !== baseRevision ||
            JSON.stringify(latest.document) !== workingIdentity))
      )
        throw new Error('PLUGIN_CONTEXT_CHANGED');
      this._result.set(response.data);
      if (response.data.proposal) {
        this._proposalBaseline = {
          projectId: selected.projectId,
          revision: baseRevision,
          document: JSON.stringify(document),
          fromWorkingCopy: workingIdentity !== null,
        };
        this._proposalInput = input;
        this._proposal.set(response.data.proposal);
        this._difference.set(documentDifference(document, response.data.proposal.document));
      }
    } catch (error) {
      if (abort.signal.reason !== 'user-cancelled') throw error;
      this._catalog.report('cancelled');
    } finally {
      if (this._active === abort) this._active = undefined;
    }
  }

  private async reviewProposal(): Promise<void> {
    const proposal = this._proposal();
    if (!proposal) return;
    const baseline = this._proposalBaseline;
    const latest = this._workspace.current();
    if (
      !baseline ||
      (baseline.fromWorkingCopy && latest?.projectId !== baseline.projectId) ||
      (this._proposalInput &&
        (this._input()?.name !== this._proposalInput.name ||
          this._input()?.text !== this._proposalInput.text)) ||
      (latest?.projectId === baseline.projectId &&
        (latest.baseRevision !== baseline.revision ||
          JSON.stringify(latest.document) !== baseline.document))
    )
      throw new Error('PLUGIN_CONTEXT_CHANGED');
    this._workspace.stageProposal(proposal);
    await this._router.navigate(['/projects', proposal.projectId, 'versions']);
  }

  private executionError(error: unknown): void {
    const code = error instanceof Error ? error.message : '';
    this._catalog.report(
      code === 'PLUGIN_TIMEOUT'
        ? 'timeout'
        : code === 'PLUGIN_CANCELLED' || code === 'PLUGIN_CONTEXT_CHANGED'
          ? 'changed'
          : code === 'PLUGIN_CONTEXT_INVALID'
            ? 'contextInvalid'
            : code === 'PLUGIN_WORKER_START_FAILED'
              ? 'workerFailed'
              : code === 'PLUGIN_BOOTSTRAP_FAILED'
                ? 'bootstrapFailed'
                : code === 'PLUGIN_SEAL_FAILED'
                  ? 'sealFailed'
                  : code === 'PLUGIN_MODULE_IMPORT_FAILED'
                    ? 'moduleFailed'
                    : code === 'PLUGIN_CALLBACK_FAILED'
                      ? 'callbackFailed'
                      : code === 'PLUGIN_SERIALIZATION_FAILED'
                        ? 'serializationFailed'
                        : code === 'PLUGIN_OUTPUT_INVALID' ||
                            code === 'PLUGIN_OUTPUT_LIMIT' ||
                            code === 'PLUGIN_INPUT_LIMIT'
                          ? 'invalidResult'
                          : 'failed',
    );
  }
  // #endregion
}
