// #region Imports
import { computed, effect, inject, Injectable, signal, untracked } from '@angular/core';
import { Router } from '@angular/router';
import { firstValueFrom, Subscription } from 'rxjs';
import { ServerEventsService, WorkspaceContext } from '@varynth/frontend-core';
import {
  documentDifference,
  isProjectInvalidation,
  ProjectsApiClient,
  ProjectWorkspaceStore,
  type IProjectSummaryResponse,
  type IProjectWorkingCopy,
} from '@varynth/frontend-projects';
import { AssistanceApiClient } from '../../api/services/AssistanceApiClient';
import { AssistanceConnectionsStore } from './AssistanceConnectionsStore';
import { AssistantDraftStore } from './AssistantDraftStore';
import { parseAssistantDocument } from '../formatting/parseAssistantDocument';
import { assistanceFailure } from '../formatting/assistanceFailure';
import { assistanceLoc } from '../loc/assistance.de';
// #endregion

/** Uses a visible unsaved context; the project owner receives proposals for review and owns all saves. */
@Injectable()
export class AssistantSession {
  // #region Fields
  private readonly _api = inject(AssistanceApiClient);
  private readonly _projectsApi = inject(ProjectsApiClient);
  private readonly _connections = inject(AssistanceConnectionsStore);
  private readonly _drafts = inject(AssistantDraftStore);
  private readonly _workspace = inject(ProjectWorkspaceStore);
  private readonly _navigation = inject(WorkspaceContext);
  private readonly _events = inject(ServerEventsService);
  private readonly _router = inject(Router);
  private _eventSubscriptions = new Subscription();
  private readonly _projects = signal<IProjectSummaryResponse[]>([]);
  private readonly _projectsLoaded = signal(false);
  private readonly _deletedProjects = signal<ReadonlySet<string>>(new Set());
  private readonly _error = signal<keyof typeof assistanceLoc | null>(null);
  private readonly _notice = signal<keyof typeof assistanceLoc | null>(null);
  private readonly _activeRequest = signal<string | null>(null);
  private readonly _ready = signal(false);
  private _lastEventEpoch = 0;
  private readonly _reloading = signal(false);
  private _stopped = false;
  // #endregion

  // #region Ctor
  public constructor() {
    effect(() => {
      const epoch = this._events.connectionEpoch();
      if (this._ready() && epoch !== this._lastEventEpoch) {
        this._lastEventEpoch = epoch;
        untracked(() => void this.reload());
      }
    });
  }
  // #endregion

  // #region Properties
  public readonly reloading = this._reloading.asReadonly();
  public readonly projects = this._projects.asReadonly();
  public readonly projectsLoaded = this._projectsLoaded.asReadonly();
  public readonly context = this._drafts.context;
  public readonly result = this._drafts.result;
  public readonly busy = computed(() => this._activeRequest() !== null);
  public readonly error = computed(() => {
    const key = this._error();
    return key ? assistanceLoc[key] : null;
  });
  public readonly notice = computed(() => {
    const key = this._notice();
    return key ? assistanceLoc[key] : null;
  });
  public readonly connectionOptions = computed(() =>
    this._connections.items().map((connection) => ({
      ...connection,
      label:
        connection.id === 'openai-api'
          ? assistanceLoc.openai
          : connection.id === 'anthropic-api'
            ? assistanceLoc.anthropic
            : connection.id === 'codex-native'
              ? assistanceLoc.codex
              : assistanceLoc.claude,
      stateLabel:
        connection.state === 'connected'
          ? assistanceLoc.connected
          : connection.state === 'not-checked'
            ? assistanceLoc.unchecked
            : connection.state === 'unavailable'
              ? assistanceLoc.unavailable
              : assistanceLoc.disconnected,
    })),
  );
  public readonly selectedConnection = computed(
    () =>
      this._connections
        .items()
        .find((connection) => connection.id === this._drafts.model().connectionId) ?? null,
  );
  public readonly connectionMissing = computed(
    () => this.selectedConnection()?.state !== 'connected',
  );
  public readonly availableWorkingCopy = computed(() => {
    const working = this._workspace.current();
    return working?.projectId === this._drafts.model().projectId &&
      !this._deletedProjects().has(working.projectId)
      ? working
      : null;
  });
  public readonly workingBlocked = computed(() => {
    const working = this.availableWorkingCopy();
    return !!working && (working.stale || working.invalidDrafts || working.pendingImport);
  });
  public readonly editedJson = computed(
    () => !!this.context() && this._drafts.model().documentText !== this.context()!.initialText,
  );
  public readonly contextProjectMismatch = computed(
    () => !!this.context() && this.context()!.projectId !== this._drafts.model().projectId,
  );
  public readonly parsedDocument = computed(() =>
    parseAssistantDocument(this._drafts.model().documentText),
  );
  public readonly contextSummary = computed(() => {
    const document = this.parsedDocument();
    return document
      ? {
          tokenSets: document.tokenSets.length,
          components: document.components.length,
          documents: document.documents.length,
        }
      : null;
  });
  public readonly contextOverLimit = computed(
    () => new TextEncoder().encode(this._drafts.model().documentText).byteLength > 512 * 1024,
  );
  public readonly invalidJson = computed(
    () => !!this.context() && !this.contextOverLimit() && !this.parsedDocument(),
  );
  public readonly contextChanged = computed(() => {
    const context = this.context();
    if (!context) return false;
    if (this._drafts.stale() || this._deletedProjects().has(context.projectId)) return true;
    const working = this.availableWorkingCopy();
    if (!working || working.projectId !== context.projectId) return false;
    return (
      (context.source === 'working-copy' &&
        (working.baseRevision !== context.baseRevision || this.workingBlocked())) ||
      (context.source === 'saved' &&
        (working.baseRevision > context.baseRevision ||
          (context.workingCopyFingerprint === null && working.hasDrafts))) ||
      (context.workingCopyFingerprint !== null &&
        context.workingCopyFingerprint !== this.fingerprint(working))
    );
  });
  public readonly readyToAsk = computed(() => {
    const model = this._drafts.model();
    const context = this.context();
    const connection = this.selectedConnection();
    return (
      !!context &&
      context.projectId === model.projectId &&
      !!this.parsedDocument() &&
      !this.contextChanged() &&
      !!model.prompt.trim() &&
      this._drafts.form().valid() &&
      connection?.state === 'connected' &&
      ((!model.model && connection.kind === 'native') ||
        /^[a-zA-Z0-9][a-zA-Z0-9._:-]{0,127}$/u.test(model.model))
    );
  });
  public readonly resultStale = computed(() => {
    const result = this.result();
    const context = this.context();
    return (
      !!result &&
      (!context ||
        this.contextChanged() ||
        result.projectId !== this._drafts.model().projectId ||
        result.baseRevision !== context.baseRevision ||
        result.contextText !== this._drafts.model().documentText)
    );
  });
  public readonly differences = computed(() => {
    const result = this.result();
    return result?.response.proposal
      ? documentDifference(result.sourceDocument, result.response.proposal)
      : [];
  });
  public readonly canUseWorking = computed(() => !!this.availableWorkingCopy() && !this.busy());
  public readonly canUseSaved = computed(
    () =>
      !!this._drafts.model().projectId &&
      !this._deletedProjects().has(this._drafts.model().projectId) &&
      !this.busy(),
  );
  public readonly canExplain = computed(
    () => this.readyToAsk() && !!this.selectedConnection()?.explain && !this.busy(),
  );
  public readonly canPropose = computed(
    () => this.readyToAsk() && !!this.selectedConnection()?.proposal && !this.busy(),
  );
  public readonly canReview = computed(
    () =>
      !!this.result()?.response.proposal &&
      !this.resultStale() &&
      !this.workingBlocked() &&
      !this.busy(),
  );

  public get form() {
    return this._drafts.form;
  }
  // #endregion

  // #region Methods
  public start(): void {
    this._stopped = false;
    this._eventSubscriptions = new Subscription();
    this._lastEventEpoch = this._events.connectionEpoch();
    this._ready.set(true);
    const working = this._workspace.current();
    if (
      !this.context() &&
      working &&
      !working.stale &&
      !working.invalidDrafts &&
      !working.pendingImport
    ) {
      this._drafts.selectProject(working.projectId);
      this.useWorking();
    }
    this._eventSubscriptions.add(
      this._events.events.subscribe((event) => {
        if (!isProjectInvalidation(event)) return;
        const context = this.context();
        if (event.reason === 'deleted') {
          this._deletedProjects.update((ids) => new Set(ids).add(event.projectId));
          this._projects.update((projects) =>
            projects.filter((project) => project.id !== event.projectId),
          );
          if (this.result()?.projectId === event.projectId) this._drafts.setResult(null);
          if (context?.projectId === event.projectId) {
            this._drafts.markStale();
            this._notice.set(null);
            this._error.set('contextChanged');
            const requestId = this._activeRequest();
            if (requestId)
              void firstValueFrom(this._api.cancelAssistanceRequest({ requestId })).catch(
                () => undefined,
              );
          }
        } else if (
          context &&
          event.projectId === context.projectId &&
          event.revision > context.baseRevision
        )
          this._drafts.markStale();
      }),
    );
    void this.reload();
  }
  public stop(): void {
    this._stopped = true;
    this._ready.set(false);
    this._eventSubscriptions.unsubscribe();
    const id = this._activeRequest();
    if (id)
      void firstValueFrom(this._api.cancelAssistanceRequest({ requestId: id })).catch(
        () => undefined,
      );
  }

  /** Reloads projects and connections unless a reload is already in flight. */
  public async reload(): Promise<void> {
    if (this._reloading()) return;
    this._reloading.set(true);
    try {
      await this.load().catch(() => this._error.set('offline'));
    } finally {
      this._reloading.set(false);
    }
  }

  public useWorkingCopy(): void {
    try {
      this.useWorking();
    } catch {
      this._error.set('workingBlocked');
    }
  }

  public useSavedContext(): Promise<void> {
    return this.useSaved().catch(() => this._error.set('offline'));
  }

  public ask(kind: 'explain' | 'proposal'): Promise<void> {
    return this.request(kind).catch(() => this._error.set('providerError'));
  }

  public cancelRequest(): Promise<void> {
    return this.cancel().catch(() => this._error.set('providerError'));
  }

  public reviewResult(): Promise<void> {
    return this.review().catch(() => this._error.set('contextChanged'));
  }

  private async load(): Promise<void> {
    this._error.set(null);
    this._projectsLoaded.set(false);
    const checkedContext = this.context();
    const [projects, failure, head] = await Promise.all([
      firstValueFrom(this._projectsApi.listProjects({ filter: 'active', limit: 100 })),
      this._connections.reload(),
      checkedContext
        ? firstValueFrom(this._projectsApi.getProject({ id: checkedContext.projectId }))
        : Promise.resolve(null),
    ]);
    const currentContext = this.context();
    if (
      checkedContext &&
      currentContext?.projectId === checkedContext.projectId &&
      currentContext.baseRevision === checkedContext.baseRevision &&
      (!head?.success ||
        head.data.archivedAt !== null ||
        head.data.currentRevision !== checkedContext.baseRevision)
    )
      this._drafts.markStale();
    if (failure) this._error.set(assistanceFailure(failure));
    if (!projects.success) {
      this._error.set(assistanceFailure(projects));
      return;
    }
    const items = projects.data.items.filter((project) => !this._deletedProjects().has(project.id));
    if (
      head?.success &&
      !this._deletedProjects().has(head.data.id) &&
      !items.some((project) => project.id === head.data.id)
    ) {
      const { id, name, namespace, currentRevision, archivedAt, createdAt, updatedAt } = head.data;
      this._projects.set([
        { id, name, namespace, currentRevision, archivedAt, createdAt, updatedAt },
        ...items,
      ]);
    } else this._projects.set(items);
    this._projectsLoaded.set(true);
    if (!this._drafts.model().projectId) {
      const selected = this._navigation.selected();
      this._drafts.selectProject(
        items.find((project) => project.id === selected?.id)?.id ?? items[0]?.id ?? '',
      );
    }
  }
  private useWorking(): void {
    const working = this.availableWorkingCopy();
    if (!working || working.stale || working.invalidDrafts || working.pendingImport) {
      this._error.set('workingBlocked');
      return;
    }
    this._drafts.setContext({
      projectId: working.projectId,
      name: working.name,
      baseRevision: working.baseRevision,
      source: 'working-copy',
      initialText: JSON.stringify(working.document, null, 2),
      workingCopyFingerprint: this.fingerprint(working),
    });
    this._error.set(null);
    this._notice.set('contextLoaded');
  }
  private async useSaved(): Promise<void> {
    const id = this._drafts.model().projectId;
    if (!id || this._deletedProjects().has(id)) return;
    const textBeforeLoad = this._drafts.model().documentText;
    const result = await firstValueFrom(this._projectsApi.getProject({ id }));
    if (this._deletedProjects().has(id)) return;
    if (!result.success) {
      this._error.set(assistanceFailure(result));
      return;
    }
    if (id !== this._drafts.model().projectId || this._stopped) return;
    if (textBeforeLoad !== this._drafts.model().documentText) {
      this._error.set('contextChanged');
      return;
    }
    const project = result.data;
    const working = this.availableWorkingCopy();
    this._drafts.setContext({
      projectId: id,
      name: project.name,
      baseRevision: project.currentRevision,
      source: 'saved',
      initialText: JSON.stringify(project.document, null, 2),
      workingCopyFingerprint: working ? this.fingerprint(working) : null,
    });
    this._navigation.select({ id, name: project.name, revision: project.currentRevision });
    this._error.set(null);
    this._notice.set('contextLoaded');
  }
  private async request(kind: 'explain' | 'proposal'): Promise<void> {
    const context = this.context();
    const document = this.parsedDocument();
    const model = this._drafts.model();
    if (!context || !document || !this.readyToAsk()) return;
    this._error.set(null);
    this._notice.set(null);
    this._drafts.setResult(null);
    const requestId = crypto.randomUUID();
    this._activeRequest.set(requestId);
    const contextText = model.documentText;
    try {
      const result = await firstValueFrom(
        this._api.requestAssistance({
          body: {
            requestId,
            connectionId: model.connectionId,
            kind,
            expectedRevision: context.baseRevision,
            prompt: model.prompt.trim(),
            document: structuredClone(document),
            ...(model.model.trim() ? { model: model.model.trim() } : {}),
          },
        }),
      );
      if (this._stopped || this._deletedProjects().has(context.projectId)) return;
      if (!result.success) {
        const key = assistanceFailure(result);
        if (key === 'cancelled') this._notice.set(key);
        else this._error.set(key);
        return;
      }
      this._drafts.setResult({
        projectId: context.projectId,
        baseRevision: context.baseRevision,
        contextText,
        sourceDocument: document,
        response: result.data,
      });
    } finally {
      this._activeRequest.set(null);
    }
  }
  private async cancel(): Promise<void> {
    const requestId = this._activeRequest();
    if (!requestId) return;
    const result = await firstValueFrom(this._api.cancelAssistanceRequest({ requestId }));
    if (!result.success) this._error.set(assistanceFailure(result));
    else if (result.data.cancelled) this._notice.set('cancelled');
  }
  private async review(): Promise<void> {
    const result = this.result();
    if (
      !result?.response.proposal ||
      this._deletedProjects().has(result.projectId) ||
      this.resultStale() ||
      this.workingBlocked()
    )
      return;
    this._workspace.stageProposal({
      projectId: result.projectId,
      baseRevision: result.baseRevision,
      document: result.response.proposal,
      message: assistanceLoc.proposal,
    });
    await this._router.navigate(['/projects', result.projectId, 'versions']);
  }
  private fingerprint(working: IProjectWorkingCopy): string {
    return JSON.stringify({
      projectId: working.projectId,
      baseRevision: working.baseRevision,
      document: working.document,
      stale: working.stale,
      invalidDrafts: working.invalidDrafts,
      pendingImport: working.pendingImport,
    });
  }
  // #endregion
}
