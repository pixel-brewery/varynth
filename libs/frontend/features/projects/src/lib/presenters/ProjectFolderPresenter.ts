import { computed, effect, inject, Injectable, signal, untracked } from '@angular/core';
import { firstValueFrom, Subscription } from 'rxjs';
import { ServerEventsService, type IApiFailure } from '@varynth/frontend-core';
import { asyncCommand, ViewPresenter } from '@pixel-brewery/presenter-angular';
import { ProjectsApiClient } from '../../api/services/ProjectsApiClient';
import type { IProjectFolderResponse } from '../../api/models/IProjectFolderResponse';
import { ProjectFolderPicker } from '../browser/ProjectFolderPicker';
import { isProjectInvalidation } from '../events/isProjectInvalidation';
import { projectsLoc } from '../loc/projects.de';

interface IFolderContext {
  readonly projectId: string;
  readonly revision: number;
  readonly active: boolean;
}

/** Coordinates folder projection separately from editable project fields and drafts. */
@Injectable()
export class ProjectFolderPresenter extends ViewPresenter {
  private readonly _api = inject(ProjectsApiClient);
  private readonly _picker = inject(ProjectFolderPicker);
  private readonly _events = inject(ServerEventsService);
  private readonly _context = signal<IFolderContext | null>(null);
  private readonly _status = signal<IProjectFolderResponse | null>(null);
  private readonly _loading = signal(false);
  private readonly _action = signal<'choose' | 'sync' | 'detach' | null>(null);
  private readonly _error = signal<keyof typeof projectsLoc | null>(null);
  private readonly _notice = signal<keyof typeof projectsLoc | null>(null);
  private readonly _viewSubscriptions = new Subscription();
  private _epoch = 0;
  private _read = 0;
  private _refreshQueued = false;
  private _connectionEpoch = 0;
  private readonly _canChange = computed(
    () => !!this._context()?.active && !this._action() && !this._loading(),
  );
  private readonly _refresh = asyncCommand<void>(
    () => this.refreshStatus().catch(() => this._error.set('offline')),
    computed(() => !!this._context()?.active),
  );
  private readonly _choose = asyncCommand<void>(
    () => this.chooseFolder().catch(() => this._error.set('folderActionFailed')),
    computed(() => this._canChange() && this._picker.available),
  );
  private readonly _sync = asyncCommand<void>(
    () => this.syncFolder().catch(() => this._error.set('folderActionFailed')),
    computed(() => this._canChange() && !!this._status()?.path),
  );
  private readonly _detach = asyncCommand<void>(
    () => this.detachFolder().catch(() => this._error.set('folderActionFailed')),
    computed(() => this._canChange() && !!this._status()?.path),
  );

  public readonly status = this._status.asReadonly();
  public readonly loading = this._loading.asReadonly();
  public readonly action = this._action.asReadonly();
  public readonly pickerAvailable = this._picker.available;
  public readonly error = computed(() => {
    const key = this._error();
    return key ? projectsLoc[key] : null;
  });
  public readonly notice = computed(() => {
    const key = this._notice();
    return key ? projectsLoc[key] : null;
  });
  public readonly stateLabel = computed(() => {
    const state = this._status()?.state;
    return state === 'unbound'
      ? projectsLoc.folderUnbound
      : state === 'pending'
        ? projectsLoc.folderPending
        : state === 'synced'
          ? projectsLoc.folderSynced
          : state === 'conflict'
            ? projectsLoc.folderConflictLabel
            : state === 'error'
              ? projectsLoc.folderErrorLabel
              : projectsLoc.folderNotLoaded;
  });
  public readonly stateVariant = computed(() =>
    this._status()?.state === 'synced'
      ? ('success' as const)
      : this._status()?.state === 'conflict' || this._status()?.state === 'error'
        ? ('warning' as const)
        : ('neutral' as const),
  );
  public readonly persistedError = computed(() => {
    const error = this._status()?.error;
    return error ? projectsLoc[this.errorKey(error.code)] : null;
  });
  public get refresh() {
    return this._refresh;
  }
  public get choose() {
    return this._choose;
  }
  public get sync() {
    return this._sync;
  }
  public get detach() {
    return this._detach;
  }

  public constructor() {
    super();
    effect(() => {
      const epoch = this._events.connectionEpoch();
      if (epoch !== this._connectionEpoch) {
        this._connectionEpoch = epoch;
        untracked(() => this.requestRefresh());
      }
    });
  }

  public setContext(context: IFolderContext | null): void {
    const changed = context?.projectId !== this._context()?.projectId;
    if (changed) {
      this._epoch++;
      this._read++;
      this._status.set(null);
      this._error.set(null);
      this._notice.set(null);
      this._action.set(null);
      this._loading.set(false);
      this._refreshQueued = false;
    }
    this._context.set(context);
    if (changed && context?.active && this._refresh.isExecuting()) this._refreshQueued = true;
  }

  public override initialize(): void {
    if (this.initialized() || this.disposed()) return;
    super.initialize();
    this._viewSubscriptions.add(
      this._events.events.subscribe((event) => {
        const context = this._context();
        if (!context || !isProjectInvalidation(event) || event.projectId !== context.projectId)
          return;
        if (event.reason === 'deleted') this.setContext(null);
        else if (event.reason === 'folder' || event.revision > context.revision)
          this.requestRefresh();
      }),
    );
  }
  public override dispose(): void {
    if (this.disposed()) return;
    super.dispose();
    this.setContext(null);
    this._viewSubscriptions.unsubscribe();
  }

  private requestRefresh(): void {
    if (!this._context()?.active) return;
    if (this._refresh.isExecuting()) {
      this._refreshQueued = true;
      return;
    }
    void this._refresh.execute();
  }
  private async refreshStatus(): Promise<void> {
    do {
      this._refreshQueued = false;
      await this.load();
    } while (this._refreshQueued && this._context()?.active);
  }
  private async load(preserveError = false): Promise<void> {
    const context = this._context();
    if (!context) return;
    const epoch = this._epoch;
    const read = ++this._read;
    this._loading.set(true);
    try {
      const result = await firstValueFrom(this._api.getProjectFolder({ id: context.projectId }));
      if (epoch !== this._epoch || read !== this._read) return;
      if (result.success) {
        this._status.set(result.data);
        if (!preserveError) this._error.set(null);
      } else this.fail(result);
    } catch {
      if (epoch === this._epoch && read === this._read) this._error.set('offline');
    } finally {
      if (epoch === this._epoch && read === this._read) this._loading.set(false);
    }
  }
  private async chooseFolder(): Promise<void> {
    const context = this._context();
    if (!context) return;
    const epoch = this.begin('choose');
    try {
      const result = await this._picker.choose(
        context.projectId,
        this._status()?.currentRevision ?? context.revision,
      );
      if (epoch !== this._epoch || result.cancelled) return;
      if (result.errorCode) this._error.set(this.errorKey(result.errorCode));
      else this._notice.set('folderChosen');
      await this.load(true);
    } catch {
      if (epoch === this._epoch) this._error.set('folderActionFailed');
    } finally {
      if (epoch === this._epoch) this._action.set(null);
    }
  }
  private async syncFolder(): Promise<void> {
    const context = this._context();
    const status = this._status();
    if (!context || !status?.path) return;
    const epoch = this.begin('sync');
    try {
      const result = await firstValueFrom(
        this._api.syncProjectFolder({
          id: context.projectId,
          body: { expectedRevision: status.currentRevision },
        }),
      );
      if (epoch !== this._epoch) return;
      if (result.success) {
        this._status.set(result.data);
        this._notice.set(
          result.data.state === 'synced'
            ? 'folderUpdated'
            : result.data.state === 'pending'
              ? 'folderUpdateRequested'
              : null,
        );
        await this.load(true);
      } else {
        this.fail(result);
        await this.load(true);
      }
    } catch {
      if (epoch === this._epoch) this._error.set('folderActionFailed');
    } finally {
      if (epoch === this._epoch) this._action.set(null);
    }
  }
  private async detachFolder(): Promise<void> {
    const context = this._context();
    if (!context) return;
    const epoch = this.begin('detach');
    try {
      const result = await firstValueFrom(this._api.detachProjectFolder({ id: context.projectId }));
      if (epoch !== this._epoch) return;
      if (result.success) {
        this._status.set(result.data);
        this._notice.set('folderDetached');
        await this.load(true);
      } else {
        this.fail(result);
        await this.load(true);
      }
    } catch {
      if (epoch === this._epoch) this._error.set('folderActionFailed');
    } finally {
      if (epoch === this._epoch) this._action.set(null);
    }
  }
  private begin(action: 'choose' | 'sync' | 'detach'): number {
    this._read++;
    this._loading.set(false);
    this._action.set(action);
    this._error.set(null);
    this._notice.set(null);
    return this._epoch;
  }
  private fail(failure: IApiFailure): void {
    this._error.set(failure.status === 0 ? 'offline' : this.errorKey(failure.problem.code));
  }
  private errorKey(code: string | undefined): keyof typeof projectsLoc {
    return code === 'FOLDER_CONFLICT'
      ? 'folderConflictHint'
      : code === 'REVISION_CONFLICT'
        ? 'folderRevisionConflict'
        : code === 'FOLDER_UNAVAILABLE'
          ? 'folderUnavailable'
          : code === 'DESKTOP_REQUIRED'
            ? 'folderDesktopHint'
            : code === 'FOLDER_ALREADY_BOUND'
              ? 'folderAlreadyBound'
              : code === 'FOLDER_UNBOUND'
                ? 'folderUnboundHint'
                : code === 'FOLDER_LIMIT'
                  ? 'folderLimit'
                  : code === 'FOLDER_STATE_INVALID' || code === 'FOLDER_BINDING_CHANGED'
                    ? 'folderStateChanged'
                    : 'folderActionFailed';
  }
}
