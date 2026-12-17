import '@angular/compiler';
import { Injector, signal } from '@angular/core';
import { Router } from '@angular/router';
import { ServerEventsService, WorkspaceContext, type IApiResult } from '@varynth/frontend-core';
import { ProjectsApiClient, ProjectWorkspaceStore } from '@varynth/frontend-projects';
import { of, Subject } from 'rxjs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AssistanceApiClient } from '../../api/services/AssistanceApiClient';
import type { IAssistanceResultResponse } from '../../api/models/IAssistanceResultResponse';
import type { IProjectResponse } from '@varynth/frontend-projects';
import type { IAssistantContext } from '../models/IAssistantContext';
import type { IAssistantResult } from '../models/IAssistantResult';
import { AssistantDraftStore } from './AssistantDraftStore';
import { AssistanceConnectionsStore } from './AssistanceConnectionsStore';
import { AssistantSession } from './AssistantSession';

// Exercise the consumer with public store/transport contracts and valid upstream
// invalidations; forms, routing, provider execution and browser effects are separate owners.
vi.mock('@angular/core', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@angular/core')>()),
  effect: () => ({ destroy: () => undefined }),
}));
vi.mock('@varynth/frontend-core', () => ({
  ServerEventsService: class {},
  WorkspaceContext: class {},
}));
vi.mock('@varynth/frontend-projects', () => ({
  ProjectsApiClient: class {},
  ProjectWorkspaceStore: class {},
  isProjectInvalidation: () => true,
  documentDifference: () => [],
}));

const project: IProjectResponse = {
  id: '72105c6d-3f68-4c34-a4d6-e17571f7f801',
  name: 'Archived context',
  namespace: 'archived-context',
  currentRevision: 7,
  archivedAt: '2026-11-05T12:00:00.000Z',
  createdAt: '2026-11-01T12:00:00.000Z',
  updatedAt: '2026-11-05T12:00:00.000Z',
  document: {
    schemaVersion: 1,
    tokenSets: [],
    resolver: { version: '2025.10', resolutionOrder: [] },
    contexts: [{ id: 'default', label: 'Default', inputs: {} }],
    components: [],
    documents: [],
    assetRefs: [],
    sourceRefs: [],
    extensions: {},
  },
};
const context: IAssistantContext = {
  projectId: project.id,
  name: project.name,
  baseRevision: 7,
  source: 'saved',
  initialText: JSON.stringify(project.document),
  workingCopyFingerprint: null,
};
const response: IAssistanceResultResponse = {
  requestId: '14995404-8712-43c8-89d2-2c3a16ccfda0',
  connectionId: 'claude-native',
  expectedRevision: 7,
  explanation: 'Controlled response',
  kind: 'proposal',
  proposal: project.document,
};
const result: IAssistantResult = {
  projectId: project.id,
  baseRevision: 7,
  contextText: context.initialText,
  sourceDocument: project.document,
  response,
};
const deleted = {
  type: 'projects.invalidated',
  projectId: project.id,
  revision: 7,
  reason: 'deleted',
};
const cleanups: (() => void)[] = [];

async function assistant() {
  const events = new Subject<unknown>();
  const currentContext = signal<IAssistantContext | null>(context);
  const currentResult = signal<IAssistantResult | null>(null);
  const stale = signal(false);
  const model = signal({
    projectId: project.id,
    connectionId: 'claude-native',
    model: '',
    prompt: 'Review this controlled context',
    documentText: context.initialText,
  });
  const drafts = {
    model: model.asReadonly(),
    context: currentContext.asReadonly(),
    result: currentResult.asReadonly(),
    stale: stale.asReadonly(),
    form: () => ({ valid: () => true }),
    selectProject: (projectId: string) => model.update((value) => ({ ...value, projectId })),
    setContext: vi.fn((value: IAssistantContext) => {
      currentContext.set(value);
      model.update((previous) => ({
        ...previous,
        projectId: value.projectId,
        documentText: value.initialText,
      }));
      currentResult.set(null);
      stale.set(false);
    }),
    setResult: (value: IAssistantResult | null) => currentResult.set(value),
    markStale: () => stale.set(true),
  };
  const api = {
    requestAssistance: vi.fn<AssistanceApiClient['requestAssistance']>(),
    cancelAssistanceRequest: vi
      .fn<AssistanceApiClient['cancelAssistanceRequest']>()
      .mockReturnValue(of({ success: true, status: 200, data: { cancelled: true } })),
  };
  const projectsApi = {
    getProject: vi
      .fn<ProjectsApiClient['getProject']>()
      .mockReturnValue(of({ success: true, status: 200, data: project })),
    listProjects: vi
      .fn<ProjectsApiClient['listProjects']>()
      .mockReturnValue(of({ success: true, status: 200, data: { items: [] } })),
  };
  const workspace = { current: signal(null), stageProposal: vi.fn() };
  const navigation = { selected: signal(null), select: vi.fn() };
  const router = { navigate: vi.fn().mockResolvedValue(true) };
  const injector = Injector.create({
    providers: [
      AssistantSession,
      { provide: AssistanceApiClient, useValue: api },
      { provide: ProjectsApiClient, useValue: projectsApi },
      {
        provide: AssistanceConnectionsStore,
        useValue: {
          reload: vi.fn().mockResolvedValue(null),
          items: signal([
            {
              id: 'claude-native',
              kind: 'native',
              state: 'connected',
              explain: true,
              proposal: true,
              limitation: null,
              methods: [],
              provider: 'anthropic',
            },
          ]),
        },
      },
      { provide: AssistantDraftStore, useValue: drafts },
      { provide: ProjectWorkspaceStore, useValue: workspace },
      { provide: WorkspaceContext, useValue: navigation },
      { provide: Router, useValue: router },
      {
        provide: ServerEventsService,
        useValue: { events: events.asObservable(), connectionEpoch: signal(0) },
      },
    ],
  });
  const session = injector.get(AssistantSession);
  cleanups.push(() => {
    session.stop();
    injector.destroy();
    events.complete();
  });
  session.start();
  await vi.waitFor(() => expect(session.reloading()).toBe(false));
  // Explicitly loading the saved archived head is an existing supported context path.
  await session.useSavedContext();
  return { session, drafts, api, projectsApi, events, workspace, navigation, router };
}

afterEach(() => cleanups.splice(0).forEach((cleanup) => cleanup()));

describe('AssistantSession', () => {
  it('invalidates a deleted context and proposal even at the same saved revision', async () => {
    const { session, drafts, events, workspace, router } = await assistant();
    drafts.setResult({ ...result, contextText: session.context()!.initialText });
    expect(session.canReview()).toBe(true);

    events.next(deleted);
    await session.reviewResult();

    expect(session.contextChanged()).toBe(true);
    expect(session.result()).toBeNull();
    expect(session.readyToAsk()).toBe(false);
    expect(session.canUseSaved()).toBe(false);
    expect(session.projects()).toEqual([]);
    expect(workspace.stageProposal).not.toHaveBeenCalled();
    expect(router.navigate).not.toHaveBeenCalled();
  });

  it('cancels the active operation and rejects its late successful result after deletion', async () => {
    const { session, api, events, workspace } = await assistant();
    const pending = new Subject<IApiResult<IAssistanceResultResponse>>();
    api.requestAssistance.mockReturnValue(pending);
    const proposing = session.ask('proposal');
    expect(session.busy()).toBe(true);

    events.next(deleted);
    expect(api.cancelAssistanceRequest).toHaveBeenCalledExactlyOnceWith({
      requestId: api.requestAssistance.mock.calls[0]![0].body.requestId,
    });
    pending.next({ success: true, status: 200, data: response });
    pending.complete();
    await proposing;
    await session.reviewResult();

    expect(session.busy()).toBe(false);
    expect(session.result()).toBeNull();
    expect(session.contextChanged()).toBe(true);
    expect(workspace.stageProposal).not.toHaveBeenCalled();
  });

  it('does not accept an already pending saved-context response for the deleted project', async () => {
    const { session, drafts, projectsApi, events, navigation } = await assistant();
    const pending = new Subject<IApiResult<IProjectResponse>>();
    projectsApi.getProject.mockReturnValue(pending);
    drafts.setContext.mockClear();
    navigation.select.mockClear();
    const loading = session.useSavedContext();

    events.next(deleted);
    pending.next({ success: true, status: 200, data: project });
    pending.complete();
    await loading;

    expect(drafts.setContext).not.toHaveBeenCalled();
    expect(navigation.select).not.toHaveBeenCalled();
    expect(session.contextChanged()).toBe(true);
  });

  it('does not reinsert the deleted project from a pending catalog or head response', async () => {
    const { session, projectsApi, events } = await assistant();
    const pending = new Subject<IApiResult<{ items: IProjectResponse[] }>>();
    projectsApi.listProjects.mockReturnValue(pending);
    const reloading = session.reload();

    events.next(deleted);
    pending.next({
      success: true,
      status: 200,
      data: { items: [{ ...project, currentRevision: 6, archivedAt: null }] },
    });
    pending.complete();
    await reloading;

    expect(session.projects()).toEqual([]);
    expect(session.contextChanged()).toBe(true);
  });

  it('retains the previous greater-revision rule for ordinary project invalidations', async () => {
    const { session, drafts, events, api } = await assistant();
    drafts.setResult({ ...result, contextText: session.context()!.initialText });

    events.next({ ...deleted, reason: 'metadata' });
    expect(session.contextChanged()).toBe(false);
    expect(session.canReview()).toBe(true);
    events.next({ ...deleted, reason: 'metadata', revision: 8 });

    expect(session.contextChanged()).toBe(true);
    expect(session.canReview()).toBe(false);
    expect(session.result()).not.toBeNull();
    expect(api.cancelAssistanceRequest).not.toHaveBeenCalled();
  });
});
