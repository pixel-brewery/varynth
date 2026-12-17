import '@angular/compiler';
import { DestroyRef, Injector } from '@angular/core';
import { ServerEventsService } from '@varynth/frontend-core';
import { Subject } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import type { IDesignDocument } from '../../api/models/IDesignDocument';
import { ProjectWorkspaceStore } from './ProjectWorkspaceStore';
import { ProjectDraftStore } from './ProjectDraftStore';

vi.mock('@varynth/frontend-core', () => ({ ServerEventsService: class ServerEventsService {} }));

const document = (): IDesignDocument => ({
  schemaVersion: 1,
  tokenSets: [],
  resolver: { version: '2025.10', resolutionOrder: [] },
  contexts: [{ id: 'default', label: 'Default', inputs: {} }],
  components: [],
  documents: [],
  assetRefs: [],
  sourceRefs: [],
  extensions: {},
});

describe('ProjectWorkspaceStore', () => {
  it('forgets a deleted project at its last saved revision while preserving other project drafts', () => {
    const events = new Subject<unknown>();
    const injector = Injector.create({
      providers: [
        ProjectWorkspaceStore,
        ProjectDraftStore,
        { provide: ServerEventsService, useValue: { events: events.asObservable() } },
        { provide: DestroyRef, useValue: { onDestroy: () => () => undefined } },
      ],
    });
    const store = injector.get(ProjectWorkspaceStore);
    const drafts = injector.get(ProjectDraftStore);
    store.updateWorkingCopy({
      projectId: 'one',
      name: 'One',
      baseRevision: 3,
      document: document(),
      hasDrafts: true,
      stale: false,
      invalidDrafts: false,
      pendingImport: false,
    });
    store.stageProposal({
      projectId: 'one',
      baseRevision: 3,
      document: document(),
      message: 'Proposed change',
    });
    drafts.setText('one', 'metadata:name', { baseRevision: 3, text: 'Unsaved rename' });
    drafts.setImport('one', {
      format: 'dtcg',
      files: [{ path: 'tokens.json', base64: 'e30=' }],
      baseRevision: 3,
      preview: null,
    });
    drafts.setText('other', 'metadata:name', { baseRevision: 1, text: 'Keep this' });

    events.next({ type: 'projects.invalidated', projectId: 'one', revision: 3, reason: 'deleted' });

    expect(store.current()).toBeNull();
    expect(store.proposalFor('one')).toBeNull();
    expect(drafts.hasDraft('one')).toBe(false);
    expect(drafts.hasDraft('other')).toBe(true);
    expect(() =>
      store.stageProposal({
        projectId: 'one',
        baseRevision: 3,
        document: document(),
        message: 'Late proposal',
      }),
    ).toThrow('PROJECT_CONTEXT_CHANGED');
    store.updateWorkingCopy({
      projectId: 'one',
      name: 'One',
      baseRevision: 3,
      document: document(),
      hasDrafts: false,
      stale: false,
      invalidDrafts: false,
      pendingImport: false,
    });
    expect(store.current()).toBeNull();
    injector.destroy();
  });

  it('stages a cloned review without applying it and rejects invalidated context', () => {
    const events = new Subject<unknown>();
    const injector = Injector.create({
      providers: [
        ProjectWorkspaceStore,
        ProjectDraftStore,
        { provide: ServerEventsService, useValue: { events: events.asObservable() } },
        { provide: DestroyRef, useValue: { onDestroy: () => () => undefined } },
      ],
    });
    const store = injector.get(ProjectWorkspaceStore);
    store.updateWorkingCopy({
      projectId: 'one',
      name: 'One',
      baseRevision: 3,
      document: document(),
      hasDrafts: false,
      stale: false,
      invalidDrafts: false,
      pendingImport: false,
    });
    const proposal = {
      projectId: 'one',
      baseRevision: 3,
      document: document(),
      message: 'Review this.',
    };
    proposal.document.documents.push({
      id: 'intro',
      title: 'Introduction',
      markdown: '# Proposal',
    });
    store.stageProposal(proposal);
    proposal.document.documents[0]!.markdown = '# Mutated outside';

    expect(store.current()?.document.documents).toHaveLength(0);
    expect(store.proposalFor('one')?.document.documents[0]?.markdown).toBe('# Proposal');
    events.next({ type: 'projects.invalidated', projectId: 'one', revision: 4 });
    expect(store.current()?.stale).toBe(true);
    expect(() => store.stageProposal(proposal)).toThrow('PROJECT_CONTEXT_CHANGED');
    injector.destroy();
  });

  it('invalidates review when metadata or files change without changing the document', () => {
    const events = new Subject<unknown>();
    const injector = Injector.create({
      providers: [
        ProjectWorkspaceStore,
        ProjectDraftStore,
        { provide: ServerEventsService, useValue: { events: events.asObservable() } },
        { provide: DestroyRef, useValue: { onDestroy: () => () => undefined } },
      ],
    });
    const store = injector.get(ProjectWorkspaceStore);
    const drafts = injector.get(ProjectDraftStore);
    store.updateWorkingCopy({
      projectId: 'one',
      name: 'One',
      baseRevision: 3,
      document: document(),
      hasDrafts: false,
      stale: false,
      invalidDrafts: false,
      pendingImport: false,
    });
    const proposal = {
      projectId: 'one',
      baseRevision: 3,
      document: document(),
      message: 'Review this.',
    };
    store.stageProposal(proposal);
    expect(store.proposalMatchesWorkingCopy('one')).toBe(true);

    drafts.setText('one', 'metadata:name', { baseRevision: 3, text: 'Unsaved rename' });
    expect(store.proposalMatchesWorkingCopy('one')).toBe(false);
    store.stageProposal(proposal);
    expect(store.proposalMatchesWorkingCopy('one')).toBe(true);
    drafts.setImport('one', {
      format: 'dtcg',
      files: [{ path: 'tokens.json', base64: 'e30=' }],
      baseRevision: 3,
      preview: null,
    });
    expect(store.proposalMatchesWorkingCopy('one')).toBe(false);
    expect(store.current()?.document).toEqual(document());
    injector.destroy();
  });
});
