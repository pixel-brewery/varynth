import '@angular/compiler';
import { Injector, signal } from '@angular/core';
import { ServerEventsService, type IApiResult } from '@varynth/frontend-core';
import { of, Subject } from 'rxjs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ProjectsApiClient } from '../../api/services/ProjectsApiClient';
import type { IProjectFolderResponse } from '../../api/models/IProjectFolderResponse';
import { ProjectFolderPicker } from '../browser/ProjectFolderPicker';
import { projectsLoc } from '../loc/projects.de';
import { ProjectFolderPresenter } from './ProjectFolderPresenter';

vi.mock('@angular/core', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@angular/core')>()),
  effect: () => ({ destroy: () => undefined }),
}));
vi.mock('@varynth/frontend-core', () => ({ ServerEventsService: class {}, toApiFailure: vi.fn() }));

const bound: IProjectFolderResponse = {
  projectId: '72105c6d-3f68-4c34-a4d6-e17571f7f801',
  state: 'synced',
  path: '/fixture/repository/design-system',
  currentRevision: 7,
  syncedRevision: 7,
  error: null,
};
const cleanups: (() => void)[] = [];

async function folders(available = true) {
  const events = new Subject<unknown>();
  let saved = structuredClone(bound);
  const api = {
    getProjectFolder: vi
      .fn<ProjectsApiClient['getProjectFolder']>()
      .mockImplementation(() => of({ success: true, status: 200, data: structuredClone(saved) })),
    syncProjectFolder: vi
      .fn<ProjectsApiClient['syncProjectFolder']>()
      .mockImplementation(() => of({ success: true, status: 200, data: structuredClone(saved) })),
    detachProjectFolder: vi
      .fn<ProjectsApiClient['detachProjectFolder']>()
      .mockImplementation(() => {
        saved = { ...saved, path: null, syncedRevision: null, state: 'unbound' };
        return of({ success: true, status: 200, data: structuredClone(saved) });
      }),
  };
  const picker = {
    available,
    choose: vi.fn<ProjectFolderPicker['choose']>().mockResolvedValue({ cancelled: false }),
  };
  const injector = Injector.create({
    providers: [
      ProjectFolderPresenter,
      { provide: ProjectsApiClient, useValue: api },
      { provide: ProjectFolderPicker, useValue: picker },
      {
        provide: ServerEventsService,
        useValue: { events: events.asObservable(), connectionEpoch: signal(0) },
      },
    ],
  });
  const presenter = injector.get(ProjectFolderPresenter);
  cleanups.push(() => {
    presenter.dispose();
    injector.destroy();
    events.complete();
  });
  presenter.initialize();
  presenter.setContext({ projectId: bound.projectId, revision: 7, active: true });
  presenter.refresh.execute();
  await vi.waitFor(() => expect(presenter.refresh.isExecuting()).toBe(false));
  return {
    presenter,
    api,
    picker,
    events,
    setSaved: (value: IProjectFolderResponse) => {
      saved = value;
    },
  };
}
afterEach(() => cleanups.splice(0).forEach((cleanup) => cleanup()));

describe('ProjectFolderPresenter', () => {
  it('allows a browser to inspect and sync a known binding without opening a native chooser', async () => {
    const { presenter, api, picker } = await folders(false);

    expect(presenter.status()?.path).toBe(bound.path);
    expect(presenter.choose.canExecute()).toBe(false);
    presenter.choose.execute();
    await vi.waitFor(() => expect(presenter.choose.isExecuting()).toBe(false));
    presenter.sync.execute();
    await vi.waitFor(() => expect(presenter.sync.isExecuting()).toBe(false));

    expect(picker.choose).not.toHaveBeenCalled();
    expect(api.syncProjectFolder).toHaveBeenCalledExactlyOnceWith({
      id: bound.projectId,
      body: { expectedRevision: 7 },
    });
  });

  it('does not bind, sync or reload after the native chooser is cancelled', async () => {
    const { presenter, api, picker } = await folders();
    picker.choose.mockResolvedValue({ cancelled: true });

    presenter.choose.execute();
    await vi.waitFor(() => expect(presenter.choose.isExecuting()).toBe(false));

    expect(picker.choose).toHaveBeenCalledExactlyOnceWith(bound.projectId, 7);
    expect(api.getProjectFolder).toHaveBeenCalledTimes(1);
    expect(api.syncProjectFolder).not.toHaveBeenCalled();
    expect(api.detachProjectFolder).not.toHaveBeenCalled();
    expect(presenter.notice()).toBeNull();
    expect(presenter.status()).toEqual(bound);
  });

  it('uses the authoritative saved head rather than a local draft revision for sync', async () => {
    const { presenter, api, setSaved } = await folders();
    setSaved({ ...bound, currentRevision: 8, syncedRevision: 7, state: 'pending' });
    presenter.refresh.execute();
    await vi.waitFor(() => expect(presenter.refresh.isExecuting()).toBe(false));
    setSaved({
      ...bound,
      currentRevision: 8,
      syncedRevision: 7,
      state: 'error',
      error: { code: 'FOLDER_UNAVAILABLE', message: 'Controlled backend text' },
    });
    presenter.refresh.execute();
    await vi.waitFor(() => expect(presenter.refresh.isExecuting()).toBe(false));

    presenter.sync.execute();
    await vi.waitFor(() => expect(presenter.sync.isExecuting()).toBe(false));

    expect(api.syncProjectFolder).toHaveBeenCalledExactlyOnceWith({
      id: bound.projectId,
      body: { expectedRevision: 8 },
    });
  });

  it('keeps an external-file conflict visible after refreshing the persisted status', async () => {
    const { presenter, api, setSaved } = await folders();
    setSaved({
      ...bound,
      state: 'conflict',
      error: { code: 'FOLDER_CONFLICT', message: 'Private backend output is not UI copy.' },
    });
    api.syncProjectFolder.mockReturnValue(
      of({
        success: false,
        status: 409,
        problem: {
          status: 409,
          code: 'FOLDER_CONFLICT',
          title: 'Conflict',
          detail: 'Private output',
        },
      }),
    );

    presenter.sync.execute();
    await vi.waitFor(() => expect(presenter.sync.isExecuting()).toBe(false));

    expect(presenter.status()?.state).toBe('conflict');
    expect(presenter.error()).toBe(projectsLoc.folderConflictHint);
    expect(presenter.persistedError()).toBe(projectsLoc.folderConflictHint);
    expect(presenter.notice()).toBeNull();
  });

  it('allows an explicit pending-write retry to resume the journal at the current saved revision', async () => {
    const { presenter, api, setSaved } = await folders();
    setSaved({ ...bound, currentRevision: 8, state: 'pending' });
    presenter.refresh.execute();
    await vi.waitFor(() => expect(presenter.refresh.isExecuting()).toBe(false));
    expect(presenter.sync.canExecute()).toBe(true);
    setSaved({ ...bound, currentRevision: 8, syncedRevision: 8 });
    presenter.sync.execute();
    await vi.waitFor(() => expect(presenter.sync.isExecuting()).toBe(false));
    expect(api.syncProjectFolder).toHaveBeenCalledExactlyOnceWith({
      id: bound.projectId,
      body: { expectedRevision: 8 },
    });
    expect(presenter.status()).toMatchObject({ state: 'synced', syncedRevision: 8 });
  });

  it('detaches via the real API and reports that projected files remain', async () => {
    const { presenter, api } = await folders();

    presenter.detach.execute();
    await vi.waitFor(() => expect(presenter.detach.isExecuting()).toBe(false));

    expect(api.detachProjectFolder).toHaveBeenCalledExactlyOnceWith({ id: bound.projectId });
    expect(presenter.status()).toMatchObject({ state: 'unbound', path: null });
    expect(presenter.notice()).toBe(projectsLoc.folderDetached);
    expect(presenter.sync.canExecute()).toBe(false);
  });

  it('refreshes same-revision folder events and coalesces an invalidation received during loading', async () => {
    const { presenter, api, events, setSaved } = await folders();
    const pending = new Subject<IApiResult<IProjectFolderResponse>>();
    api.getProjectFolder.mockReturnValueOnce(pending);
    presenter.refresh.execute();
    setSaved({
      ...bound,
      state: 'conflict',
      error: { code: 'FOLDER_CONFLICT', message: 'Controlled conflict' },
    });
    events.next({
      type: 'projects.invalidated',
      projectId: bound.projectId,
      revision: 7,
      reason: 'folder',
    });
    pending.next({ success: true, status: 200, data: bound });
    pending.complete();
    await vi.waitFor(() => expect(presenter.refresh.isExecuting()).toBe(false));

    expect(api.getProjectFolder).toHaveBeenCalledTimes(3);
    expect(presenter.status()?.state).toBe('conflict');
  });

  it('rejects an old project response and loads the newly selected project instead', async () => {
    const { presenter, api, setSaved } = await folders();
    const pending = new Subject<IApiResult<IProjectFolderResponse>>();
    api.getProjectFolder.mockReturnValueOnce(pending);
    presenter.refresh.execute();
    const next = {
      ...bound,
      projectId: '9c8d5ec0-a219-4a3b-971a-69a94cbdcfa4',
      path: '/fixture/other/design-system',
    };
    presenter.setContext({ projectId: next.projectId, revision: 7, active: true });
    setSaved(next);
    pending.next({ success: true, status: 200, data: bound });
    pending.complete();
    await vi.waitFor(() => expect(presenter.refresh.isExecuting()).toBe(false));

    expect(presenter.status()?.projectId).toBe(next.projectId);
    expect(presenter.status()?.path).toBe(next.path);
  });

  it('does not publish a late native result after the project is deleted', async () => {
    const { presenter, api, picker, events } = await folders();
    let finish!: (value: { cancelled: boolean }) => void;
    picker.choose.mockReturnValue(
      new Promise((resolve) => {
        finish = resolve;
      }),
    );
    presenter.choose.execute();
    events.next({
      type: 'projects.invalidated',
      projectId: bound.projectId,
      revision: 7,
      reason: 'deleted',
    });
    finish({ cancelled: false });
    await vi.waitFor(() => expect(presenter.choose.isExecuting()).toBe(false));

    expect(presenter.status()).toBeNull();
    expect(presenter.notice()).toBeNull();
    expect(api.getProjectFolder).toHaveBeenCalledTimes(1);
  });
});
