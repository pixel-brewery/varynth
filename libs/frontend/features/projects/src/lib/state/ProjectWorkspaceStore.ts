import { DestroyRef, inject, Injectable, signal } from '@angular/core';
import { ServerEventsService } from '@varynth/frontend-core';
import { isProjectInvalidation } from '../events/isProjectInvalidation';
import type { IProjectWorkingCopy } from '../models/IProjectWorkingCopy';
import type { IProjectProposal } from '../models/IProjectProposal';
import { ProjectDraftStore } from './ProjectDraftStore';

/** Public project context and review seam consumed by assistance without a reverse dependency. */
@Injectable()
export class ProjectWorkspaceStore {
  private readonly _drafts = inject(ProjectDraftStore);
  private readonly _current = signal<IProjectWorkingCopy | null>(null);
  private readonly _proposals = signal(new Map<string, IProjectProposal>());
  private readonly _sources = new Map<string, { document: string | null; drafts: number }>();
  private readonly _deleted = new Set<string>();
  public readonly current = this._current.asReadonly();

  public constructor() {
    const events = inject(ServerEventsService);
    const subscription = events.events.subscribe((event) => {
      if (!isProjectInvalidation(event)) return;
      const current = this._current();
      if (event.reason === 'deleted') {
        this._deleted.add(event.projectId);
        if (current?.projectId === event.projectId) this._current.set(null);
        this._drafts.discard(event.projectId);
        this.clearProposal(event.projectId);
      } else if (
        current &&
        event.projectId === current.projectId &&
        event.revision > current.baseRevision
      )
        this._current.set({ ...current, stale: true });
    });
    inject(DestroyRef).onDestroy(() => subscription.unsubscribe());
  }

  public updateWorkingCopy(value: IProjectWorkingCopy | null): void {
    this._current.set(value && !this._deleted.has(value.projectId) ? structuredClone(value) : null);
  }

  public stageProposal(value: IProjectProposal): void {
    if (this._deleted.has(value.projectId)) throw new Error('PROJECT_CONTEXT_CHANGED');
    const current = this._current();
    if (
      current?.projectId === value.projectId &&
      (current.baseRevision !== value.baseRevision ||
        current.stale ||
        current.invalidDrafts ||
        current.pendingImport)
    )
      throw new Error('PROJECT_CONTEXT_CHANGED');
    this._sources.set(value.projectId, {
      document: current?.projectId === value.projectId ? JSON.stringify(current.document) : null,
      drafts: this._drafts.fingerprint(value.projectId),
    });
    this._proposals.update((items) => new Map(items).set(value.projectId, structuredClone(value)));
  }

  public proposalFor(projectId: string): IProjectProposal | null {
    return this._proposals().get(projectId) ?? null;
  }

  public proposalMatchesWorkingCopy(projectId: string): boolean {
    const current = this._current();
    const source = this._sources.get(projectId);
    if (!source || source.drafts !== this._drafts.fingerprint(projectId)) return false;
    if (current?.projectId !== projectId) return true;
    return source.document
      ? source.document === JSON.stringify(current.document)
      : !current.hasDrafts;
  }

  public clearProposal(projectId: string): void {
    this._sources.delete(projectId);
    this._proposals.update((items) => {
      const next = new Map(items);
      next.delete(projectId);
      return next;
    });
  }
}
