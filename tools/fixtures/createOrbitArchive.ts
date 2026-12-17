import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import {
  parseDesignDocument,
  resolveContext,
} from '../../libs/backend/features/projects/src/domain/index.js';
import type {
  DesignDocument,
  JsonObject,
} from '../../libs/backend/features/projects/src/domain/index.js';
import {
  exportProjectArchive,
  importProjectArchive,
} from '../../libs/backend/features/projects/src/importers/ProjectArchive.js';
import type {
  IArchiveArtifacts,
  IImportArtifact,
} from '../../libs/backend/features/projects/src/importers/ImportTypes.js';

const color = (hex: string): JsonObject => ({
  colorSpace: 'srgb',
  components: [1, 3, 5].map((offset) => parseInt(hex.slice(offset, offset + 2), 16) / 255),
  alpha: 1,
});
const dimension = (value: number): JsonObject => ({
  $type: 'dimension',
  $value: { value, unit: 'px' },
});
const text = (value: string): Uint8Array => new TextEncoder().encode(value);
const json = (value: unknown): Uint8Array => text(`${JSON.stringify(value, null, 2)}\n`);

function artifact(id: string, path: string, mediaType: string, bytes: Uint8Array): IImportArtifact {
  return { id, path, mediaType, bytes, sha256: createHash('sha256').update(bytes).digest('hex') };
}

/** Generate one explicit portable example; this tool never connects to a database. */
export async function generateOrbitArchive(root: string): Promise<void> {
  const source = join(root, 'tools/fixtures/orbit');
  const markdown = await readFile(join(source, 'README.md'), 'utf8');
  const base: JsonObject = {
    color: {
      $type: 'color',
      blue: {
        '50': { $value: color('#eff6ff') },
        '100': { $value: color('#dbeafe') },
        '500': { $value: color('#3b82f6') },
        '600': { $value: color('#2563eb') },
        '700': { $value: color('#1d4ed8') },
      },
      mint: { '500': { $value: color('#2dd4bf') } },
      ink: { '50': { $value: color('#f8fafc') }, '900': { $value: color('#0f172a') } },
      brand: {
        primary: {
          $value: '{color.blue.600}',
          $description: 'Primäre Markenfarbe im aktuellen Kontext.',
        },
      },
      action: {
        background: { $value: '{color.brand.primary}' },
        foreground: { $value: '{color.ink.50}' },
      },
      text: { primary: { $value: '{color.ink.900}' } },
      background: { canvas: { $value: '{color.ink.50}' } },
      accent: { $value: '{color.mint.500}' },
    },
    font: {
      family: { base: { $type: 'fontFamily', $value: ['Inter', 'sans-serif'] } },
      size: { body: dimension(14), heading: dimension(24) },
      weight: { medium: { $type: 'fontWeight', $value: 500 } },
    },
    space: { '1': dimension(4), '2': dimension(8), '4': dimension(16), '6': dimension(24) },
    radius: { medium: dimension(8), large: dimension(12) },
  };
  const dark: JsonObject = {
    color: {
      $type: 'color',
      brand: { primary: { $value: '{color.blue.500}' } },
      text: { primary: { $value: '{color.ink.50}' } },
      background: { canvas: { $value: '{color.ink.900}' } },
    },
  };
  const resolver: JsonObject = {
    version: '2025.10',
    sets: { base: { sources: [{ $ref: 'tokens/base.tokens.json' }] } },
    modifiers: {
      theme: {
        contexts: { light: [], dark: [{ $ref: 'tokens/dark.tokens.json' }] },
        default: 'light',
      },
    },
    resolutionOrder: [{ $ref: '#/sets/base' }, { $ref: '#/modifiers/theme' }],
  };
  const artifacts: IArchiveArtifacts = {
    originals: [
      artifact(
        'c93a2865-71e0-4c62-8d80-48a9b0030001',
        'README.md',
        'text/markdown',
        text(markdown),
      ),
      artifact(
        'c93a2865-71e0-4c62-8d80-48a9b0030002',
        'tokens/base.tokens.json',
        'application/json',
        json(base),
      ),
      artifact(
        'c93a2865-71e0-4c62-8d80-48a9b0030003',
        'tokens/dark.tokens.json',
        'application/json',
        json(dark),
      ),
      artifact(
        'c93a2865-71e0-4c62-8d80-48a9b0030004',
        'varynth.resolver.json',
        'application/json',
        json(resolver),
      ),
    ],
    assets: [
      artifact(
        'c93a2865-71e0-4c62-8d80-48a9b0030005',
        'assets/orbit-mark.svg',
        'image/svg+xml',
        new Uint8Array(await readFile(join(source, 'orbit-mark.svg'))),
      ),
    ],
  };
  const reference = ({ id, path, mediaType, sha256 }: IImportArtifact) => ({
    id,
    path,
    mediaType,
    sha256,
  });
  const document: DesignDocument = parseDesignDocument({
    schemaVersion: 1,
    tokenSets: [
      { id: 'base', name: 'Grundlagen', path: 'tokens/base.tokens.json', document: base },
      { id: 'dark', name: 'Dark-Kontext', path: 'tokens/dark.tokens.json', document: dark },
    ],
    resolver,
    contexts: [
      { id: 'light', label: 'Light', inputs: { theme: 'light' } },
      { id: 'dark', label: 'Dark', inputs: { theme: 'dark' } },
    ],
    components: [
      {
        id: 'button',
        name: 'Button',
        description: 'Primäre Aktion mit semantischer Farb- und Radiusbindung.',
        metadata: {
          kind: 'catalog',
          variants: [
            { name: 'Primary', state: 'default' },
            { name: 'Primary', state: 'disabled' },
          ],
        },
        bindings: [
          { property: 'background', tokenPath: 'color.action.background' },
          { property: 'foreground', tokenPath: 'color.action.foreground' },
          { property: 'borderRadius', tokenPath: 'radius.medium' },
        ],
      },
      {
        id: 'link',
        name: 'Link',
        description: 'Textverweis mit gemeinsamer Markenfarbe.',
        metadata: { kind: 'catalog', variants: [{ name: 'Default' }] },
        bindings: [{ property: 'color', tokenPath: 'color.brand.primary' }],
      },
      {
        id: 'badge',
        name: 'Badge',
        description: 'Kompakte Kennzeichnung mit semantischer Farbe.',
        metadata: { kind: 'catalog', variants: [{ name: 'Brand' }, { name: 'Neutral' }] },
        bindings: [
          { property: 'background', tokenPath: 'color.brand.primary' },
          { property: 'foreground', tokenPath: 'color.action.foreground' },
        ],
      },
    ],
    documents: [
      { id: 'start', title: 'Mit Orbit starten', markdown },
      {
        id: 'principles',
        title: 'Gestaltungsprinzipien',
        markdown:
          '# Gestaltungsprinzipien\n\nEine gemeinsame Bedeutung kann in Light und Dark unterschiedlich aussehen. Verwende semantische Aliasse, halte Originaldefinition und Auflösung zusammen und prüfe jede Änderung vor dem Speichern.\n',
      },
    ],
    assetRefs: artifacts.assets.map(reference),
    sourceRefs: artifacts.originals.map(reference),
    extensions: {
      'dev.varynth': {
        example: 'orbit',
        exampleVersion: 1,
        resolverPath: 'varynth.resolver.json',
        explicitlyImported: true,
      },
    },
  });
  for (const context of document.contexts) {
    const resolved = await resolveContext(document, context.id);
    if (
      resolved.diagnostics.some((diagnostic) => diagnostic.severity === 'error') ||
      resolved.tokens.length !== 24 ||
      resolved.tokens.filter((token) => token.references.length > 0).length !== 6
    ) {
      throw new Error(
        'The Orbit example must resolve exactly 24 tokens and six aliases in each context.',
      );
    }
  }
  const bytes = await exportProjectArchive(document, artifacts);
  const restored = await importProjectArchive({
    path: 'orbit.varynth.zip',
    mediaType: 'application/zip',
    bytes,
  });
  if (
    restored.diagnostics.some((diagnostic) => diagnostic.severity === 'error') ||
    restored.document.components.length !== 3 ||
    restored.document.contexts.length !== 2 ||
    restored.assets[0]?.sha256 !== artifacts.assets[0]?.sha256
  )
    throw new Error('The Orbit example failed canonical ZIP round-trip verification.');
  const output = join(root, 'apps/web/portal/public/examples');
  await mkdir(output, { recursive: true });
  await writeFile(join(output, 'orbit.varynth.zip'), bytes);
}
