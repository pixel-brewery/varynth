import { describe, expect, it } from 'vitest';
import { resolveContext, validateDesignDocument } from '../domain/index.js';
import type { DesignDiagnostic, JsonObject } from '../domain/index.js';
import { importClaudeStructured } from './ClaudeStructuredProfile.js';
import { encodeText } from './ImportFiles.js';
import type { IImportFile } from './ImportTypes.js';

const metadataKey = 'dev.varynth.claudeStructured';
const json = (path: string, value: unknown): IImportFile => ({
  path,
  bytes: encodeText(JSON.stringify(value)),
});

function tokens(): JsonObject {
  return {
    name: 'Example Design System',
    version: 1,
    color: {
      themes: [
        { id: 'dark', name: 'Dark' },
        { id: 'light', name: 'Light' },
      ],
      tokens: [
        {
          name: 'surface',
          value: { dark: '#112233', light: '#ffffff' },
          usage: 'The canvas.',
          custom: { retain: true },
        },
        {
          name: 'scrim',
          value: { dark: 'rgba(0, 128, 255, .5)', light: '#fff8' },
          usage: 'An overlay.',
        },
      ],
    },
    spacing: { tokens: [{ name: 'space-base', value: '8px', usage: 'The base spacing.' }] },
    radius: { tokens: [{ name: 'radius-card', value: '0.5rem' }] },
    thickness: { tokens: [{ name: 'border', value: '1px' }] },
    duration: {
      tokens: [
        { name: 'fast', value: '150ms' },
        { name: 'slow', value: '0.3s' },
      ],
    },
    type: {
      fonts: [],
      families: {
        sans: "'Example Sans', ui-sans-serif, sans-serif",
        display: "'Example Display', serif",
      },
      groups: [
        {
          name: 'Product',
          family: 'sans',
          styles: [
            {
              name: 'hero',
              family: 'display',
              fontSize: '40px',
              lineHeight: '50px',
              fontWeight: 600,
              letterSpacing: '-0.02em',
              usage: 'The hero title.',
            },
            {
              name: 'body',
              fontSize: '14px',
              lineHeight: '20px',
              fontWeight: 400,
              usage: 'Reading text.',
            },
          ],
        },
      ],
    },
    meta: { source: 'controlled fixture', future: { keep: [true, 3] } },
    extensions: { 'org.example': { custom: true } },
  };
}

describe('ClaudeStructuredProfile', () => {
  it('resolves each declared theme and preserves literal foundations, usage and original metadata', async () => {
    const original = tokens();
    const diagnostics: DesignDiagnostic[] = [];
    const document = importClaudeStructured([json('tokens.json', original)], diagnostics)!;

    expect(document.contexts).toEqual([
      { id: 'dark', label: 'Dark', inputs: { theme: 'dark' } },
      { id: 'light', label: 'Light', inputs: { theme: 'light' } },
    ]);
    const dark = await resolveContext(document, 'dark');
    const light = await resolveContext(document, 'light');
    expect(dark.diagnostics.filter((entry) => entry.severity === 'error')).toEqual([]);
    expect(light.diagnostics.filter((entry) => entry.severity === 'error')).toEqual([]);
    expect(dark.tokens.find((entry) => entry.path === 'color.surface')?.value).toMatchObject({
      colorSpace: 'srgb',
      components: [17 / 255, 34 / 255, 51 / 255],
    });
    expect(light.tokens.find((entry) => entry.path === 'color.surface')?.value).toMatchObject({
      components: [1, 1, 1],
    });
    expect(dark.tokens.find((entry) => entry.path === 'color.scrim')?.value).toMatchObject({
      components: [0, 128 / 255, 1],
      alpha: 0.5,
    });
    expect(light.tokens.find((entry) => entry.path === 'color.scrim')?.value).toMatchObject({
      alpha: 136 / 255,
    });
    expect(light.tokens.find((entry) => entry.path === 'spacing.space-base')).toMatchObject({
      type: 'dimension',
      value: { value: 8, unit: 'px' },
      description: 'The base spacing.',
    });
    expect(light.tokens.find((entry) => entry.path === 'radius.radius-card')?.value).toEqual({
      value: 0.5,
      unit: 'rem',
    });
    expect(light.tokens.find((entry) => entry.path === 'duration.fast')?.value).toEqual({
      value: 150,
      unit: 'ms',
    });
    expect(light.tokens.find((entry) => entry.path === 'duration.slow')?.value).toEqual({
      value: 0.3,
      unit: 's',
    });
    expect((document.extensions[metadataKey] as JsonObject)['tokens']).toEqual(original);
  });

  it('maps complete typography and keeps incomplete styles as their declared typed properties', async () => {
    const diagnostics: DesignDiagnostic[] = [];
    const document = importClaudeStructured([json('tokens.json', tokens())], diagnostics)!;
    const resolved = await resolveContext(document, 'light');

    expect(resolved.diagnostics.filter((entry) => entry.severity === 'error')).toEqual([]);
    expect(resolved.tokens.find((entry) => entry.path === 'type.families.sans')).toMatchObject({
      type: 'fontFamily',
      value: ['Example Sans', 'ui-sans-serif', 'sans-serif'],
    });
    expect(
      resolved.tokens.find((entry) => entry.path === 'type.groups.Product.hero.typography'),
    ).toMatchObject({
      type: 'typography',
      value: {
        fontFamily: ['Example Display', 'serif'],
        fontSize: { value: 40, unit: 'px' },
        fontWeight: 600,
        lineHeight: 1.25,
        letterSpacing: { value: -0.8, unit: 'px' },
      },
    });
    expect(
      resolved.tokens.find((entry) => entry.path === 'type.groups.Product.body.fontWeight'),
    ).toMatchObject({ type: 'fontWeight', value: 400 });
    expect(
      resolved.tokens.find((entry) => entry.path === 'type.groups.Product.body.lineHeight'),
    ).toMatchObject({ type: 'dimension', value: { value: 20, unit: 'px' } });
    expect(
      resolved.tokens.some((entry) => entry.path === 'type.groups.Product.body.typography'),
    ).toBe(false);
    expect(
      resolved.tokens.some((entry) => entry.path === 'type.groups.Product.body.letterSpacing'),
    ).toBe(false);
    expect(
      diagnostics.some((entry) => entry.code === 'CLAUDE_STRUCTURED_INCOMPLETE_TYPOGRAPHY'),
    ).toBe(true);
  });

  it('keeps shadow, gradient and unproven CSS expressions as original strings', async () => {
    const source = tokens();
    source['shadow'] = {
      tokens: [{ name: 'card', value: { dark: 'none', light: '0px 2px 4px rgba(0, 0, 0, .2)' } }],
    };
    source['gradient'] = {
      tokens: [{ name: 'brand', value: 'linear-gradient(90deg, #ff0000, #0000ff)' }],
    };
    (source['spacing'] as JsonObject)['tokens'] = [
      { name: 'computed', value: 'calc(var(--space) * 2)' },
    ];
    const diagnostics: DesignDiagnostic[] = [];
    const document = importClaudeStructured([json('tokens.json', source)], diagnostics)!;
    const resolved = await resolveContext(document, 'light');

    expect(resolved.diagnostics.filter((entry) => entry.severity === 'error')).toEqual([]);
    expect(resolved.tokens.find((entry) => entry.path === 'shadow.card')).toMatchObject({
      type: 'string',
      value: '0px 2px 4px rgba(0, 0, 0, .2)',
    });
    expect(resolved.tokens.find((entry) => entry.path === 'gradient.brand')).toMatchObject({
      type: 'string',
      value: 'linear-gradient(90deg, #ff0000, #0000ff)',
    });
    expect(resolved.tokens.find((entry) => entry.path === 'spacing.computed')).toMatchObject({
      type: 'string',
      value: 'calc(var(--space) * 2)',
    });
    expect(diagnostics.some((entry) => entry.code === 'CLAUDE_STRUCTURED_RAW_VALUES')).toBe(true);
  });

  it('does not turn a missing font-family reference into an invented family or complete typography', async () => {
    const source = tokens();
    const type = source['type'] as JsonObject;
    type['families'] = {};
    const document = importClaudeStructured([json('tokens.json', source)], [])!;
    const resolved = await resolveContext(document, 'light');

    expect(
      resolved.tokens.some((entry) => entry.type === 'fontFamily' || entry.type === 'typography'),
    ).toBe(false);
    expect(
      resolved.tokens.find((entry) => entry.path === 'type.groups.Product.hero.fontSize')?.value,
    ).toEqual({ value: 40, unit: 'px' });
  });

  it('preserves manifest declarations while distinguishing missing documentation and unavailable assets', () => {
    const manifest = {
      manifestVersion: 3,
      name: 'Example',
      namespace: 'Example',
      files: [
        'components/Button/README.md',
        'components/Missing/README.md',
        'components/bundle.js',
      ],
      components: [
        { name: 'Button', group: 'Actions', summary: 'A documented action.' },
        { name: 'Missing', group: 'Actions' },
      ],
      assetGroups: [
        {
          name: 'Logos',
          files: [
            { path: 'assets/logo.png', id: 'vendor-logo' },
            { path: 'assets/missing.png', id: 'vendor-missing' },
          ],
        },
      ],
      storage: { files: { 'assets/logo.png': { store: 'blob', bytes: 4, type: 'image/png' } } },
    };
    const diagnostics: DesignDiagnostic[] = [];
    const document = importClaudeStructured(
      [
        json('example/tokens.json', tokens()),
        json('example/manifest.json', manifest),
        { path: 'example/README.md', bytes: encodeText('# Example\n\nA controlled system.') },
        {
          path: 'example/components/Button/README.md',
          bytes: encodeText('# Button\n\nUse the public action.'),
        },
        {
          path: 'example/components/bundle.js',
          bytes: encodeText(
            'globalThis.varynthStructuredImportedCodeExecuted = true; throw new Error("must not execute");',
          ),
        },
        { path: 'example/assets/logo.png', bytes: new Uint8Array([1, 2, 3, 4]) },
      ],
      diagnostics,
    )!;

    expect(document.components).toHaveLength(2);
    expect(document.components[0]).toMatchObject({
      name: 'Button',
      description: 'A documented action.',
      bindings: [],
      metadata: {
        sourcePath: 'example/components/Button/README.md',
        [metadataKey]: { group: 'Actions' },
      },
    });
    expect(document.components[1]).toMatchObject({
      name: 'Missing',
      bindings: [],
      metadata: {
        sourcePath: 'example/manifest.json',
        recordKind: 'declared-component',
        missingDoc: true,
        missingPreview: true,
      },
    });
    expect(document.documents.map((entry) => entry.title)).toEqual(['Example', 'Button']);
    expect(document.assetRefs).toEqual([]);
    expect(document.extensions[metadataKey]).toMatchObject({
      manifest,
      availableAssets: [
        { path: 'example/assets/logo.png', group: 'Logos', original: { id: 'vendor-logo' } },
      ],
      missingComponents: 1,
      missingAssets: 1,
    });
    expect(diagnostics.some((entry) => entry.code === 'CLAUDE_STRUCTURED_MISSING_FILES')).toBe(
      true,
    );
    expect(Reflect.has(globalThis, 'varynthStructuredImportedCodeExecuted')).toBe(false);
  });

  it('rejects incomplete themed values rather than borrowing another mode', () => {
    const source = tokens();
    (source['color'] as JsonObject)['tokens'] = [{ name: 'surface', value: { light: '#ffffff' } }];

    expect(() => importClaudeStructured([json('tokens.json', source)], [])).toThrowError(
      expect.objectContaining({ code: 'INVALID_CLAUDE_STRUCTURED' }),
    );
  });

  it('rejects duplicate token identities rather than overwriting the first definition', () => {
    const source = tokens();
    (source['spacing'] as JsonObject)['tokens'] = [
      { name: 'base', value: '8px' },
      { name: 'base', value: '16px' },
    ];

    expect(() => importClaudeStructured([json('tokens.json', source)], [])).toThrowError(
      expect.objectContaining({ code: 'INVALID_CLAUDE_STRUCTURED' }),
    );
  });

  it('rejects unsafe manifest paths without opening or fetching them', () => {
    expect(() =>
      importClaudeStructured(
        [
          json('tokens.json', tokens()),
          json('manifest.json', { manifestVersion: 3, files: ['../escape.js'] }),
        ],
        [],
      ),
    ).toThrowError(expect.objectContaining({ code: 'UNSAFE_PATH' }));
  });

  it('leaves unrelated token formats available to their existing importer', () => {
    const diagnostics: DesignDiagnostic[] = [];
    const result = importClaudeStructured(
      [json('tokens.json', { color: { $type: 'color', $value: '#ffffff' } })],
      diagnostics,
    );

    expect(result).toBeUndefined();
    expect(diagnostics).toEqual([]);
  });

  it('produces a valid document for every declared context without changing the selected bytes', async () => {
    const file = json('tokens.json', tokens());
    const before = Uint8Array.from(file.bytes);
    const document = importClaudeStructured([file], [])!;

    expect(
      (await validateDesignDocument(document)).filter((entry) => entry.severity === 'error'),
    ).toEqual([]);
    expect(file.bytes).toEqual(before);
  });

  it('recognizes nameless v1 tokens only with a sibling native v3 design-system identity', async () => {
    const source: JsonObject = {
      version: 1,
      color: {
        themes: [{ id: 'default', name: 'Default' }],
        tokens: [{ name: 'ink', value: { default: '#123456' } }],
      },
      type: { fonts: [], families: {}, groups: [] },
      spacing: { tokens: [] },
      radius: { tokens: [] },
    };
    const file = json('project/tokens.json', source);
    expect(importClaudeStructured([file], [])).toBeUndefined();
    expect(
      importClaudeStructured(
        [file, json('project/design-system.json', { v: 2, title: 'Unsupported' })],
        [],
      ),
    ).toBeUndefined();
    const native = {
      v: 3,
      title: 'Owned native system',
      layout: 'files',
      assetGroups: {},
      blobs: {},
      docs: { readme: 'project/README.md' },
    };
    const document = importClaudeStructured(
      [file, json('project/design-system.json', native)],
      [],
    )!;

    expect(document.contexts).toEqual([
      { id: 'default', label: 'Default', inputs: { theme: 'default' } },
    ]);
    const resolved = await resolveContext(document, 'default');
    expect(resolved.diagnostics.filter((entry) => entry.severity === 'error')).toEqual([]);
    expect(resolved.tokens).toHaveLength(1);
    expect(resolved.tokens[0]).toMatchObject({ path: 'color.ink', type: 'color' });
    expect(document.extensions[metadataKey]).toMatchObject({
      tokens: source,
      designSystem: native,
      designSystemSource: 'project/design-system.json',
    });
    expect((document.extensions[metadataKey] as JsonObject)['tokens']).not.toHaveProperty('name');
  });

  it('discovers actual component READMEs without a manifest and merges repeated API documentation', () => {
    const document = importClaudeStructured(
      [
        json('project/tokens.json', tokens()),
        json('project/design-system.json', { v: 3, title: 'Owned native system', assetGroups: {} }),
        {
          path: 'project/components/Action/README.md',
          bytes: encodeText('# Action\n\nFull documentation.'),
        },
        { path: 'project/components/Other/README.md', bytes: encodeText('# Other') },
        {
          path: 'project/api/components/Action.md',
          bytes: encodeText('# Action\n\nShort API reference.'),
        },
        {
          path: 'project/components/Action/preview.html',
          bytes: encodeText('<script>throw new Error("data only")</script>'),
        },
        {
          path: 'project/components/Action/index.d.ts',
          bytes: encodeText('export interface Action { label: string }'),
        },
        {
          path: 'project/components/Cover/preview.html',
          bytes: encodeText('<main>Presentation cover</main>'),
        },
      ],
      [],
    )!;

    expect(document.components.map((entry) => entry.name)).toEqual(['Action', 'Other']);
    expect(document.components[0]).toMatchObject({
      bindings: [],
      metadata: {
        sourcePath: 'project/components/Action/README.md',
        descriptionMarkdown: '# Action\n\nFull documentation.',
        apiPath: 'project/api/components/Action.md',
        previewSourcePath: 'project/components/Action/preview.html',
        typeDeclarationPath: 'project/components/Action/index.d.ts',
        missingDoc: false,
        missingPreview: false,
      },
    });
    expect(document.components[0]?.metadata).not.toHaveProperty('previewAssetPath');
    expect(document.components[0]?.metadata).not.toHaveProperty('previewPath');
  });

  it('keeps every declared component when only some have individual API and preview files', () => {
    const manifest = {
      manifestVersion: 3,
      files: ['components/bundle.js'],
      components: [
        { name: 'Documented', group: 'Actions' },
        { name: 'DeclaredOnly', group: 'Layout' },
      ],
    };
    const diagnostics: DesignDiagnostic[] = [];
    const document = importClaudeStructured(
      [
        json('project/tokens.json', tokens()),
        json('project/manifest.json', manifest),
        {
          path: 'project/components/bundle.js',
          bytes: encodeText(
            'globalThis.varynthCurrentSourceExecuted = true; throw new Error("data only");',
          ),
        },
        { path: 'project/api/components/Documented.md', bytes: encodeText('# Documented') },
        {
          path: 'project/components/Documented/preview.html',
          bytes: encodeText('<main>Static source</main>'),
        },
      ],
      diagnostics,
    )!;

    expect(document.components.map((entry) => entry.name)).toEqual(['Documented', 'DeclaredOnly']);
    expect(document.components[0]?.metadata).toMatchObject({
      sourcePath: 'project/api/components/Documented.md',
      missingDoc: false,
      missingPreview: false,
    });
    expect(document.components[1]).toMatchObject({
      bindings: [],
      metadata: {
        sourcePath: 'project/manifest.json',
        recordKind: 'declared-component',
        missingDoc: true,
        missingPreview: true,
        sharedBundlePath: 'project/components/bundle.js',
      },
    });
    expect(document.extensions[metadataKey]).toMatchObject({ missingComponents: 1 });
    expect(diagnostics.some((entry) => entry.code === 'CLAUDE_STRUCTURED_MISSING_FILES')).toBe(
      true,
    );
    expect(Reflect.has(globalThis, 'varynthCurrentSourceExecuted')).toBe(false);
  });

  it('links a native asset blob to its logical name while preserving its physical path', () => {
    const native = {
      v: 3,
      title: 'Owned native system',
      blobs: {},
      docs: { readme: 'project/README.md' },
      assetGroups: {
        Logos: {
          name: 'Logos',
          files: {
            'mark.png': { name: 'mark.png', blob: 'owned-blob', size: 4, type: 'image/png' },
          },
        },
      },
    };
    const diagnostics: DesignDiagnostic[] = [];
    const document = importClaudeStructured(
      [
        json('project/tokens.json', tokens()),
        json('project/design-system.json', native),
        json('project/manifest.json', {
          manifestVersion: 3,
          files: [],
          assetGroups: [{ name: 'Logos', files: [{ path: 'assets/Logos/mark.png' }] }],
        }),
        { path: '_assets/owned-blob.png', bytes: new Uint8Array([1, 2, 3, 4]) },
      ],
      diagnostics,
    )!;

    expect(document.extensions[metadataKey]).toMatchObject({
      designSystem: native,
      missingAssets: 0,
      availableAssets: [
        {
          path: '_assets/owned-blob.png',
          logicalPath: 'project/assets/Logos/mark.png',
          name: 'mark.png',
          group: 'Logos',
          blobId: 'owned-blob',
        },
      ],
    });
    expect(
      (document.extensions[metadataKey] as JsonObject)['availableAssets'] as unknown[],
    ).toHaveLength(1);
    expect(document.assetRefs).toEqual([]);
    expect(diagnostics.some((entry) => entry.code === 'CLAUDE_STRUCTURED_MISSING_FILES')).toBe(
      false,
    );
  });

  it('reports an absent native asset blob without marking the logical name as available', () => {
    const diagnostics: DesignDiagnostic[] = [];
    const document = importClaudeStructured(
      [
        json('project/tokens.json', tokens()),
        json('project/design-system.json', {
          v: 3,
          title: 'Owned native system',
          assetGroups: { Logos: { files: { 'mark.png': { blob: 'missing-blob' } } } },
        }),
      ],
      diagnostics,
    )!;

    expect(document.extensions[metadataKey]).toMatchObject({
      availableAssets: [],
      missingAssets: 1,
    });
    expect(diagnostics.some((entry) => entry.code === 'CLAUDE_STRUCTURED_MISSING_FILES')).toBe(
      true,
    );
  });

  it('rejects an ambiguous blob mapping rather than picking one extension or renaming data', () => {
    expect(() =>
      importClaudeStructured(
        [
          json('project/tokens.json', tokens()),
          json('project/design-system.json', {
            v: 3,
            title: 'Owned native system',
            assetGroups: { Logos: { files: { 'mark.png': { blob: 'same-blob' } } } },
          }),
          { path: '_assets/same-blob.png', bytes: new Uint8Array([1]) },
          { path: '_assets/same-blob.jpg', bytes: new Uint8Array([2]) },
        ],
        [],
      ),
    ).toThrowError(expect.objectContaining({ code: 'INVALID_CLAUDE_STRUCTURED' }));
  });
});
