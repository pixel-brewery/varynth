// #region Imports
import { computed, effect, inject, Injectable, signal, untracked } from '@angular/core';
import { form, maxLength, pattern, required } from '@angular/forms/signals';
import { ActivatedRoute, Router } from '@angular/router';
import { firstValueFrom, Subscription } from 'rxjs';
import { trimmedMinLength } from '@pixel-brewery/mosaik-elements-angular/cdk/forms';
import { ServerEventsService, WorkspaceContext, type IApiFailure } from '@varynth/frontend-core';
import { ProjectsApiClient } from '../../api/services/ProjectsApiClient';
import type { IProjectSummaryResponse } from '../../api/models/IProjectSummaryResponse';
import { isProjectInvalidation } from '../events/isProjectInvalidation';
import { projectsLoc } from '../loc/projects.de';
import { ProjectWorkspaceStore } from './ProjectWorkspaceStore';
// #endregion

/** The catalog's status filter. */
export type ProjectCatalogFilter = 'active' | 'archived' | 'all';

/**
 * Page-scoped state of the project catalog and creation page: the loaded list, filter,
 * search, creation form, one catalog mutation at a time and feedback. Post-commit
 * invalidations and reconnects reload the list; late replies after stop are ignored.
 */
@Injectable()
export class ProjectCatalogSession {
  // #region Fields
  private readonly _api = inject(ProjectsApiClient);
  private readonly _router = inject(Router);
  private readonly _route = inject(ActivatedRoute);
  private readonly _workspace = inject(WorkspaceContext);
  private readonly _working = inject(ProjectWorkspaceStore);
  private readonly _events = inject(ServerEventsService);
  private _subscriptions = new Subscription();
  private readonly _ready = signal(false);
  private readonly _projects = signal<IProjectSummaryResponse[]>([]);
  private readonly _loading = signal(true);
  private readonly _reloading = signal(false);
  private readonly _creating = signal(false);
  private readonly _filter = signal<ProjectCatalogFilter>('active');
  private readonly _error = signal<keyof typeof projectsLoc | null>(null);
  private readonly _notice = signal<keyof typeof projectsLoc | null>(null);
  private readonly _mutation = signal<'create' | 'duplicate' | 'archive' | 'delete' | null>(null);
  private readonly _deletingId = signal<string | null>(null);
  private readonly _model = signal({ name: '', namespace: '' });
  private readonly _search = signal({ query: '' });
  private readonly _form = form(this._model, (path) => {
    required(path.name, { message: projectsLoc.requiredHint });
    trimmedMinLength(path.name, 1, { message: projectsLoc.requiredHint });
    maxLength(path.name, 200);
    required(path.namespace, { message: projectsLoc.requiredHint });
    maxLength(path.namespace, 160);
    pattern(path.namespace, /^[a-zA-Z0-9][a-zA-Z0-9._-]*$/, {
      message: projectsLoc.namespaceRules,
    });
  });
  private readonly _searchForm = form(this._search);
  private _request = 0;
  private _reloadQueued = false;
  // #endregion

  // #region Ctor
  public constructor() {
    effect(() => {
      this._events.connectionEpoch();
      if (this._ready()) untracked(() => this.requestReload());
    });
  }
  // #endregion

  // #region Properties
  public readonly projects = this._projects.asReadonly();
  public readonly loading = this._loading.asReadonly();
  public readonly reloading = this._reloading.asReadonly();
  public readonly creating = this._creating.asReadonly();
  public readonly filter = this._filter.asReadonly();
  public readonly deletingId = this._deletingId.asReadonly();
  public readonly searching = computed(
    () => !!this._search().query.trim() || this._filter() !== 'active',
  );
  public readonly error = computed(() => {
    const key = this._error();
    return key ? projectsLoc[key] : null;
  });
  public readonly notice = computed(() => {
    const key = this._notice();
    return key ? projectsLoc[key] : null;
  });
  /** One catalog mutation at a time, and none while the list loads or after stop. */
  public readonly canMutate = computed(
    () => this._ready() && !this._loading() && this._mutation() === null,
  );
  public readonly canCreate = computed(() => this.canMutate() && this._form().valid());

  public get createForm() {
    return this._form;
  }
  public get searchForm() {
    return this._searchForm;
  }
  // #endregion

  // #region Methods
  /** Leaves any selected project and starts following the route mode and invalidations. */
  public start(): void {
    this._workspace.select(null);
    this._working.updateWorkingCopy(null);
    this._subscriptions = new Subscription();
    this._subscriptions.add(
      this._route.data.subscribe((data) => this._creating.set(data['create'] === true)),
    );
    this._subscriptions.add(
      this._events.events.subscribe((event) => {
        if (isProjectInvalidation(event)) this.requestReload();
      }),
    );
    this._ready.set(true);
  }

  public stop(): void {
    this._ready.set(false);
    this._reloadQueued = false;
    this._request++;
    this._subscriptions.unsubscribe();
  }

  /** Reloads the list once, then again for each invalidation that arrived meanwhile. */
  public async reload(): Promise<void> {
    if (this._reloading()) return;
    this._reloading.set(true);
    try {
      do {
        this._reloadQueued = false;
        await this.load();
      } while (this._reloadQueued && this._ready());
    } catch {
      this._error.set('offline');
    } finally {
      this._reloading.set(false);
    }
  }

  /**
   * Searches for the given query, or the search field's current one. The query comes from
   * the search event itself because the field model may not hold it yet; a search during a
   * reload runs once more afterwards with the latest query.
   */
  public async search(query?: string): Promise<void> {
    if (query !== undefined) this._search.set({ query });
    if (this._reloading()) {
      this._reloadQueued = true;
      return;
    }
    await this.reload();
  }

  public async setFilter(filter: ProjectCatalogFilter): Promise<void> {
    if (filter === this._filter()) return;
    this._filter.set(filter);
    await this.load();
  }

  public create(): Promise<void> {
    return this.guard(this.canCreate(), () => this.createProject());
  }

  public duplicate(project: IProjectSummaryResponse): Promise<void> {
    return this.guard(this.canMutate(), () => this.duplicateProject(project));
  }

  public toggleArchive(project: IProjectSummaryResponse): Promise<void> {
    return this.guard(this.canMutate(), () => this.toggleArchiveProject(project));
  }

  public delete(project: IProjectSummaryResponse): Promise<void> {
    return this.guard(this.canMutate(), () => this.deleteArchivedProject(project));
  }

  /** Admits one mutation while allowed and turns an unexpected rejection into safe feedback. */
  private async guard(allowed: boolean, work: () => Promise<void>): Promise<void> {
    if (!allowed) return;
    try {
      await work();
    } catch {
      this._error.set('errorGeneric');
    }
  }

  private requestReload(): void {
    if (!this._ready()) return;
    if (this._reloading()) {
      this._reloadQueued = true;
      return;
    }
    void this.reload();
  }

  private async load(preserveError = false): Promise<void> {
    const request = ++this._request;
    this._loading.set(true);
    try {
      const response = await firstValueFrom(
        this._api.listProjects({
          filter: this._filter(),
          q: this._search().query.trim() || undefined,
          limit: 100,
        }),
      );
      if (request !== this._request) return;
      if (response.success) {
        this._projects.set(response.data.items);
        if (!preserveError) this._error.set(null);
      } else this.fail(response);
    } catch {
      if (request === this._request) this._error.set('offline');
    } finally {
      if (request === this._request) this._loading.set(false);
    }
  }

  private async createProject(): Promise<void> {
    if (!this._form().valid()) return;
    this.beginMutation('create');
    try {
      const response = await firstValueFrom(
        this._api.createProject({
          body: { name: this._model().name.trim(), namespace: this._model().namespace.trim() },
        }),
      );
      if (!this._ready()) return;
      if (!response.success) return this.fail(response);
      this._workspace.select({
        id: response.data.id,
        name: response.data.name,
        revision: response.data.currentRevision,
      });
      const section =
        this._route.snapshot.queryParamMap.get('next') === 'import' ? 'import' : 'overview';
      await this._router.navigate(['/projects', response.data.id, section]);
    } finally {
      this._mutation.set(null);
    }
  }

  private async duplicateProject(project: IProjectSummaryResponse): Promise<void> {
    if (project.archivedAt) return;
    this.beginMutation('duplicate');
    try {
      const response = await firstValueFrom(
        this._api.duplicateProject({
          id: project.id,
          body: { expectedRevision: project.currentRevision },
        }),
      );
      if (!this._ready()) return;
      if (!response.success) return this.fail(response);
      await this._router.navigate(['/projects', response.data.id, 'overview']);
    } finally {
      this._mutation.set(null);
    }
  }

  private async toggleArchiveProject(project: IProjectSummaryResponse): Promise<void> {
    this.beginMutation('archive');
    try {
      const response = await firstValueFrom(
        this._api.updateProject({
          id: project.id,
          body: { expectedRevision: project.currentRevision, archived: !project.archivedAt },
        }),
      );
      if (!this._ready()) return;
      if (!response.success) return this.fail(response);
      await this.load();
    } finally {
      this._mutation.set(null);
    }
  }

  private async deleteArchivedProject(project: IProjectSummaryResponse): Promise<void> {
    if (!project.archivedAt) return;
    this._notice.set(null);
    const current = this._projects().find((item) => item.id === project.id);
    if (!current?.archivedAt || current.currentRevision !== project.currentRevision) {
      this._error.set('deleteConflict');
      await this.load(true);
      return;
    }
    this.beginMutation('delete');
    this._deletingId.set(project.id);
    try {
      const response = await firstValueFrom(
        this._api.deleteProject({ id: project.id, expectedRevision: project.currentRevision }),
      );
      if (!this._ready()) return;
      if (!response.success) {
        this._error.set(
          response.status === 409
            ? 'deleteConflict'
            : response.status === 404
              ? 'notFound'
              : response.status === 0
                ? 'offline'
                : 'errorGeneric',
        );
        if (response.status === 409 || response.status === 404) await this.load(true);
        return;
      }
      this._notice.set('projectDeleted');
      await this.load();
    } finally {
      this._deletingId.set(null);
      this._mutation.set(null);
    }
  }

  private beginMutation(mutation: 'create' | 'duplicate' | 'archive' | 'delete'): void {
    this._mutation.set(mutation);
    this._error.set(null);
    this._notice.set(null);
  }

  private fail(failure: IApiFailure): void {
    this._error.set(
      failure.status === 409
        ? 'conflict'
        : failure.status === 0
          ? 'offline'
          : failure.status === 422
            ? 'invalid'
            : 'errorGeneric',
    );
  }
  // #endregion
}
