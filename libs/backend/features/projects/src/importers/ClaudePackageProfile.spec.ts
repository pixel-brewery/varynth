import { afterEach, describe, expect, it, vi } from 'vitest';
import { applyTokenUpdate, resolveContext } from '../domain/index.js';
import type { DesignDiagnostic, DesignDocument, JsonObject, JsonValue } from '../domain/index.js';
import { encodeText } from './ImportFiles.js';
import type { IImportFile } from './ImportTypes.js';
import { importClaudePackage } from './ClaudePackageProfile.js';

const text = (path: string, value: string): IImportFile => ({ path, bytes: encodeText(value) });
const json = (path: string, value: JsonValue): IImportFile => text(path, JSON.stringify(value));
const object = (value: JsonValue | undefined): value is JsonObject =>
  !!value && typeof value === 'object' && !Array.isArray(value);

function definitions(document: DesignDocument): JsonObject[] {
  const result: JsonObject[] = [];
  const visit = (value: JsonValue): void => {
    if (!object(value)) return;
    if (Object.hasOwn(value, '$value')) {
      result.push(value);
      return;
    }
    for (const [name, child] of Object.entries(value)) if (!name.startsWith('$')) visit(child);
  };
  for (const set of document.tokenSets) visit(set.document);
  return result;
}

function manifestPackage(tokens: JsonValue[], additions: IImportFile[] = []): IImportFile[] {
  return [
    text('README.md', '# Owned test package'),
    json('_ds_manifest.json', {
      namespace: 'OwnedFixture',
      source: 'owned-test',
      components: [],
      cards: [],
      themes: [],
      tokens,
    }),
    text('styles.css', ':root { --ink: #123456; }'),
    ...additions,
  ];
}

function imported(files: IImportFile[], diagnostics: DesignDiagnostic[] = []): DesignDocument {
  const result = importClaudePackage(files, diagnostics);
  if (!result) throw new Error('The controlled package was not recognized.');
  return result;
}

afterEach(() => vi.restoreAllMocks());

describe('ClaudePackageProfile', () => {
  it('keeps scoped, repeated and cross-file declarations distinct and editable without evaluating CSS variables', async () => {
    const files = manifestPackage(
      [
        { name: '--ink', value: '#123456', kind: 'font', definedIn: 'styles.css' },
        { name: '--ink', value: '#ffffff', kind: 'color', definedIn: 'styles.css', scope: '.dark' },
        { name: '--ink', value: '#eeeeee', kind: 'color', definedIn: 'styles.css', scope: '.dark' },
        { name: '--alias', value: 'var(--ink)', kind: 'color', definedIn: 'styles.css' },
        { name: '--ink', value: '#999999', kind: 'color', definedIn: 'other.css' },
      ],
      [text('other.css', ':root { --ink: #999999; }')],
    );
    const diagnostics: DesignDiagnostic[] = [];
    const document = imported(files, diagnostics);
    const resolved = await resolveContext(document, 'default');

    expect(resolved.diagnostics.filter((entry) => entry.severity === 'error')).toEqual([]);
    expect(resolved.tokens).toHaveLength(5);
    expect(new Set(resolved.tokens.map((token) => token.path)).size).toBe(5);
    expect(document.tokenSets).toHaveLength(2);
    expect(document.contexts).toEqual([
      { id: 'default', label: 'Imported declarations', inputs: {} },
    ]);
    const alias = resolved.tokens.find((token) => token.rawValue === 'var(--ink)')!;
    expect(alias).toMatchObject({ type: 'string', value: 'var(--ink)', references: [] });
    expect(resolved.tokens.every((token) => !!token.setId)).toBe(true);
    const changed = await applyTokenUpdate(document, {
      setId: alias.setId,
      path: alias.path,
      value: 'calc(var(--ink) + 1px)',
    });
    expect(
      (await resolveContext(changed, 'default')).tokens.find((token) => token.id === alias.id)
        ?.value,
    ).toBe('calc(var(--ink) + 1px)');
    expect(document.tokenSets).toEqual(imported(files).tokenSets);
    expect(diagnostics.some((entry) => entry.code === 'CLAUDE_CSS_STRINGS')).toBe(true);
  });

  it('types only unambiguous literal syntax and retains every raw value and unreliable kind', async () => {
    const values = [
      '#abc',
      'rgba(1, 2, 3, 0.4)',
      '8.0px',
      '0.25rem',
      '250ms',
      '1.5',
      'color-mix(in srgb, red, blue)',
      'calc(100% - 2px)',
      'none',
    ];
    const document = imported(
      manifestPackage(
        values.map((value, index) => ({
          name: `--value-${index}`,
          value,
          kind: 'color',
          definedIn: 'styles.css',
        })),
      ),
    );
    const tokens = definitions(document);

    expect(tokens.map((token) => token['$type'])).toEqual([
      'color',
      'color',
      'dimension',
      'dimension',
      'duration',
      'number',
      'string',
      'string',
      'string',
    ]);
    expect(
      tokens.map((token) => {
        const extensions = token['$extensions'];
        const metadata = object(extensions) ? extensions['dev.varynth.claudeCss'] : undefined;
        return object(metadata)
          ? { value: metadata['rawValue'], kind: metadata['declaredKind'] }
          : undefined;
      }),
    ).toEqual(values.map((value) => ({ value, kind: 'color' })));
    const resolved = await resolveContext(document, 'default');
    expect(resolved.diagnostics.filter((entry) => entry.severity === 'error')).toEqual([]);
    expect(resolved.tokens).toHaveLength(values.length);
  });

  it('reads a manifest-free sync package with a CSS parser while leaving code and remote imports inert', async () => {
    const network = vi.spyOn(globalThis, 'fetch');
    const files = [
      text('package/README.md', '# Owned sync package'),
      json('package/_ds_sync.json', {
        shape: 'package',
        sourceHashes: {
          'components/test/Action.jsx': '1234abcd',
          'components/test/Action.d.ts': '1234abcd',
          'components/test/Action.prompt.md': '1234abcd',
        },
      }),
      text(
        'package/_ds_bundle.js',
        'globalThis.varynthClaudeFixtureExecuted = true; throw new Error("must stay data");',
      ),
      text('package/components/test/Action.jsx', 'throw new Error("must stay data");'),
      text('package/components/test/Action.d.ts', 'export interface OwnedAction { label: string }'),
      text('package/components/test/Action.prompt.md', '# Owned action\n\nDocumented usage.'),
      text(
        'package/components/test/Action.html',
        '<script>throw new Error("must stay data")</script>',
      ),
      text(
        'package/styles.css',
        '@import url("https://example.invalid/never-fetch.css"); /* --fake: 0; */ :root { --ink: #123456; --label: "semi;colon"; --ink: #ffffff; } @media (prefers-color-scheme: dark) { :root { --ink: #000000; } } /*# sourceMappingURL=data:application/json;base64,bm90LWpzb24= */',
      ),
    ];
    const document = imported(files);

    expect(definitions(document)).toHaveLength(4);
    expect(definitions(document).find((token) => token['$value'] === '"semi;colon"')).toBeDefined();
    expect(document.components).toHaveLength(1);
    expect(document.components[0]).toMatchObject({
      name: 'Action',
      bindings: [],
      metadata: {
        sourcePath: 'package/components/test/Action.jsx',
        cardPath: 'package/components/test/Action.html',
      },
    });
    expect(document.documents).toHaveLength(2);
    expect(network).not.toHaveBeenCalled();
    expect(Reflect.has(globalThis, 'varynthClaudeFixtureExecuted')).toBe(false);
    const resolved = await resolveContext(document, 'default');
    expect(resolved.diagnostics.filter((entry) => entry.severity === 'error')).toEqual([]);
    expect(resolved.tokens).toHaveLength(4);
  });

  it('merges source components with matching cards, includes only component cards and preserves built-in metadata', () => {
    const manifest: JsonObject = {
      namespace: 'OwnedBuiltin',
      tokens: [],
      themes: [{ selector: '.dark', label: 'Dark' }],
      components: [{ name: 'Action', sourcePath: 'components/Action.jsx' }],
      cards: [
        {
          path: 'components/Action.html',
          name: 'Action card',
          group: 'Components',
          viewport: '600x400',
        },
        {
          path: 'components/tiles.html',
          name: 'Owned tiles',
          group: 'Components',
          subtitle: 'A documented card.',
        },
        { path: 'foundations/color.html', name: 'Color', group: 'Foundations' },
        { path: 'theme.html', name: 'Parameters', group: 'Theme' },
      ],
      templates: [{ entryPath: 'templates/starter.html', name: 'Owned starter' }],
    };
    const document = imported([
      json('_ds_manifest.json', manifest),
      json('_builtin.json', { slug: 'owned-fixture', version: 2 }),
      json('theme.json', { name: 'Owned builtin', radius: 4 }),
      text('readme.md', '# Owned builtin'),
      text('GUIDE.md', '# Owned guide'),
      text('components/Action.jsx', 'throw new Error("data only");'),
      text('components/Action.prompt.md', '# Owned action'),
      text('components/Action.html', '<main>Owned action</main>'),
      text('components/tiles.html', '<main>Owned tiles</main>'),
      text('foundations/color.html', '<main>Color</main>'),
      text('theme.html', '<main>Parameters</main>'),
    ]);

    expect(document.components.map((component) => component.name)).toEqual([
      'Action',
      'Owned tiles',
    ]);
    expect(document.components[0]?.metadata['card']).toEqual(
      manifest['cards'] && Array.isArray(manifest['cards']) ? manifest['cards'][0] : undefined,
    );
    expect(document.documents).toHaveLength(3);
    expect(document.extensions['dev.varynth.claudePackage']).toMatchObject({
      manifest,
      builtIn: { slug: 'owned-fixture', version: 2 },
      theme: { name: 'Owned builtin', radius: 4 },
    });
    expect(document.contexts).toHaveLength(1);
  });

  it('does not treat source order or manifest theme labels as a computed CSS cascade', async () => {
    const document = imported([
      json('_ds_manifest.json', {
        tokens: [
          { name: '--surface', value: '#ffffff', definedIn: 'styles.css' },
          { name: '--surface', value: '#000000', definedIn: 'styles.css', scope: ':root.dark' },
          {
            name: '--surface',
            value: 'inherit',
            definedIn: 'styles.css',
            scope: 'owned-card:hover',
          },
        ],
        themes: [{ selector: ':root.dark', label: 'Dark' }],
      }),
      text('styles.css', ':root {}'),
    ]);

    expect(document.contexts).toHaveLength(1);
    const resolved = await resolveContext(document, 'default');
    expect(resolved.tokens).toHaveLength(3);
    expect(resolved.tokens.filter((token) => token.type === 'color')).toHaveLength(2);
    expect(resolved.tokens.some((token) => token.value === 'inherit')).toBe(true);
  });

  it('leaves unrelated legacy imports to their owner and rejects recognized broken or escaping packages', () => {
    expect(
      importClaudePackage([text('README.md', '# Legacy'), json('tokens.json', {})], []),
    ).toBeUndefined();
    expect(() =>
      imported([
        json('_ds_manifest.json', {
          tokens: [{ name: '--ink', value: '#fff', definedIn: '../outside.css' }],
        }),
      ]),
    ).toThrow();
    expect(() =>
      imported([
        json('_ds_manifest.json', {
          tokens: [{ name: '--ink', value: '#fff', definedIn: 'missing.css' }],
        }),
      ]),
    ).toThrow();
    expect(() =>
      imported([
        json('_ds_sync.json', { shape: 'package' }),
        text('README.md', '# Missing sources'),
      ]),
    ).toThrow();
    expect(() =>
      imported([json('_ds_sync.json', { shape: 'canvas', sourceHashes: {} })]),
    ).toThrow();
    expect(() =>
      imported([
        json('first/_ds_manifest.json', { tokens: [] }),
        json('second/_ds_manifest.json', { tokens: [] }),
      ]),
    ).toThrow();
  });

  it('rejects malformed CSS and bounded record/value overflow before returning a proposal', () => {
    const sync = [
      json('_ds_sync.json', {
        shape: 'package',
        sourceHashes: { 'components/Action.jsx': '1234abcd' },
      }),
      text('README.md', '# Owned fixture'),
      text('components/Action.jsx', 'export {};'),
      text('components/Action.d.ts', 'export interface OwnedAction {}'),
      text('components/Action.prompt.md', '# Owned action'),
    ];
    expect(() => imported([...sync, text('styles.css', ':root { --ink: "unclosed; }')])).toThrow(
      'A Claude CSS source could not be parsed as data.',
    );
    expect(() =>
      imported(
        manifestPackage([
          { name: '--large', value: 'x'.repeat(64 * 1024 + 1), definedIn: 'styles.css' },
        ]),
      ),
    ).toThrow();
    expect(() =>
      imported(
        manifestPackage(
          Array.from({ length: 20_001 }, (_, index) => ({
            name: `--n-${index}`,
            value: '0',
            definedIn: 'styles.css',
          })),
        ),
      ),
    ).toThrow();
  });
});
