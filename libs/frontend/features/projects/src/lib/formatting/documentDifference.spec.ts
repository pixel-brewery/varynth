import { describe, expect, it } from 'vitest';
import type { IDesignDocument } from '../../api/models/IDesignDocument';
import { documentDifference } from './documentDifference';

const fixture = (): IDesignDocument => ({
  schemaVersion: 1,
  tokenSets: [
    {
      id: 'base',
      name: 'Base',
      path: 'tokens.json',
      document: { primary: { $type: 'number', $value: 1 } },
    },
  ],
  resolver: { version: '2025.10', resolutionOrder: [] },
  contexts: [{ id: 'default', label: 'Default', inputs: {} }],
  components: [],
  documents: [],
  assetRefs: [],
  sourceRefs: [],
  extensions: {},
});

describe('documentDifference', () => {
  it('matches collection identity and reports changed token leaves instead of whole arrays', () => {
    const before = fixture();
    const after = fixture();
    after.tokenSets[0]!.document['primary'] = { $type: 'number', $value: 2 };
    const result = documentDifference(before, after);
    expect([...result]).toMatchObject([
      { path: 'tokenSets[base].document.primary.$value', before: 1, after: 2 },
    ]);
    expect(result.changeCount).toBe(1);
    expect(result.truncated).toBe(false);
  });

  it('keeps exact change counts while bounding rows and long document values', () => {
    const before = fixture();
    const after = fixture();
    before.tokenSets[0]!.document = Object.fromEntries(
      Array.from({ length: 250 }, (_, index) => [`token-${index}`, { $type: 'number', $value: 0 }]),
    );
    after.tokenSets[0]!.document = Object.fromEntries(
      Array.from({ length: 250 }, (_, index) => [`token-${index}`, { $type: 'number', $value: 1 }]),
    );
    const result = documentDifference(before, after);
    expect(result).toHaveLength(200);
    expect(result.changeCount).toBe(250);
    expect(result.truncated).toBe(true);
    const textBefore = fixture();
    const textAfter = fixture();
    textAfter.documents = [
      { id: 'intro', title: 'Introduction', markdown: 'Long content '.repeat(1000) },
    ];
    const text = documentDifference(textBefore, textAfter).find((entry) =>
      entry.path.endsWith('.markdown'),
    );
    expect(typeof text?.after).toBe('string');
    expect(String(text?.after).length).toBeLessThanOrEqual(1000);
    expect(String(text?.after)).toContain('Wert gekürzt');
  });

  it('ignores storage-only file identity changes while retaining file content differences', () => {
    const before = fixture();
    const after = fixture();
    before.assetRefs = [
      { id: 'old', path: 'logo.png', mediaType: 'image/png', sha256: 'a'.repeat(64) },
    ];
    after.assetRefs = [{ ...before.assetRefs[0]!, id: 'new' }];
    expect(documentDifference(before, after).changeCount).toBe(0);
    after.assetRefs[0]!.sha256 = 'b'.repeat(64);
    expect(documentDifference(before, after).changeCount).toBe(1);
  });

  it('preserves the previous value when a token changes between primitive and composite shapes', () => {
    const before = fixture();
    const after = fixture();
    after.tokenSets[0]!.document['primary'] = {
      $type: 'dimension',
      $value: { value: 8, unit: 'px' },
    };
    expect(
      documentDifference(before, after).find((entry) => entry.path.endsWith('.$value')),
    ).toMatchObject({ before: 1, after: '{"value":8,"unit":"px"}' });
  });
});
