// #region Imports
import { computed, effect, inject, Injectable, signal, untracked } from '@angular/core';
import { firstValueFrom, Subscription } from 'rxjs';
import { ServerEventsService } from '@varynth/frontend-core';
import { ProjectsApiClient, ProjectWorkspaceStore } from '@varynth/frontend-projects';
import { PluginsApiClient } from '../../api/services/PluginsApiClient';
import type { IPluginSummaryResponse } from '../../api/models/IPluginSummaryResponse';
import { pluginsLoc } from '../loc/plugins.de';
// #endregion

/** Receives catalog changes that invalidate a running or reviewed plugin execution. */
export interface IPluginCatalogObserver {
  invalidated?(pluginId: string | null): void;
  loaded?(items: readonly IPluginSummaryResponse[]): void;
  stopped?(): void;
}

/** Owns the installed plugin list, the selectable projects and the page feedback. */
@Injectable()
export class PluginCatalog {
  // #region Fields
  private readonly _api = inject(PluginsApiClient);
  private readonly _projectsApi = inject(ProjectsApiClient);
  private readonly _workspace = inject(ProjectWorkspaceStore);
  private readonly _events = inject(ServerEventsService);
  private readonly _items = signal<IPluginSummaryResponse[]>([]);
  private readonly _projects = signal<Array<{ id: string; label: string }>>([]);
  private readonly _loading = signal(false);
  private readonly _reloading = signal(false);
  private readonly _packageListFailed = signal(false);
  private readonly _projectListFailed = signal(false);
  private readonly _feedback = signal<keyof typeof pluginsLoc | null>(null);
  private readonly _ready = signal(false);
  private readonly _observers: IPluginCatalogObserver[] = [];
  private _subscriptions = new Subscription();
  private _epoch = 0;
  // #endregion

  // #region Ctor
  public constructor() {
    effect(() => {
      this._events.connectionEpoch();
      if (this._ready()) untracked(() => this.reload());
    });
  }
  // #endregion

  // #region Properties
  public readonly plugins = this._items.asReadonly();
  public readonly enabledPlugins = computed(() =>
    this._items().filter((plugin) => plugin.enabled && !plugin.removedAt),
  );
  public readonly projects = computed(() => {
    const result = [...this._projects()];
    const current = this._workspace.current();
    if (current && !result.some((project) => project.id === current.projectId))
      result.unshift({ id: current.projectId, label: current.name });
    return result;
  });
  public readonly loading = this._loading.asReadonly();
  public readonly reloading = this._reloading.asReadonly();
  public readonly packageListFailed = this._packageListFailed.asReadonly();
  public readonly projectListFailed = this._projectListFailed.asReadonly();
  public readonly error = computed(() => {
    const key = this._feedback();
    return key && key !== 'cancelled' ? pluginsLoc[key] : null;
  });
  public readonly notice = computed(() =>
    this._feedback() === 'cancelled' ? pluginsLoc.cancelled : null,
  );
  // #endregion

  // #region Methods
  public observe(observer: IPluginCatalogObserver): void {
    this._observers.push(observer);
  }

  public start(): void {
    this._subscriptions = new Subscription();
    this._subscriptions.add(
      this._events.events.subscribe((event) => {
        if (
          event &&
          typeof event === 'object' &&
          'type' in event &&
          event.type === 'plugins.invalidated'
        ) {
          const pluginId = 'pluginId' in event ? (event.pluginId as string | null) : null;
          this._observers.forEach((observer) => observer.invalidated?.(pluginId));
          this.reload();
        }
      }),
    );
    this._ready.set(true);
  }

  public stop(): void {
    this._ready.set(false);
    this._epoch++;
    this._observers.forEach((observer) => observer.stopped?.());
    this._subscriptions.unsubscribe();
  }

  /** Reloads both lists unless a reload is already in flight; failures surface as offline. */
  public reload(): void {
    if (this._reloading()) return;
    this._reloading.set(true);
    void this.load()
      .catch(() => this._feedback.set('offline'))
      .finally(() => this._reloading.set(false));
  }

  public report(key: keyof typeof pluginsLoc | null): void {
    this._feedback.set(key);
  }

  public changeState(request: {
    id: string;
    action: 'enable' | 'disable' | 'remove' | 'restore';
  }): Promise<void> {
    return this.applyState(request).catch(() => this._feedback.set('generic'));
  }

  public async load(): Promise<void> {
    const epoch = ++this._epoch;
    this._loading.set(true);
    try {
      const [pluginList, projectList] = await Promise.allSettled([
        firstValueFrom(this._api.listLocalPlugins()),
        firstValueFrom(this._projectsApi.listProjects({ filter: 'active', limit: 100 })),
      ]);
      if (epoch !== this._epoch) return;
      const plugins = pluginList.status === 'fulfilled' ? pluginList.value : null;
      const projects = projectList.status === 'fulfilled' ? projectList.value : null;
      this._packageListFailed.set(!plugins?.success);
      this._projectListFailed.set(!projects?.success);
      if (plugins?.success) {
        this._items.set(plugins.data.items);
        this._observers.forEach((observer) => observer.loaded?.(plugins.data.items));
      }
      if (projects?.success)
        this._projects.set(
          projects.data.items.map((project) => ({ id: project.id, label: project.name })),
        );
      if (plugins?.success && projects?.success && this._feedback() === 'offline')
        this._feedback.set(null);
    } finally {
      if (epoch === this._epoch) this._loading.set(false);
    }
  }

  private async applyState(request: {
    id: string;
    action: 'enable' | 'disable' | 'remove' | 'restore';
  }): Promise<void> {
    const response = await firstValueFrom(
      this._api.changeLocalPluginState({ id: request.id, body: { action: request.action } }),
    );
    if (!response.success) return this._feedback.set('changed');
    this._feedback.set(null);
    await this.load();
  }
  // #endregion
}
