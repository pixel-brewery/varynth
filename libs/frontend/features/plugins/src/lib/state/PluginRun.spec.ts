import '@angular/compiler';
import { Injector, signal, type WritableSignal } from '@angular/core';
import { Router } from '@angular/router';
import { FILE_DOWNLOADER } from '@pixel-brewery/ngpel-core/browser';
import { ServerEventsService, type IApiFailure, type IApiResult } from '@varynth/frontend-core';
import {
  ProjectsApiClient,
  ProjectWorkspaceStore,
  type IProjectSummaryResponse,
} from '@varynth/frontend-projects';
import { of, Subject } from 'rxjs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { IPluginSourceResponse } from '../../api/models/IPluginSourceResponse';
import type { IPluginSummaryResponse } from '../../api/models/IPluginSummaryResponse';
import { PluginsApiClient } from '../../api/services/PluginsApiClient';
import { PluginExecutionPort } from '../browser/PluginExecutionPort';
import { PluginFiles } from '../browser/PluginFiles';
import { pluginsLoc } from '../loc/plugins.de';
import { PluginCatalog } from './PluginCatalog';
import { PluginRun } from './PluginRun';

vi.mock('@angular/core', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@angular/core')>()),
  effect: () => ({ destroy: () => undefined }),
}));
// The Command test supplies a valid selection without bootstrapping Angular's renderer scheduler.
vi.mock('@angular/forms/signals', () => ({
  form: (model: WritableSignal<{ projectId?: string }>) =>
    Object.assign(() => ({ valid: () => true }), {
      projectId: () => ({
        value: {
          set: (projectId: string) => model.update((selection) => ({ ...selection, projectId })),
        },
      }),
    }),
  required: () => undefined,
}));
vi.mock('@varynth/frontend-core', () => ({
  ServerEventsService: class {},
  toApiFailure: vi.fn(),
}));
vi.mock('@varynth/frontend-projects', () => ({
  ProjectsApiClient: class {},
  ProjectWorkspaceStore: class {},
  documentDifference: () => [],
}));

const date = '2026-11-05T12:00:00.000Z';
const project: IProjectSummaryResponse = {
  id: '72105c6d-3f68-4c34-a4d6-e17571f7f801',
  name: 'Controlled project',
  namespace: 'controlled',
  currentRevision: 1,
  archivedAt: null,
  createdAt: date,
  updatedAt: date,
};
const plugin: IPluginSummaryResponse = {
  id: '14995404-8712-43c8-89d2-2c3a16ccfda0',
  enabled: true,
  fingerprint: 'controlled-fingerprint',
  manifest: {
    apiVersion: 1,
    id: 'example.check',
    version: '1.0.0',
    name: 'Controlled check',
    description: 'Fixture',
    kind: 'check',
    permissions: ['project:read', 'diagnostics:write'],
  },
  createdAt: date,
  updatedAt: date,
  removedAt: null,
};
const failure: IApiFailure = {
  success: false,
  status: 503,
  problem: { status: 503, title: 'Controlled transport failure', detail: 'Unreachable list' },
};
const cleanups: (() => void)[] = [];

async function plugins() {
  const api = {
    listLocalPlugins: vi
      .fn<PluginsApiClient['listLocalPlugins']>()
      .mockReturnValue(of({ success: true, status: 200, data: { items: [plugin] } })),
    getLocalPluginSource: vi.fn<PluginsApiClient['getLocalPluginSource']>(),
  };
  const projectsApi = {
    listProjects: vi
      .fn<ProjectsApiClient['listProjects']>()
      .mockReturnValue(of({ success: true, status: 200, data: { items: [project] } })),
  };
  const runner = { supported: true, run: vi.fn<PluginExecutionPort['run']>() };
  const events = new Subject<unknown>();
  const injector = Injector.create({
    providers: [
      PluginCatalog,
      PluginRun,
      { provide: PluginsApiClient, useValue: api },
      { provide: ProjectsApiClient, useValue: projectsApi },
      { provide: ProjectWorkspaceStore, useValue: { current: signal(null) } },
      {
        provide: ServerEventsService,
        useValue: { events: events.asObservable(), connectionEpoch: signal(0) },
      },
      { provide: PluginExecutionPort, useValue: runner },
      { provide: PluginFiles, useValue: {} },
      { provide: FILE_DOWNLOADER, useValue: { downloadBlobAs: vi.fn() } },
      { provide: Router, useValue: {} },
    ],
  });
  const catalog = injector.get(PluginCatalog);
  const run = injector.get(PluginRun);
  cleanups.push(() => {
    catalog.stop();
    injector.destroy();
    events.complete();
  });
  catalog.start();
  catalog.reload();
  await vi.waitFor(() => expect(catalog.reloading()).toBe(false));
  run.choosePlugin(plugin.id);
  run.selectionForm.projectId().value.set(project.id);
  return { catalog, run, api, projectsApi, runner };
}

afterEach(() => cleanups.splice(0).forEach((cleanup) => cleanup()));

describe('PluginRun feedback', () => {
  it('keeps a selected project visible but blocks execution until its failed list reload recovers', async () => {
    const { catalog, run, api, projectsApi } = await plugins();
    expect(run.canRun()).toBe(true);
    projectsApi.listProjects.mockReturnValueOnce(of(failure));

    catalog.reload();
    await vi.waitFor(() => expect(catalog.reloading()).toBe(false));
    void run.run();

    expect(catalog.projectListFailed()).toBe(true);
    expect(catalog.packageListFailed()).toBe(false);
    expect(catalog.projects()).toEqual([{ id: project.id, label: project.name }]);
    expect(api.getLocalPluginSource).not.toHaveBeenCalled();

    catalog.reload();
    await vi.waitFor(() => expect(catalog.reloading()).toBe(false));
    expect(catalog.projectListFailed()).toBe(false);
    expect(run.canRun()).toBe(true);
  });

  it('surfaces an explicit cancellation as information and ignores a late source response', async () => {
    const { catalog, run, api, runner } = await plugins();
    const pending = new Subject<IApiResult<IPluginSourceResponse>>();
    api.getLocalPluginSource.mockReturnValueOnce(pending);
    const running = run.run();
    expect(run.running()).toBe(true);

    run.cancel();
    pending.next({
      success: true,
      status: 200,
      data: {
        fingerprint: plugin.fingerprint,
        package: { schemaVersion: 1, manifest: plugin.manifest, source: '' },
      },
    });
    pending.complete();
    await running;

    expect(catalog.notice()).toBe(pluginsLoc.cancelled);
    expect(catalog.error()).toBeNull();
    expect(run.result()).toBeNull();
    expect(runner.run).not.toHaveBeenCalled();
  });
});
