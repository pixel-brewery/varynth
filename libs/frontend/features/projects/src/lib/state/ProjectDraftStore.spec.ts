import { describe, expect, it } from 'vitest';
import { ProjectDraftStore } from './ProjectDraftStore';
import type { IDesignDocument } from '../../api/models/IDesignDocument';

describe('ProjectDraftStore', () => {
  it('isolates projects and contexts while retaining the original expected revision', () => {
    const store = new ProjectDraftStore();
    const light = store.tokenKey('one', 'light', 'base', 'color.primary');
    const dark = store.tokenKey('one', 'dark', 'base', 'color.primary');
    const other = store.tokenKey('two', 'light', 'base', 'color.primary');
    store.setToken(light, {
      projectId: 'one',
      contextId: 'light',
      setId: 'base',
      path: 'color.primary',
      baseRevision: 4,
      valueText: '#112233',
    });
    store.setToken(dark, {
      projectId: 'one',
      contextId: 'dark',
      setId: 'base',
      path: 'color.primary',
      baseRevision: 5,
      valueText: '#aabbcc',
    });
    store.setToken(other, {
      projectId: 'two',
      contextId: 'light',
      setId: 'base',
      path: 'color.primary',
      baseRevision: 1,
      valueText: '#ffffff',
    });

    expect(store.getToken(light)).toMatchObject({ baseRevision: 4, valueText: '#112233' });
    expect(store.getToken(dark)).toMatchObject({ baseRevision: 5, valueText: '#aabbcc' });
    store.discard('one');
    expect(store.hasDraft('one')).toBe(false);
    expect(store.getToken(other)?.valueText).toBe('#ffffff');
  });

  it('retains text and file previews through navigation until an explicit discard', () => {
    const store = new ProjectDraftStore();
    store.setText('one', 'document:introduction', { baseRevision: 7, text: '# Unsaved' });
    store.setImport('one', {
      format: 'dtcg',
      files: [{ path: 'tokens.json', base64: 'e30=' }],
      baseRevision: 7,
      preview: null,
    });

    expect(store.getText('one', 'document:introduction')).toEqual({
      baseRevision: 7,
      text: '# Unsaved',
    });
    expect(store.getImport('one')?.files[0]?.path).toBe('tokens.json');
    expect(store.hasDraft('one')).toBe(true);
    store.discard('one');
    expect(store.getImport('one')).toBeUndefined();
    expect(store.getText('one', 'document:introduction')).toBeUndefined();
  });

  it('clears only represented captured edits after a commit and preserves newer or unrelated drafts', async () => {
    const store = new ProjectDraftStore();
    const included = store.tokenKey('one', 'light', 'base', 'size');
    const omitted = store.tokenKey('one', 'dark', 'base', 'size');
    const updated = store.tokenKey('one', 'light', 'base', 'count');
    store.setToken(included, {
      projectId: 'one',
      contextId: 'light',
      setId: 'base',
      path: 'size',
      baseRevision: 7,
      valueText: '16',
    });
    store.setToken(omitted, {
      projectId: 'one',
      contextId: 'dark',
      setId: 'base',
      path: 'size',
      baseRevision: 7,
      valueText: '24',
    });
    store.setToken(updated, {
      projectId: 'one',
      contextId: 'light',
      setId: 'base',
      path: 'count',
      baseRevision: 7,
      valueText: '1',
    });
    store.setText('one', 'document:included', { baseRevision: 7, text: '# Included' });
    store.setText('one', 'document:omitted', { baseRevision: 7, text: '# Not in proposal' });
    store.setText('one', 'document:updated', { baseRevision: 7, text: '# Initial draft' });
    store.setText('one', 'metadata:name', { baseRevision: 7, text: 'Keep this rename' });
    store.setText('one', 'checkpoint:message', { baseRevision: 7, text: 'Keep this checkpoint' });
    const captured = store.capture('one');
    const committed: IDesignDocument = {
      schemaVersion: 1,
      tokenSets: [
        {
          id: 'base',
          name: 'Base',
          path: 'base.tokens.json',
          document: {
            size: { $type: 'number', $value: 16 },
            count: { $type: 'number', $value: 1 },
          },
        },
      ],
      resolver: { version: '2025.10', resolutionOrder: [] },
      contexts: [{ id: 'light', label: 'Light', inputs: {} }],
      components: [],
      documents: [
        { id: 'included', title: 'Included', markdown: '# Included' },
        { id: 'omitted', title: 'Omitted', markdown: '# Saved text' },
        { id: 'updated', title: 'Updated', markdown: '# Initial draft' },
      ],
      assetRefs: [],
      sourceRefs: [],
      extensions: {},
    };
    const response = Promise.resolve(committed);
    store.setToken(updated, {
      projectId: 'one',
      contextId: 'light',
      setId: 'base',
      path: 'count',
      baseRevision: 8,
      valueText: '2',
    });
    store.setText('one', 'document:updated', { baseRevision: 8, text: '# Edited while saving' });
    store.setImport('one', {
      format: 'dtcg',
      files: [{ path: 'later.json', base64: 'e30=' }],
      baseRevision: 7,
      preview: null,
    });

    store.clearCommitted('one', captured, await response);

    expect(store.getToken(included)).toBeUndefined();
    expect(store.getText('one', 'document:included')).toBeUndefined();
    expect(store.getToken(omitted)?.valueText).toBe('24');
    expect(store.getToken(updated)).toMatchObject({ baseRevision: 8, valueText: '2' });
    expect(store.getText('one', 'document:omitted')?.text).toBe('# Not in proposal');
    expect(store.getText('one', 'document:updated')?.text).toBe('# Edited while saving');
    expect(store.getText('one', 'metadata:name')?.text).toBe('Keep this rename');
    expect(store.getText('one', 'checkpoint:message')?.text).toBe('Keep this checkpoint');
    expect(store.getImport('one')?.files[0]?.path).toBe('later.json');
  });

  it('does not change the draft fingerprint for repeated hydration of the same values', () => {
    const store = new ProjectDraftStore();
    const key = store.tokenKey('one', 'light', 'base', 'size');
    const token = {
      projectId: 'one',
      contextId: 'light',
      setId: 'base',
      path: 'size',
      baseRevision: 7,
      valueText: '16',
    };
    store.setToken(key, token);
    store.setText('one', 'metadata:name', { baseRevision: 7, text: 'Draft' });
    const version = store.fingerprint('one');

    store.setToken(key, { ...token });
    store.setText('one', 'metadata:name', { baseRevision: 7, text: 'Draft' });
    store.setText('one', 'missing', null);
    store.setImport('one', null);

    expect(store.fingerprint('one')).toBe(version);
  });
});
