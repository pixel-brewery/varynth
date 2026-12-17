import { afterEach, describe, expect, it, vi } from 'vitest';
import { createEmptyDocument } from './DesignDocument.js';
import type { JsonObject } from './DesignDocument.js';
import { applyTokenUpdate, resolveContext, validateDesignDocument } from './TokenEngine.js';

const color = (red: number, green: number, blue: number) => ({
  colorSpace: 'srgb',
  components: [red, green, blue],
});
function fixture() {
  const document = createEmptyDocument();
  document.tokenSets[0]!.document = {
    color: {
      $type: 'color',
      primary: { $value: color(1, 0, 0) },
      action: { $value: '{color.primary}', $extensions: { 'org.example': { retained: true } } },
    },
    space: { $type: 'dimension', medium: { $value: { value: 8, unit: 'px' } } },
    count: { $type: 'number', $value: 3 },
  };
  document.tokenSets.push({
    id: 'dark',
    name: 'Dark',
    path: 'tokens/dark.tokens.json',
    document: { color: { primary: { $type: 'color', $value: color(0, 0, 1) } } },
  });
  const modifiers = document.resolver['modifiers'] as JsonObject;
  const theme = modifiers['theme'] as JsonObject;
  (theme['contexts'] as JsonObject)['dark'] = [{ $ref: 'tokens/dark.tokens.json' }];
  document.components = [
    {
      id: 'button',
      name: 'Button',
      metadata: {},
      bindings: [{ property: 'background', tokenPath: 'color.action' }],
    },
  ];
  return document;
}

afterEach(() => vi.unstubAllGlobals());

describe('TokenEngine', () => {
  it('resolves inherited types and aliases after context overrides', async () => {
    const document = fixture();
    const light = await resolveContext(document, 'light');
    const dark = await resolveContext(document, 'dark');
    expect(light.diagnostics.filter((entry) => entry.severity === 'error')).toEqual([]);
    expect(dark.diagnostics.filter((entry) => entry.severity === 'error')).toEqual([]);
    expect(light.tokens.find((entry) => entry.id === 'color.action')!.value).toMatchObject({
      components: [1, 0, 0],
    });
    expect(dark.tokens.find((entry) => entry.id === 'color.action')!.value).toMatchObject({
      components: [0, 0, 1],
    });
    expect(light.tokens.find((entry) => entry.id === 'color.action')!.rawValue).toBe(
      '{color.primary}',
    );
    expect(light.tokens.find((entry) => entry.id === 'space.medium')!.value).toEqual({
      value: 8,
      unit: 'px',
    });
    expect(light.tokens.find((entry) => entry.id === 'count')!.value).toBe(3);
    expect(light.tokens.find((entry) => entry.id === 'color.primary')).toMatchObject({
      setId: 'base',
      sourcePath: 'tokens/base.tokens.json',
    });
    expect(dark.tokens.find((entry) => entry.id === 'color.primary')).toMatchObject({
      setId: 'dark',
      sourcePath: 'tokens/dark.tokens.json',
    });
    expect(dark.tokens.find((entry) => entry.id === 'color.action')).toMatchObject({
      setId: 'base',
      sourcePath: 'tokens/base.tokens.json',
      rawValue: '{color.primary}',
    });
    expect(dark.tokens.find((entry) => entry.id === 'color.action')?.references).toEqual([
      'color.primary',
    ]);
  });

  it('uses the winning definition rather than the first matching source and never persists origin markers', async () => {
    const document = fixture();
    document.tokenSets[1]!.document['color'] = {
      primary: { $type: 'color', $value: color(1, 0, 0) },
    };
    const original = structuredClone(document);
    const dark = await resolveContext(document, 'dark');
    const token = dark.tokens.find((entry) => entry.id === 'color.primary')!;
    expect(token.setId).toBe('dark');
    const changed = await applyTokenUpdate(document, {
      setId: token.setId,
      path: token.path,
      value: color(0, 1, 0),
    });
    expect(
      (await resolveContext(changed, 'light')).tokens.find((entry) => entry.id === 'color.primary')
        ?.value,
    ).toMatchObject({ components: [1, 0, 0] });
    expect(
      (await resolveContext(changed, 'dark')).tokens.find((entry) => entry.id === 'color.primary')
        ?.value,
    ).toMatchObject({ components: [0, 1, 0] });
    expect(document).toEqual(original);
    expect(JSON.stringify(changed)).not.toContain('runtime-origin');
    expect(JSON.stringify(dark)).not.toContain('runtime-origin');
  });

  it('keeps an inline resolver override readable without falsely assigning the shadowed source', async () => {
    const document = fixture();
    (document.resolver['resolutionOrder'] as JsonObject[]).push({
      type: 'set',
      name: 'inline',
      sources: [{ color: { primary: { $type: 'color', $value: color(0, 1, 0) } } }],
    });
    const result = await resolveContext(document, 'light');
    expect(result.diagnostics.filter((entry) => entry.severity === 'error')).toEqual([]);
    expect(result.tokens.find((entry) => entry.id === 'color.primary')).toMatchObject({
      setId: '',
      sourcePath: 'varynth.resolver.json',
      value: { components: [0, 1, 0] },
    });
    expect(result.tokens.find((entry) => entry.id === 'color.action')).toMatchObject({
      setId: 'base',
      rawValue: '{color.primary}',
    });
  });

  it('changes a source value without overwriting a separate context override', async () => {
    const input = fixture();
    const changed = await applyTokenUpdate(input, {
      setId: 'base',
      path: 'color.primary',
      value: color(0, 1, 0),
    });
    expect(
      (await resolveContext(changed, 'light')).tokens.find((entry) => entry.id === 'color.action')!
        .value,
    ).toMatchObject({ components: [0, 1, 0] });
    expect(
      (await resolveContext(changed, 'dark')).tokens.find((entry) => entry.id === 'color.action')!
        .value,
    ).toMatchObject({ components: [0, 0, 1] });
    expect(
      (await resolveContext(input, 'light')).tokens.find((entry) => entry.id === 'color.action')!
        .value,
    ).toMatchObject({ components: [1, 0, 0] });
  });

  it('returns structured missing/cyclic alias diagnostics instead of error values', async () => {
    for (const cycle of [false, true]) {
      const document = fixture();
      document.tokenSets[0]!.document['broken'] = { $type: 'color', $value: '{missing}' };
      if (cycle)
        document.tokenSets[0]!.document['missing'] = { $type: 'color', $value: '{broken}' };
      const result = await resolveContext(document, 'light');
      expect(result.diagnostics.some((entry) => entry.severity === 'error')).toBe(true);
      expect(result.tokens).toEqual([]);
    }
  });

  it('validates type errors in nondefault contexts and rejects invalid updates', async () => {
    const document = fixture();
    document.tokenSets[1]!.document['color'] = {
      primary: { $type: 'color', $value: 'not-a-color' },
    };
    expect(
      (await validateDesignDocument(document)).some(
        (entry) => entry.severity === 'error' && entry.contextId === 'dark',
      ),
    ).toBe(true);
    await expect(
      applyTokenUpdate(fixture(), { setId: 'base', path: 'count', value: 'not-a-number' }),
    ).rejects.toThrow();
    await expect(
      applyTokenUpdate(fixture(), { setId: 'base', path: 'space.medium', value: '{base} * 2' }),
    ).rejects.toThrow();
  });

  it('never fetches remote URLs or reads unprovided sources', async () => {
    const fetch = vi.fn();
    vi.stubGlobal('fetch', fetch);
    const document = fixture();
    document.resolver = {
      version: '2025.10',
      resolutionOrder: [{ sources: [{ $ref: 'https://example.invalid/tokens.json' }] }],
    };
    const result = await resolveContext(document, 'light');
    expect(result.diagnostics[0]!.code).toBe('EXTERNAL_REFERENCE');
    expect(fetch).not.toHaveBeenCalled();
    document.resolver = {
      version: '2025.10',
      resolutionOrder: [{ sources: [{ $ref: 'missing.json' }] }],
    };
    expect(
      (await resolveContext(document, 'light')).diagnostics.some(
        (entry) => entry.severity === 'error',
      ),
    ).toBe(true);
  });
});
