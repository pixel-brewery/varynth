import { Inject, Injectable, type OnModuleDestroy, type OnModuleInit } from '@nestjs/common';
import { isDeepStrictEqual } from 'node:util';
import type { Subscription } from 'rxjs';
import { exportProjectFiles } from '../../importers/ProjectArchive.js';
import { ProjectEventsService } from '../events/ProjectEventsService.js';
import { ProjectFolderFiles } from '../folders/ProjectFolderFiles.js';
import type { IProjectFolderBinding } from '../models/entities/IProjectFolderBinding.js';
import type { IProjectFolderState } from '../models/entities/IProjectFolderState.js';
import { ProjectError } from '../models/errors/ProjectError.js';
import { ProjectFolderQueryFactory } from '../queries/ProjectFolderQueryFactory.js';
import { ProjectQueryFactory } from '../queries/ProjectQueryFactory.js';
import { ProjectsRepository } from '../repositories/ProjectsRepository.js';

/** Host-granted, durable exact-revision projections; all filesystem mutations share one bounded queue. */
@Injectable()
export class ProjectFoldersService implements OnModuleInit, OnModuleDestroy {
  private readonly _files = new ProjectFolderFiles();
  private readonly _requested = new Set<string>();
  private _subscription: Subscription | undefined;
  private _tail = Promise.resolve();
  private _pendingCommands = 0;
  private _scheduled: ReturnType<typeof setImmediate> | undefined;
  private _worker: Promise<void> | undefined;
  private _scanRequested = false;
  private _scanCursor: string | undefined;
  private _rescanAfter = false;
  private _stopping = false;

  public constructor(
    @Inject(ProjectsRepository) private readonly _repository: ProjectsRepository,
    @Inject(ProjectEventsService) private readonly _events: ProjectEventsService,
  ) {}

  public onModuleInit(): void {
    this._subscription = this._events.events$.subscribe((event) => {
      if (event.reason !== 'folder' && event.reason !== 'deleted') this.request(event.projectId);
    });
    this._scanRequested = true;
    this.schedule();
  }

  public async onModuleDestroy(): Promise<void> {
    this._stopping = true;
    this._subscription?.unsubscribe();
    if (this._scheduled) clearImmediate(this._scheduled);
    this._scheduled = undefined;
    this._requested.clear();
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      await Promise.race([
        Promise.all([this._tail, this._worker]),
        new Promise<never>((_resolve, reject) => {
          timer = setTimeout(
            () => reject(new Error('Folder projection cleanup could not be confirmed.')),
            15_000,
          );
        }),
      ]);
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  /** Pure database status; reading never repairs or writes repository files. */
  public async status(projectId: string): Promise<IProjectFolderState> {
    const { project, folder } = await this._repository.executeTransactional(
      ProjectFolderQueryFactory.get(projectId),
    );
    return {
      projectId,
      currentRevision: project.currentRevision,
      path: folder?.path ?? null,
      syncedRevision: folder?.syncedRevision ?? null,
      error: folder?.error ?? null,
      state: !folder
        ? 'unbound'
        : folder.error
          ? folder.error.code === 'FOLDER_CONFLICT'
            ? 'conflict'
            : 'error'
          : folder.syncedRevision === project.currentRevision && !folder.journal.pending
            ? 'synced'
            : 'pending',
    };
  }

  /** Called only by the private native host admission after an explicit parent-directory choice. */
  public bind(
    projectId: string,
    parentDirectory: string,
    expectedRevision: number,
  ): Promise<IProjectFolderState> {
    return this.serialize(async () => {
      await this.expected(projectId, expectedRevision);
      let target: string;
      try {
        target = await this._files.target(parentDirectory, projectId);
      } catch (error) {
        throw failure(error);
      }
      await this._repository.executeTransactional(
        ProjectFolderQueryFactory.bind(projectId, target, expectedRevision),
      );
      return this.synchronize(projectId, expectedRevision);
    });
  }

  public sync(projectId: string, expectedRevision: number): Promise<IProjectFolderState> {
    return this.serialize(() => this.synchronize(projectId, expectedRevision));
  }

  /** Detaching waits for admitted work and never deletes any projected or foreign files. */
  public detach(projectId: string): Promise<IProjectFolderState> {
    return this.serialize(async () => {
      const result = await this._repository.executeTransactional(
        ProjectFolderQueryFactory.detach(projectId),
      );
      this._requested.delete(projectId);
      if (result.changed)
        this._events.publish({
          type: 'projects.invalidated',
          projectId,
          revision: result.project.currentRevision,
          reason: 'folder',
        });
      return this.status(projectId);
    });
  }

  private async expected(projectId: string, expectedRevision: number) {
    const state = await this._repository.executeTransactional(
      ProjectFolderQueryFactory.get(projectId),
    );
    if (state.project.currentRevision !== expectedRevision)
      throw new ProjectError(
        'REVISION_CONFLICT',
        'The project changed. Reload it before synchronizing.',
        409,
      );
    return state;
  }

  private async synchronize(
    projectId: string,
    expectedRevision: number,
  ): Promise<IProjectFolderState> {
    let active: IProjectFolderBinding | null = null;
    try {
      const initial = await this.expected(projectId, expectedRevision);
      active = initial.folder;
      if (!active)
        throw new ProjectError(
          'FOLDER_UNBOUND',
          'Choose a repository folder before synchronizing.',
          409,
        );
      if (active.journal.pending) {
        const recoveredRevision = active.journal.pending.revision;
        await this.finish(active);
        if (recoveredRevision === expectedRevision) {
          await this.publish(projectId);
          return this.status(projectId);
        }
      }
      const current = await this.expected(projectId, expectedRevision);
      active = current.folder;
      if (!active)
        throw new ProjectError('FOLDER_UNBOUND', 'The folder binding was detached.', 409);
      const entries = await this.prepare(projectId, expectedRevision);
      const journal = {
        ...active.journal,
        pending: { revision: expectedRevision, files: this._files.hashes(entries) },
      };
      await this._repository.executeTransactional(
        ProjectFolderQueryFactory.begin(active.id, projectId, expectedRevision, journal),
      );
      active = { ...active, journal };
      await this.finish(active, entries);
      await this.publish(projectId);
      return this.status(projectId);
    } catch (error) {
      const safe = failure(error);
      if (
        active &&
        !this._stopping &&
        ![
          'REVISION_CONFLICT',
          'PROJECT_NOT_FOUND',
          'FOLDER_UNBOUND',
          'FOLDER_BINDING_CHANGED',
        ].includes(safe.code)
      ) {
        const recorded = await this._repository.executeTransactional(
          ProjectFolderQueryFactory.fail(active.id, { code: safe.code, message: safe.message }),
        );
        if (recorded.count) await this.publish(projectId);
      }
      throw safe;
    }
  }

  private async prepare(projectId: string, revision: number): Promise<Record<string, Uint8Array>> {
    const saved = await this._repository.executeTransactional(
      ProjectQueryFactory.archive(projectId, revision),
    );
    return this._files.entries(
      projectId,
      await exportProjectFiles(saved.document, saved.artifacts),
    );
  }

  private async finish(
    binding: IProjectFolderBinding,
    prepared?: Record<string, Uint8Array>,
  ): Promise<void> {
    const pending = binding.journal.pending;
    if (!pending) return;
    const entries = prepared ?? (await this.prepare(binding.projectId, pending.revision));
    if (!isDeepStrictEqual(this._files.hashes(entries), pending.files))
      throw new ProjectError(
        'FOLDER_STATE_INVALID',
        'The interrupted file projection does not match its saved revision.',
        409,
      );
    await this._files.write(binding.path, binding.projectId, binding.journal.files, entries, () =>
      this.assertRunning(),
    );
    this.assertRunning();
    const updated = await this._repository.executeTransactional(
      ProjectFolderQueryFactory.complete(binding.id, pending.revision, pending.files),
    );
    if (updated.count !== 1)
      throw new ProjectError(
        'FOLDER_BINDING_CHANGED',
        'The folder binding changed during synchronization.',
        409,
      );
  }

  private async publish(projectId: string): Promise<void> {
    try {
      const status = await this.status(projectId);
      this._events.publish({
        type: 'projects.invalidated',
        projectId,
        revision: status.currentRevision,
        reason: 'folder',
      });
    } catch (error) {
      if (!(error instanceof ProjectError && error.code === 'PROJECT_NOT_FOUND')) throw error;
    }
  }

  private serialize<T>(action: () => Promise<T>): Promise<T> {
    if (this._stopping || this._pendingCommands >= 64)
      return Promise.reject(
        new ProjectError(
          'FOLDER_BUSY',
          'Folder synchronization is busy or stopping. Retry after the current operation.',
          409,
        ),
      );
    this._pendingCommands++;
    const result = this._tail.then(() => {
      this.assertRunning();
      return action();
    });
    this._tail = result
      .then(
        () => undefined,
        () => undefined,
      )
      .finally(() => {
        this._pendingCommands--;
      });
    return result;
  }

  private assertRunning(): void {
    if (this._stopping)
      throw new ProjectError(
        'FOLDER_BUSY',
        'Folder synchronization is stopping. The saved pending revision is preserved.',
        409,
      );
  }

  private request(projectId: string): void {
    if (this._stopping) return;
    if (this._requested.size < 64) this._requested.add(projectId);
    else this._rescanAfter = true;
    this.schedule();
  }

  private schedule(): void {
    if (this._stopping || this._scheduled || this._worker) return;
    this._scheduled = setImmediate(() => {
      this._scheduled = undefined;
      this._worker = this.drain()
        .catch(() => undefined)
        .finally(() => {
          this._worker = undefined;
          if (!this._stopping && (this._requested.size || this._scanRequested || this._rescanAfter))
            this.schedule();
        });
    });
  }

  private async drain(): Promise<void> {
    for (let count = 0; count < 32 && !this._stopping; count++) {
      if (!this._requested.size && !this._scanRequested && this._rescanAfter) {
        this._rescanAfter = false;
        this._scanRequested = true;
        this._scanCursor = undefined;
      }
      if (!this._requested.size && this._scanRequested) {
        let page;
        try {
          page = await this._repository.executeTransactional(
            ProjectFolderQueryFactory.scan(this._scanCursor),
          );
        } catch (error) {
          this._scanRequested = false;
          this._rescanAfter = false;
          throw error;
        }
        this._scanCursor = page.next;
        this._scanRequested = page.next !== undefined;
        for (const id of page.projectIds) this._requested.add(id);
      }
      const projectId = this._requested.values().next().value;
      if (!projectId) {
        if (this._scanRequested) continue;
        break;
      }
      this._requested.delete(projectId);
      await this.serialize(async () => {
        const state = await this._repository.executeTransactional(
          ProjectFolderQueryFactory.get(projectId),
        );
        if (
          state.folder &&
          (state.folder.syncedRevision !== state.project.currentRevision ||
            state.folder.journal.pending)
        ) {
          await this.synchronize(projectId, state.project.currentRevision);
        }
      }).catch(() => undefined);
    }
  }
}

function failure(error: unknown): ProjectError {
  if (error instanceof ProjectError) return error;
  return new ProjectError(
    'FOLDER_UNAVAILABLE',
    'The managed directory could not be synchronized. Saved project data and existing files were preserved.',
  );
}
