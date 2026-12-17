import { describe, expect, it } from 'vitest';
import { parsePluginResult } from './parsePluginResult';

describe('parsePluginResult', () => {
  it('keeps a document untrusted until backend preview and rejects extra capability-like output fields', () => {
    expect(parsePluginResult({ document: { notYetValidated: true } }, 'Review')).toEqual({
      document: { notYetValidated: true },
      message: 'Review',
    });
    for (const value of [
      null,
      [],
      {},
      { document: {}, execute: 'shell' },
      { document: {}, message: '' },
      { document: {}, message: 'a'.repeat(201) },
    ])
      expect(() => parsePluginResult(value, 'Review')).toThrow();
  });
});
