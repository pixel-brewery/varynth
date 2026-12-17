import '@angular/compiler';
import { Injector, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { ServerEventsService, WorkspaceContext, type IApiResult } from '@varynth/frontend-core';
import { of, Subject } from 'rxjs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ProjectsApiClient } from '../../api/services/ProjectsApiClient';
import type { IDeleteProjectResponse } from '../../api/models/IDeleteProjectResponse';
import type { IProjectSummaryResponse } from '../../api/models/IProjectSummaryResponse';
import { projectsLoc } from '../loc/projects.de';
import { ProjectWorkspaceStore } from './ProjectWorkspaceStore';
import { ProjectCatalogSession } from './ProjectCatalogSession';

// These tests exercise catalog session actions and push subscriptions without a rendered form
// or a browser effect scheduler. Native hold interaction is a separate browser check.
vi.mock('@angular/core', async (importOriginal) => {
  const original = await importOriginal<typeof import('@angular/core')>();
  return { ...original, effect: () => ({ destroy: () => undefined }) };
});
vi.mock('@angular/forms/signals', () => ({
  form: () => () => ({ valid: () => false }),
  maxLength: () => undefined,
  pattern: () => undefined,
  required: () => undefined,
}));
vi.mock('@varynth/frontend-core', () => ({
  ServerEventsService: class ServerEventsService {},
  WorkspaceContext: class WorkspaceContext {},
}));

const archived: IProjectSummaryResponse = {
  id: '72105c6d-3f68-4c34-a4d6-e17571f7f801',
  name: 'Archived fixture',
  namespace: 'archived-fixture',
  currentRevision: 7,
  archivedAt: '2026-11-05T12:00:00.000Z',
  createdAt: '2026-11-01T12:00:00.000Z',
  updatedAt: '2026-11-05T12:00:00.000Z',
};
const active: IProjectSummaryResponse = {
  ...archived,
  id: '9c8d5ec0-a219-4a3b-971a-69a94cbdcfa4',
  archivedAt: null,
};
const listResult = (items: IProjectSummaryResponse[]) =>
  of({ success: true as const, status: 200, data: { items } });
const cleanups: (() => void)[] = [];

async function catalog(items: IProjectSummaryResponse[] = [archived, active]) {
  const events = new Subject<unknown>();
  const api = {
    listProjects: vi.fn<ProjectsApiClient['listProjects']>().mockReturnValue(listResult(items)),
    deleteProject: vi.fn<ProjectsApiClient['deleteProject']>(),
    updateProject: vi.fn<ProjectsApiClient['updateProject']>(),
    duplicateProject: vi.fn<ProjectsApiClient['duplicateProject']>(),
  };
  const injector = Injector.create({
    providers: [
      ProjectCatalogSession,
      { provide: ProjectsApiClient, useValue: api },
      {
        provide: ActivatedRoute,
        useValue: { data: of({ create: false }), snapshot: { queryParamMap: { get: () => null } } },
      },
      { provide: Router, useValue: { navigate: vi.fn().mockResolvedValue(true) } },
      { provide: WorkspaceContext, useValue: { select: vi.fn() } },
      { provide: ProjectWorkspaceStore, useValue: { updateWorkingCopy: vi.fn() } },
      {
        provide: ServerEventsService,
        useValue: { events: events.asObservable(), connectionEpoch: signal(0) },
      },
    ],
  });
  const session = injector.get(ProjectCatalogSession);
  cleanups.push(() => {
    session.stop();
    injector.destroy();
    events.complete();
  });
  session.start();
  await session.setFilter('all');
  return { session, api, events };
}

afterEach(() => {
  cleanups.splice(0).forEach((cleanup) => cleanup());
});

describe('ProjectCatalogSession', () => {
  it('refuses permanent deletion of an active project', async () => {
    const { session, api } = await catalog();

    await session.delete(active);

    expect(api.deleteProject).not.toHaveBeenCalled();
    expect(session.projects()).toEqual([archived, active]);
    expect(session.notice()).toBeNull();
  });

  it('deletes the held archived revision and reloads authoritative catalog data', async () => {
    const { session, api } = await catalog();
    api.deleteProject.mockReturnValue(
      of({ success: true, status: 200, data: { id: archived.id, deleted: true } }),
    );
    api.listProjects.mockReturnValue(listResult([active]));

    await session.delete(archived);

    expect(api.deleteProject).toHaveBeenCalledExactlyOnceWith({
      id: archived.id,
      expectedRevision: 7,
    });
    expect(session.projects()).toEqual([active]);
    expect(session.notice()).toBe(projectsLoc.projectDeleted);
    expect(session.deletingId()).toBeNull();
  });

  it('keeps archived records available for deletion in the All filter', async () => {
    const { session, api } = await catalog();

    await session.setFilter('all');

    expect(api.listProjects).toHaveBeenLastCalledWith({ filter: 'all', q: undefined, limit: 100 });
    expect(session.projects()).toContainEqual(archived);
    expect(session.filter()).toBe('all');
  });

  it('excludes restore, duplicate and repeated deletion while a deletion is pending', async () => {
    const { session, api } = await catalog();
    const pending = new Subject<IApiResult<IDeleteProjectResponse>>();
    api.deleteProject.mockReturnValue(pending);
    const deleting = session.delete(archived);

    expect(session.deletingId()).toBe(archived.id);
    expect(session.canMutate()).toBe(false);
    await session.toggleArchive(archived);
    await session.duplicate(active);
    await session.delete(archived);
    expect(api.updateProject).not.toHaveBeenCalled();
    expect(api.duplicateProject).not.toHaveBeenCalled();
    expect(api.deleteProject).toHaveBeenCalledTimes(1);

    pending.next({ success: true, status: 200, data: { id: archived.id, deleted: true } });
    pending.complete();
    await deleting;
    expect(session.canMutate()).toBe(true);
  });

  it('shows a revision conflict and reloads a project restored by another window', async () => {
    const { session, api } = await catalog();
    const restored = { ...archived, currentRevision: 8, archivedAt: null };
    api.deleteProject.mockReturnValue(
      of({
        success: false,
        status: 409,
        problem: { status: 409, title: 'Conflict', detail: 'Stale revision' },
      }),
    );
    api.listProjects.mockReturnValue(listResult([restored, active]));

    await session.delete(archived);

    expect(session.error()).toBe(projectsLoc.deleteConflict);
    expect(session.projects()).toEqual([restored, active]);
    expect(session.notice()).toBeNull();
    await session.delete(archived);
    expect(api.deleteProject).toHaveBeenCalledTimes(1);
  });

  it('keeps the card after a rejected delete and releases the mutation lock', async () => {
    const { session, api } = await catalog();
    api.deleteProject.mockReturnValue(
      of({
        success: false,
        status: 503,
        problem: { status: 503, title: 'Unavailable', detail: 'Retry later' },
      }),
    );

    await session.delete(archived);

    expect(session.projects()).toEqual([archived, active]);
    expect(session.notice()).toBeNull();
    expect(session.error()).toBe(projectsLoc.errorGeneric);
    expect(session.canMutate()).toBe(true);
    expect(session.deletingId()).toBeNull();
  });

  it('does not publish late success or reload after the session stops', async () => {
    const { session, api, events } = await catalog();
    const pending = new Subject<IApiResult<IDeleteProjectResponse>>();
    api.deleteProject.mockReturnValue(pending);
    const deleting = session.delete(archived);
    session.stop();

    pending.next({ success: true, status: 200, data: { id: archived.id, deleted: true } });
    pending.complete();
    await deleting;
    events.next({
      type: 'projects.invalidated',
      projectId: archived.id,
      revision: 7,
      reason: 'deleted',
    });

    expect(api.listProjects).toHaveBeenCalledTimes(1);
    expect(session.notice()).toBeNull();
    expect(session.canMutate()).toBe(false);
  });

  it('runs one explicit reload at a time and reports it as reloading', async () => {
    const { session, api } = await catalog();
    const pending = new Subject<IApiResult<{ items: IProjectSummaryResponse[] }>>();
    api.listProjects.mockReturnValueOnce(pending);

    const reloading = session.reload();
    expect(session.reloading()).toBe(true);
    await session.reload();
    pending.next({ success: true, status: 200, data: { items: [active] } });
    pending.complete();
    await reloading;

    expect(api.listProjects).toHaveBeenCalledTimes(2);
    expect(session.reloading()).toBe(false);
    expect(session.projects()).toEqual([active]);
  });

  it('searches with the query carried by the search event', async () => {
    const { session, api } = await catalog();

    await session.search('copy');

    expect(api.listProjects).toHaveBeenLastCalledWith({ filter: 'all', q: 'copy', limit: 100 });
  });

  it('runs searches typed during a reload once more with the latest query', async () => {
    const { session, api } = await catalog();
    const pending = new Subject<IApiResult<{ items: IProjectSummaryResponse[] }>>();
    api.listProjects.mockReturnValueOnce(pending).mockReturnValue(listResult([active]));

    const first = session.search('c');
    await session.search('co');
    await session.search('copy');
    pending.next({ success: true, status: 200, data: { items: [archived, active] } });
    pending.complete();
    await first;

    expect(api.listProjects).toHaveBeenCalledTimes(3);
    expect(api.listProjects).toHaveBeenNthCalledWith(2, { filter: 'all', q: 'c', limit: 100 });
    expect(api.listProjects).toHaveBeenLastCalledWith({ filter: 'all', q: 'copy', limit: 100 });
    expect(session.projects()).toEqual([active]);
  });

  it('retains one post-commit invalidation while the catalog is already loading', async () => {
    const { session, api, events } = await catalog();
    const pending = new Subject<IApiResult<{ items: IProjectSummaryResponse[] }>>();
    api.listProjects.mockReturnValueOnce(pending).mockReturnValue(listResult([active]));
    const reloading = session.reload();
    events.next({
      type: 'projects.invalidated',
      projectId: archived.id,
      revision: 7,
      reason: 'deleted',
    });
    events.next({
      type: 'projects.invalidated',
      projectId: archived.id,
      revision: 7,
      reason: 'deleted',
    });

    pending.next({ success: true, status: 200, data: { items: [archived, active] } });
    pending.complete();
    await reloading;

    expect(api.listProjects).toHaveBeenCalledTimes(3);
    expect(session.projects()).toEqual([active]);
  });
});
