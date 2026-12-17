import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { zipSync } from 'fflate';
import { describe, expect, it } from 'vitest';
import { resolveContext } from '../domain/index.js';
import type { JsonObject } from '../domain/index.js';
import { previewImport } from './DesignImporter.js';
import { encodeText, readJson } from './ImportFiles.js';
import type { IImportFile } from './ImportTypes.js';
import { exportProjectArchive } from './ProjectArchive.js';

const fixture = fileURLToPath(
  new URL('../../../../../../apps/figma-plugin/fixtures/orbit-transfer/', import.meta.url),
);
async function files(): Promise<IImportFile[]> {
  return [
    {
      path: 'varynth.figma.json',
      bytes: new Uint8Array(await readFile(`${fixture}/varynth.figma.json`)),
    },
    {
      path: 'assets/previews/component_1.png',
      bytes: new Uint8Array(await readFile(`${fixture}/assets/previews/component_1.png`)),
    },
  ];
}
async function changed(update: (value: JsonObject) => void): Promise<IImportFile[]> {
  const input = await files();
  const manifest = readJson(input[0]!);
  update(manifest);
  input[0] = { path: 'varynth.figma.json', bytes: encodeText(JSON.stringify(manifest)) };
  return input;
}

describe('FigmaProfile', () => {
  it('resolves explicit Figma mode profiles and actual aliases through the canonical DTCG engine', async () => {
    const preview = await previewImport({ format: 'figma', files: await files() });
    expect(preview.diagnostics.filter((diagnostic) => diagnostic.severity === 'error')).toEqual([]);
    expect(preview.diagnostics.map((diagnostic) => diagnostic.code)).toContain(
      'FIGMA_VARIABLE_PRESERVED',
    );
    expect(preview.diagnostics.map((diagnostic) => diagnostic.code)).toContain(
      'FIGMA_STYLE_PRESERVED',
    );
    expect(preview.diagnostics.map((diagnostic) => diagnostic.code)).toContain(
      'FIGMA_NUMBER_UNITLESS',
    );
    const paths = (preview.document.extensions['dev.varynth.figma'] as JsonObject)[
      'variablePaths'
    ] as JsonObject;
    const light = await resolveContext(preview.document, 'figma-context-1');
    const dark = await resolveContext(preview.document, 'figma-context-2');
    expect(light.tokens.find((token) => token.path === paths['semantic'])?.value).toMatchObject({
      components: [1, 0.2, 0.1],
      alpha: 1,
    });
    expect(dark.tokens.find((token) => token.path === paths['semantic'])?.value).toMatchObject({
      components: [0.2, 0.4, 1],
      alpha: 0.8,
    });
    expect(light.tokens.find((token) => token.path === paths['space'])?.value).toBe(8);
    expect(dark.tokens.find((token) => token.path === paths['space'])?.value).toBe(8);
    expect(preview.document.components[0]?.bindings).toHaveLength(2);
    expect(preview.assets[0]?.path).toBe('assets/previews/component_1.png');
  });

  it('preserves unknown metadata and exact original/asset bytes through a native project ZIP roundtrip', async () => {
    const input = await files();
    const bytes = zipSync(Object.fromEntries(input.map((file) => [file.path, file.bytes])));
    const preview = await previewImport({
      format: 'figma',
      files: [{ path: 'controlled-figma.zip', bytes }],
    });
    expect(
      (preview.document.extensions['dev.varynth.figma'] as JsonObject)['transfer'],
    ).toMatchObject({
      futurePackageField: { preserveMe: true },
      extensions: { 'example.vendor': { unknown: ['keep', 17, null] } },
    });
    expect(preview.originals.find((file) => file.path === 'varynth.figma.json')?.bytes).toEqual(
      input[0]!.bytes,
    );
    const archive = await exportProjectArchive(preview.document, {
      originals: preview.originals,
      assets: preview.assets,
    });
    const restored = await previewImport({
      format: 'varynth',
      files: [{ path: 'project.varynth.zip', bytes: archive }],
    });
    expect(restored.document.tokenSets).toEqual(preview.document.tokenSets);
    expect(restored.document.extensions).toEqual(preview.document.extensions);
    expect(restored.assets[0]?.bytes).toEqual(input[1]!.bytes);
    expect(
      (await resolveContext(restored.document, 'figma-context-2')).diagnostics.filter(
        (diagnostic) => diagnostic.severity === 'error',
      ),
    ).toEqual([]);
  });

  it('reports missing aliases and rejects cycles as semantic diagnostics instead of inventing values', async () => {
    const missing = await changed((manifest) => {
      const variables = manifest['variables'] as JsonObject[];
      (variables[1]!['valuesByMode'] as JsonObject)['brand-light'] = {
        type: 'VARIABLE_ALIAS',
        id: 'unselected-library-variable',
      };
    });
    const preview = await previewImport({ format: 'figma', files: missing });
    expect(preview.diagnostics.map((diagnostic) => diagnostic.code)).toContain(
      'FIGMA_ALIAS_UNMAPPED',
    );
    const cycle = await changed((manifest) => {
      const variables = manifest['variables'] as JsonObject[];
      (variables[0]!['valuesByMode'] as JsonObject)['brand-light'] = {
        type: 'VARIABLE_ALIAS',
        id: 'semantic',
      };
    });
    const invalid = await previewImport({ format: 'figma', files: cycle });
    expect(invalid.diagnostics.some((diagnostic) => diagnostic.severity === 'error')).toBe(true);
  });

  it('rejects unknown versions and incomplete mode choices without guessing default modes', async () => {
    await expect(
      previewImport({
        format: 'figma',
        files: await changed((manifest) => {
          manifest['version'] = 2;
        }),
      }),
    ).rejects.toMatchObject({ code: 'UNSUPPORTED_FIGMA_VERSION' });
    await expect(
      previewImport({
        format: 'figma',
        files: await changed((manifest) => {
          const contexts = manifest['contexts'] as JsonObject[];
          delete (contexts[0]!['modes'] as JsonObject)['base'];
        }),
      }),
    ).rejects.toMatchObject({ code: 'INVALID_FIGMA_TRANSFER' });
  });

  it('rejects missing/traversing or oversized PNG previews before returning a proposal', async () => {
    const input = await files();
    await expect(previewImport({ format: 'figma', files: [input[0]!] })).rejects.toMatchObject({
      code: 'FIGMA_ASSET_MISSING',
    });
    const unsafe = await changed((manifest) => {
      const assets = manifest['assets'] as JsonObject[];
      assets[0]!['path'] = '../preview.png';
    });
    await expect(previewImport({ format: 'figma', files: unsafe })).rejects.toMatchObject({
      code: 'UNSAFE_PATH',
    });
    const oversized = await files();
    const png = oversized[1]!.bytes;
    new DataView(png.buffer, png.byteOffset, png.byteLength).setUint32(16, 10_000);
    await expect(previewImport({ format: 'figma', files: oversized })).rejects.toMatchObject({
      code: 'FIGMA_ASSET_LIMIT',
    });
  });

  it('enforces the variable budget and preserves imported JavaScript solely as original bytes', async () => {
    const large = await changed((manifest) => {
      const variables = manifest['variables'] as JsonObject[];
      manifest['variables'] = Array.from({ length: 2_049 }, (_, index) => ({
        ...variables[0]!,
        id: `controlled-${index}`,
      }));
    });
    await expect(previewImport({ format: 'figma', files: large })).rejects.toMatchObject({
      code: 'INVALID_FIGMA_TRANSFER',
    });
    const input = await files();
    input.push({
      path: 'untrusted.js',
      bytes: encodeText('throw new Error("must never execute")'),
    });
    const preview = await previewImport({ format: 'figma', files: input });
    expect(preview.originals.find((file) => file.path === 'untrusted.js')?.bytes).toEqual(
      input[2]!.bytes,
    );
  });
});
