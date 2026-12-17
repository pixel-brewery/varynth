// #region Imports
import { computed, inject, Injectable, signal } from '@angular/core';
import { Router } from '@angular/router';
import { firstValueFrom, type Observable } from 'rxjs';
import { WorkspaceContext, type IApiFailure, type IApiResult } from '@varynth/frontend-core';
import { ProjectsApiClient } from '../../api/services/ProjectsApiClient';
import type { IDesignDocument } from '../../api/models/IDesignDocument';
import type { IProjectResponse } from '../../api/models/IProjectResponse';
import type { IResolvedContextResponse } from '../../api/models/IResolvedContextResponse';
import { projectsLoc } from '../loc/projects.de';
import type {
  IProjectWorkspaceParticipant,
  ProjectWorkspaceLeaveReason,
} from '../models/IProjectWorkspaceParticipant';
import type { ProjectSection } from '../models/ProjectSection';
import { ProjectDraftStore } from './ProjectDraftStore';
import { ProjectWorkspaceStore } from './ProjectWorkspaceStore';
// #endregion

const sections: readonly ProjectSection[] = [
  'overview',
  'tokens',
  'themes',
  'components',
  'assets',
  'documentation',
  'versions',
  'import',
  'settings',
];

/**
 * Owns one open project for the lifetime of a workspace View: the routed section, the loaded
 * revision, the resolved contexts and revision-bound mutations. Editors register as participants
 * so the session hydrates, persists and releases them without knowing their state.
 */
@Injectable()
export class ProjectWorkspaceSession {
  // #region Fields
  private readonly _api = inject(ProjectsApiClient);
  private readonly _router = inject(Router);
  private readonly _workspace = inject(WorkspaceContext);
  private readonly _drafts = inject(ProjectDraftStore);
  private readonly _working = inject(ProjectWorkspaceStore);
  private readonly _participants: IProjectWorkspaceParticipant[] = [];
  private readonly _ready = signal(false);
  private readonly _id = signal('');
  private readonly _project = signal<IProjectResponse | null>(null);
  private readonly _section = signal<ProjectSection>('overview');
  private readonly _loading = signal(false);
  private readonly _resolving = signal(false);
  private readonly _mutating = signal(false);
  private readonly _externalStale = signal(false);
  private readonly _error = signal<keyof typeof projectsLoc | null>(null);
  private readonly _notice = signal<keyof typeof projectsLoc | null>(null);
  private readonly _contextId = signal('');
  private readonly _compareId = signal('');
  private readonly _resolved = signal(new Map<string, IResolvedContextResponse>());
  private _loadSequence = 0;
  private _resolveSequence = 0;
  private _reloadAfterInvalidation = false;
  // #endregion

  // #region Properties
  public readonly ready = this._ready.asReadonly();
  public readonly id = this._id.asReadonly();
  public readonly project = this._project.asReadonly();
  public readonly section = this._section.asReadonly();
  public readonly loading = this._loading.asReadonly();
  public readonly resolving = this._resolving.asReadonly();
  public readonly mutating = this._mutating.asReadonly();
  public readonly externalStale = this._externalStale.asReadonly();
  public readonly contextId = this._contextId.asReadonly();
  public readonly compareId = this._compareId.asReadonly();
  public readonly contexts = computed(() => this._project()?.document.contexts ?? []);
  public readonly contextLabel = computed(
    () => this.contexts().find((context) => context.id === this._contextId())?.label ?? '',
  );
  public readonly compareLabel = computed(
    () => this.contexts().find((context) => context.id === this._compareId())?.label ?? '',
  );
  public readonly error = computed(() => {
    const key = this._error();
    return key ? projectsLoc[key] : null;
  });
  public readonly notice = computed(() => {
    const key = this._notice();
    return key ? projectsLoc[key] : null;
  });
  public readonly noticeVariant = computed(() =>
    this._notice() === 'sampleNotice' ? 'info' : 'success',
  );
  public readonly noticeHeader = computed(() =>
    this._notice() === 'sampleNotice' ? projectsLoc.notice : projectsLoc.saved,
  );
  public readonly currentResolution = computed(
    () => this._resolved().get(this._contextId()) ?? null,
  );
  public readonly compareResolution = computed(
    () => this._resolved().get(this._compareId()) ?? null,
  );
  public readonly allTokens = computed(() => this.currentResolution()?.tokens ?? []);
  /** Resolved token count, or null while the active context has resolution errors. */
  public readonly tokenCount = computed(() => {
    const resolution = this.currentResolution();
    return resolution &&
      !resolution.diagnostics.some((diagnostic) => diagnostic.severity === 'error')
      ? resolution.tokens.length
      : null;
  });
  public readonly canWrite = computed(
    () =>
      !!this._project() &&
      !this._project()?.archivedAt &&
      !this._externalStale() &&
      !this._mutating(),
  );
  // #endregion

  // #region Methods
  /** Registers an editor's lifecycle hooks; hooks run in registration order. */
  public register(participant: IProjectWorkspaceParticipant): void {
    this._participants.push(participant);
  }

  /** Resolves a context's tokens for the loaded revision, when it was requested. */
  public resolution(contextId: string): IResolvedContextResponse | null {
    return this._resolved().get(contextId) ?? null;
  }

  public start(): void {
    this._ready.set(true);
  }

  public stop(): void {
    this.leave('disposed');
    this._workspace.clearNavigation(this._id());
    this.rememberAll();
    this._ready.set(false);
    this._loadSequence++;
    this._resolveSequence++;
  }

  /** Applies a route change: persists input, selects the section and loads a changed project. */
  public route(id: string, requestedSection: string | null): void {
    this.leave('route');
    this.rememberAll();
    const section = sections.find((entry) => entry === requestedSection);
    this._section.set(section ?? 'overview');
    if (!section) void this._router.navigate(['/projects', id, 'overview'], { replaceUrl: true });
    if (id !== this._id()) {
      this.leave('project');
      this._workspace.clearNavigation(this._id());
      this._id.set(id);
      this._project.set(null);
      this._resolved.set(new Map());
      void this.loadProject().catch(() => this._error.set('offline'));
    } else void this.loadSection();
  }

  /** Reacts to a newer revision or a reconnect; unsaved input marks the session stale instead. */
  public invalidate(hasDrafts: boolean): void {
    if (this._mutating() || !this._project()) return;
    if (hasDrafts) this._externalStale.set(true);
    else if (this._loading()) this._reloadAfterInvalidation = true;
    else void this.reload();
  }

  public reload(): Promise<void> {
    return this.loadProject().catch(() => this._error.set('offline'));
  }

  public leaveDeletedProject(): void {
    const id = this._id();
    this._loadSequence++;
    this._resolveSequence++;
    this.leave('deleted');
    this._project.set(null);
    this._resolved.set(new Map());
    this._id.set('');
    this._workspace.clearNavigation(id);
    this._workspace.select(null);
    this._working.updateWorkingCopy(null);
    this._working.clearProposal(id);
    this._drafts.discard(id);
    void this._router.navigate(['/projects']);
  }

  public async open(section: ProjectSection): Promise<void> {
    await this._router.navigate(['/projects', this._id(), section]);
  }

  public async openAssistant(): Promise<void> {
    await this._router.navigate(['/assistant']);
  }

  public async changeContext(id: string): Promise<void> {
    if (id === this._contextId() || !this.contexts().some((context) => context.id === id)) return;
    for (const participant of this._participants) participant.leaveContext?.();
    this._contextId.set(id);
    if (this._compareId() === id)
      this._compareId.set(this.contexts().find((context) => context.id !== id)?.id ?? '');
    await this.loadResolved();
  }

  public async compare(id: string): Promise<void> {
    if (id === this._compareId()) return;
    this._compareId.set(id);
    await this.loadResolved();
  }

  public report(error: keyof typeof projectsLoc): void {
    this._error.set(error);
  }

  public announce(notice: keyof typeof projectsLoc | null): void {
    this._notice.set(notice);
  }

  public rememberAll(): void {
    for (const participant of this._participants) participant.remember?.();
  }

  public async loadProject(remember = true): Promise<void> {
    if (!this._id()) return;
    if (remember) this.rememberAll();
    const sequence = ++this._loadSequence;
    this._loading.set(true);
    const response = await this.read(this._api.getProject({ id: this._id() }));
    if (sequence !== this._loadSequence) return;
    this._loading.set(false);
    if (!response) return;
    this._externalStale.set(false);
    await this.acceptProject(response);
    if (this._reloadAfterInvalidation) {
      this._reloadAfterInvalidation = false;
      await this.loadProject();
    }
  }

  /** Accepts a newer revision of the open project and rehydrates every participant from it. */
  public async acceptProject(project: IProjectResponse): Promise<void> {
    if (
      !this._ready() ||
      project.id !== this._id() ||
      (this._project()?.id === project.id &&
        (this._project()?.currentRevision ?? 0) > project.currentRevision)
    )
      return;
    this._project.set(project);
    this._error.set(null);
    this._workspace.select({
      id: project.id,
      name: project.name,
      revision: project.currentRevision,
    });
    this._resolved.set(new Map());
    if (!project.document.contexts.some((context) => context.id === this._contextId()))
      this._contextId.set(project.document.contexts[0]?.id ?? '');
    if (
      !project.document.contexts.some((context) => context.id === this._compareId()) ||
      this._compareId() === this._contextId()
    )
      this._compareId.set(
        project.document.contexts.find((context) => context.id !== this._contextId())?.id ?? '',
      );
    for (const participant of this._participants) participant.accept?.(project);
    await this.loadResolved();
    await this.loadSection();
  }

  public async commit(
    document: IDesignDocument,
    message: string,
    expectedRevision: number,
    label?: string,
  ): Promise<IProjectResponse | null> {
    return this.mutate(
      this._api.commitProjectRevision({
        id: this._id(),
        body: { expectedRevision, document, message, label },
      }),
    );
  }

  public async read<T>(operation: Observable<IApiResult<T>>): Promise<T | null> {
    const response = await firstValueFrom(operation);
    if (response.success) return response.data;
    this.fail(response);
    return null;
  }

  public async mutate<T>(operation: Observable<IApiResult<T>>): Promise<T | null> {
    this._mutating.set(true);
    this._error.set(null);
    this._notice.set(null);
    try {
      return await this.read(operation);
    } finally {
      this._mutating.set(false);
    }
  }

  private leave(reason: ProjectWorkspaceLeaveReason): void {
    for (const participant of this._participants) participant.leave?.(reason);
  }

  private async loadSection(): Promise<void> {
    const project = this._project();
    const section = this._section();
    for (const participant of this._participants)
      await participant.enterSection?.(project, section);
  }

  private async loadResolved(): Promise<void> {
    const project = this._project();
    if (!project) return;
    const sequence = ++this._resolveSequence;
    this._resolving.set(true);
    const ids = [this._contextId(), this._compareId()].filter(
      (id, index, all) => id && all.indexOf(id) === index,
    );
    const results = await Promise.all(
      ids.map(async (contextId) => ({
        contextId,
        result: await this.read(
          this._api.resolveProjectContext({
            id: project.id,
            contextId,
            revision: project.currentRevision,
          }),
        ),
      })),
    );
    if (sequence !== this._resolveSequence || this._project()?.id !== project.id) return;
    this._resolving.set(false);
    this._resolved.set(
      new Map(
        results.flatMap(({ contextId, result }) => (result ? [[contextId, result] as const] : [])),
      ),
    );
    for (const participant of this._participants) participant.resolved?.();
  }

  private fail(failure: IApiFailure): void {
    if (failure.status === 409) {
      this._externalStale.set(true);
      this._error.set('conflict');
    } else
      this._error.set(
        failure.status === 404
          ? 'notFound'
          : failure.status === 422
            ? 'invalid'
            : failure.status === 0
              ? 'offline'
              : 'errorGeneric',
      );
  }
  // #endregion
}
