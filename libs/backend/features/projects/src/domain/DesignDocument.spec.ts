import { describe, expect, it } from 'vitest';
import {
  assertSafeJson,
  assertSafePath,
  createEmptyDocument,
  parseDesignDocument,
  remapBlobReferences,
  SnapshotSchema,
} from './DesignDocument.js';

describe('DesignDocument', () => {
  it('creates independent empty projects with actual resolver contexts', () => {
    const first = createEmptyDocument();
    const second = createEmptyDocument();
    first.tokenSets[0]!.document['example'] = { $type: 'number', $value: 4 };
    expect(second.tokenSets[0]!.document).toEqual({});
    expect(first.resolver['version']).toBe('2025.10');
    expect(first.contexts.map((context) => context.inputs)).toEqual([
      { theme: 'light' },
      { theme: 'dark' },
    ]);
  });

  it('preserves unknown token, resolver and package extensions', () => {
    const input = createEmptyDocument();
    input.tokenSets[0]!.document = { $extensions: { 'org.example': { custom: [1, true, null] } } };
    input.resolver['$extensions'] = { 'org.example': { version: 9 } };
    input.extensions['org.example'] = { note: 'keep' };
    expect(parseDesignDocument(input)).toEqual(input);
  });

  it('rejects unsupported document versions and duplicate source paths', () => {
    expect(() => parseDesignDocument({ ...createEmptyDocument(), schemaVersion: 2 })).toThrow();
    const duplicate = createEmptyDocument();
    duplicate.tokenSets.push({ ...duplicate.tokenSets[0]!, id: 'another' });
    expect(SnapshotSchema.safeParse(duplicate).success).toBe(false);
  });

  it('rejects functions, Dates, cycles and prototype-changing keys', () => {
    for (const invalid of [
      new Date(),
      () => 1,
      Number.NaN,
      JSON.parse('{"__proto__":{"polluted":true}}'),
    ]) {
      expect(() => assertSafeJson(invalid)).toThrow();
    }
    const cyclic: Record<string, unknown> = {};
    cyclic['self'] = cyclic;
    expect(() => assertSafeJson(cyclic)).toThrow();
    let accessed = false;
    const accessor = Object.defineProperty({}, 'value', {
      enumerable: true,
      get: () => {
        accessed = true;
        return 1;
      },
    });
    expect(() => assertSafeJson(accessor)).toThrow();
    expect(accessed).toBe(false);
  });

  it.each([
    '../escape',
    '/absolute',
    'C:/private',
    'a\\b',
    'a/%2e%2e/b',
    'a%2fb',
    '__proto__/value',
  ])('rejects unsafe package path %s', (path) => {
    expect(() => assertSafePath(path)).toThrow();
  });

  it('requires explicit replacement identities when copying file references', () => {
    const input = createEmptyDocument();
    const oldId = '9b9956e2-4d62-4ed6-afd7-c5d915867f03';
    const newId = '8a893549-07bf-43aa-a1f0-4bca88ccb089';
    input.assetRefs = [
      { id: oldId, path: 'logo.svg', sha256: 'a'.repeat(64), mediaType: 'image/svg+xml' },
    ];
    expect(() => remapBlobReferences(input, { assets: {}, sources: {} })).toThrow();
    const copied = remapBlobReferences(input, { assets: { [oldId]: newId }, sources: {} });
    expect(copied.assetRefs[0]!.id).toBe(newId);
    expect(input.assetRefs[0]!.id).toBe(oldId);
  });
});
