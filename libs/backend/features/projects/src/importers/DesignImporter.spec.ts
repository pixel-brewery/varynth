import { zipSync } from 'fflate';
import { describe, expect, it } from 'vitest';
import { resolveContext } from '../domain/index.js';
import { previewImport } from './DesignImporter.js';
import { encodeText } from './ImportFiles.js';

const tokenFile = {
  color: {
    $type: 'color',
    base: {
      $value: { colorSpace: 'srgb', components: [1, 0, 0] },
      $extensions: { 'org.example': { retained: [1, true] } },
    },
    action: { $value: '{color.base}' },
  },
};
const json = (path: string, data: unknown) => ({ path, bytes: encodeText(JSON.stringify(data)) });

describe('DesignImporter', () => {
  it('preserves DTCG raw extensions, originals and typed values', async () => {
    const source = json('tokens.json', tokenFile);
    const result = await previewImport({ format: 'dtcg', files: [source] });
    expect(result.diagnostics.filter((entry) => entry.severity === 'error')).toEqual([]);
    expect(result.document.tokenSets[0]!.document).toEqual(tokenFile);
    expect(result.originals[0]!.bytes).toEqual(source.bytes);
    expect(result.document.sourceRefs[0]!.sha256).toBe(result.originals[0]!.sha256);
    expect(
      (await resolveContext(result.document, 'default')).tokens.find(
        (entry) => entry.path === 'color.action',
      )!.value,
    ).toMatchObject({ components: [1, 0, 0] });
  });

  it('resolves relative sources from the original resolver location', async () => {
    const result = await previewImport({
      format: 'dtcg',
      files: [
        json('design/system.resolver.json', {
          version: '2025.10',
          resolutionOrder: [{ sources: [{ $ref: '../tokens/base.json' }] }],
        }),
        json('tokens/base.json', tokenFile),
      ],
    });
    expect(result.diagnostics.filter((entry) => entry.severity === 'error')).toEqual([]);
    expect(result.document.resolver).toMatchObject({
      resolutionOrder: [{ sources: [{ $ref: '../tokens/base.json' }] }],
    });
  });

  it('imports Tokens Studio sets and themes without flattening their selected values', async () => {
    const source = json('tokens.json', {
      base: {
        color: {
          primary: { value: '#ff0000', type: 'color' },
          action: { value: '{color.primary}', type: 'color' },
        },
        space: { value: '8px', type: 'spacing' },
      },
      dark: { color: { primary: { value: '#0000ff', type: 'color' } } },
      $themes: [
        { id: 'light', name: 'Light', selectedTokenSets: { base: 'enabled' } },
        { id: 'dark', name: 'Dark', selectedTokenSets: { base: 'enabled', dark: 'enabled' } },
      ],
      $metadata: { tokenSetOrder: ['base', 'dark'], custom: 'keep' },
    });
    const result = await previewImport({ format: 'tokens-studio', files: [source] });
    expect(result.diagnostics.filter((entry) => entry.severity === 'error')).toEqual([]);
    expect(result.document.tokenSets.map((set) => set.name)).toEqual(['base', 'dark']);
    const light = result.document.contexts.find((context) => context.label === 'Light')!;
    const dark = result.document.contexts.find((context) => context.label === 'Dark')!;
    expect(
      (await resolveContext(result.document, light.id)).tokens.find(
        (token) => token.path === 'color.action',
      )!.value,
    ).toMatchObject({ components: [1, 0, 0] });
    expect(
      (await resolveContext(result.document, dark.id)).tokens.find(
        (token) => token.path === 'color.action',
      )!.value,
    ).toMatchObject({ components: [0, 0, 1] });
    expect(result.document.extensions['studio.tokens']).toMatchObject({
      metadata: { custom: 'keep' },
    });
  });

  it('reads multi-file Tokens Studio themes and metadata', async () => {
    const result = await previewImport({
      format: 'tokens-studio',
      files: [
        json('global.json', { spacing: { small: { value: '4px', type: 'dimension' } } }),
        json('$themes.json', [{ name: 'Default', selectedTokenSets: { global: 'enabled' } }]),
        json('$metadata.json', { tokenSetOrder: ['global'] }),
      ],
    });
    expect(result.diagnostics.filter((entry) => entry.severity === 'error')).toEqual([]);
    expect(result.document.contexts).toHaveLength(1);
  });

  it('keeps unsupported token expressions visible as invalid preview diagnostics', async () => {
    const result = await previewImport({
      format: 'tokens-studio',
      files: [json('tokens.json', { gap: { value: '{base} * 2', type: 'dimension' } })],
    });
    expect(result.diagnostics.some((entry) => entry.severity === 'error')).toBe(true);
    expect(result.originals).toHaveLength(1);
  });

  it('imports the known Claude file profile without executing its bundle', async () => {
    const bytes = zipSync({
      'README.md': encodeText('# Sample brand'),
      'tokens.json': encodeText(JSON.stringify(tokenFile)),
      'api/tokens.md': encodeText('# Tokens'),
      'api/components/Button.md': encodeText('# Button\n\nUse for the primary action.'),
      'components/bundle.js': encodeText(
        'globalThis.varynthImportedCodeExecuted = true; throw new Error("must not run");',
      ),
      'assets/logo.svg': encodeText('<svg xmlns="http://www.w3.org/2000/svg"/>'),
    });
    const result = await previewImport({
      format: 'claude',
      files: [{ path: 'claude.zip', bytes }],
    });
    expect(result.document.components[0]!.name).toBe('Button');
    expect(result.document.components[0]!.bindings).toEqual([]);
    expect(result.document.documents).toHaveLength(3);
    expect(result.assets[0]!.path).toBe('assets/logo.svg');
    expect(result.originals.some((entry) => entry.path === 'components/bundle.js')).toBe(true);
    expect(Reflect.has(globalThis, 'varynthImportedCodeExecuted')).toBe(false);
    expect(result.diagnostics.some((entry) => entry.code === 'CLAUDE_FILE_PROFILE')).toBe(true);
  });

  it('reports unsupported Claude token shapes instead of inventing token values', async () => {
    const result = await previewImport({
      format: 'claude',
      files: [
        { path: 'README.md', bytes: encodeText('# Brand') },
        json('tokens.json', { unknownCloudSchema: true }),
      ],
    });
    expect(result.diagnostics.some((entry) => entry.code === 'CLAUDE_TOKENS_PRESERVED')).toBe(true);
    expect((await resolveContext(result.document, 'default')).tokens).toEqual([]);
    expect(result.originals.find((entry) => entry.path === 'tokens.json')).toBeDefined();
  });

  it('imports recognized generated Mosaik Markdown with explicit component bindings', async () => {
    const design =
      "---\ncolors:\n  mosaik-color-primary-500: '#171717'\nrounded:\n  mosaik-layout-radius: '10px'\nspacing:\n  mosaik-layout-space: '8px'\n---\nGenerated with mosaik-design-md";
    const components =
      '<!-- Generated by mosaik-design-md -->\n### button\n| `--button-background` | `var(--mosaik-color-primary-500)` | `#171717` |';
    const result = await previewImport({
      format: 'mosaik',
      files: [
        { path: 'DESIGN.md', bytes: encodeText(design) },
        { path: 'COMPONENTS.md', bytes: encodeText(components) },
      ],
    });
    expect(result.diagnostics.filter((entry) => entry.severity === 'error')).toEqual([]);
    expect(result.document.components[0]!.bindings).toEqual([
      { property: '--button-background', tokenPath: 'colors.mosaik-color-primary-500' },
    ]);
    expect(result.document.documents).toHaveLength(2);
  });

  it('imports structured Mosaik light/dark foundations and preserves the full theme', async () => {
    const source = {
      name: 'Example',
      layout: { radius: '10px', space: '8px', thickness: '1px' },
      fontFamily: 'Inter',
      scheme: { light: { background: '#ffffff' }, dark: { background: '#000000' } },
      palette: {
        light: { primary: { '500': '#171717' } },
        dark: { primary: { '500': '#fafafa' } },
      },
      custom: { original: true },
    };
    const result = await previewImport({ format: 'mosaik', files: [json('theme.json', source)] });
    expect(result.diagnostics.filter((entry) => entry.severity === 'error')).toEqual([]);
    expect(result.document.extensions['mosaik.theme']).toEqual(source);
    expect(
      (await resolveContext(result.document, 'dark')).tokens.find(
        (token) => token.path === 'scheme.background',
      )!.value,
    ).toMatchObject({ components: [0, 0, 0] });
  });

  it('rejects malformed JSON and unrecognized source profiles', async () => {
    await expect(
      previewImport({
        format: 'dtcg',
        files: [{ path: 'tokens.json', bytes: encodeText('{invalid') }],
      }),
    ).rejects.toThrow();
    await expect(
      previewImport({
        format: 'mosaik',
        files: [{ path: 'DESIGN.md', bytes: encodeText('# Arbitrary Markdown') }],
      }),
    ).rejects.toThrow();
  });
});
