import { unzipSync, zipSync } from 'fflate';
import { describe, expect, it } from 'vitest';
import { createEmptyDocument } from '../domain/DesignDocument.js';
import { previewImport } from './DesignImporter.js';
import { encodeText, readText, sha256 } from './ImportFiles.js';
import type { IImportArtifact } from './ImportTypes.js';
import {
  exportProjectArchive,
  exportProjectFiles,
  importProjectArchive,
} from './ProjectArchive.js';

const source = () => ({
  path: 'tokens.json',
  bytes: encodeText(
    JSON.stringify({
      size: {
        $type: 'dimension',
        medium: {
          $value: { value: 8, unit: 'px' },
          $extensions: { 'org.example': { untouched: true } },
        },
      },
    }),
  ),
});

describe('ProjectArchive', () => {
  it('uses saved reference order for stable file hashes and roundtrips independently of database row order', async () => {
    const artifact = (index: number, kind: string): IImportArtifact => {
      const bytes = encodeText(`${kind} ${index}`);
      return {
        id: `00000000-0000-4000-8000-${index.toString().padStart(12, '0')}`,
        path: `${kind}/${index}.txt`,
        bytes,
        mediaType: 'text/plain',
        sha256: sha256(bytes),
      };
    };
    const reference = ({ id, path, mediaType, sha256: hash }: IImportArtifact) => ({
      id,
      path,
      mediaType,
      sha256: hash,
    });
    const originals = [2, 1, 4, 3].map((index) => artifact(index, 'sources'));
    const assets = [6, 5, 8, 7].map((index) => artifact(index, 'assets'));
    const document = createEmptyDocument();
    document.sourceRefs = originals.slice(0, 2).map(reference);
    document.assetRefs = assets.slice(0, 2).map(reference);

    const files = await exportProjectFiles(document, { originals, assets });
    const reordered = { originals: [...originals].reverse(), assets: [...assets].reverse() };
    const repeated = await exportProjectFiles(document, reordered);
    const hashes = (entries: Record<string, Uint8Array>) =>
      Object.entries(entries).map(([path, bytes]) => [path, sha256(bytes)]);
    expect(hashes(repeated)).toEqual(hashes(files));
    const restored = await importProjectArchive({
      path: 'ordered.varynth.zip',
      bytes: await exportProjectArchive(document, reordered),
    });
    expect(restored.originals.map((entry) => entry.path)).toEqual([
      'sources/2.txt',
      'sources/1.txt',
      'sources/3.txt',
      'sources/4.txt',
    ]);
    expect(restored.assets.map((entry) => entry.path)).toEqual([
      'assets/6.txt',
      'assets/5.txt',
      'assets/7.txt',
      'assets/8.txt',
    ]);
    expect(restored.document.sourceRefs.map((entry) => entry.path)).toEqual(
      document.sourceRefs.map((entry) => entry.path),
    );
    expect(restored.document.assetRefs.map((entry) => entry.path)).toEqual(
      document.assetRefs.map((entry) => entry.path),
    );
  });

  it('roundtrips definitions, unknown extensions, documents, binary assets and original bytes', async () => {
    const imported = await previewImport({
      format: 'dtcg',
      files: [source(), { path: 'assets/font.woff2', bytes: new Uint8Array([0, 255, 7, 3]) }],
    });
    imported.document.documents.push({
      id: 'guide',
      title: 'Guide',
      markdown: '# Use semantic names',
    });
    imported.document.extensions['org.example'] = { version: 7 };
    const bytes = await exportProjectArchive(imported.document, imported);
    const restored = await previewImport({
      format: 'varynth',
      files: [{ path: 'project.zip', bytes }],
    });
    expect(restored.diagnostics.filter((entry) => entry.severity === 'error')).toEqual([]);
    expect(restored.document.tokenSets).toEqual(imported.document.tokenSets);
    expect(restored.document.resolver).toEqual(imported.document.resolver);
    expect(restored.document.extensions).toEqual(imported.document.extensions);
    expect(restored.document.documents).toEqual(imported.document.documents);
    expect(restored.originals[0]!.bytes).toEqual(imported.originals[0]!.bytes);
    expect(restored.assets[0]!.bytes).toEqual(imported.assets[0]!.bytes);
    expect(restored.document.assetRefs[0]!.id).not.toBe(imported.document.assetRefs[0]!.id);
    expect(restored.document.assetRefs[0]!.sha256).toBe(imported.document.assetRefs[0]!.sha256);
  });

  it('rejects missing referenced bytes before export', async () => {
    const imported = await previewImport({ format: 'dtcg', files: [source()] });
    await expect(
      exportProjectArchive(imported.document, { originals: [], assets: [] }),
    ).rejects.toThrow();
  });

  it('rejects unsupported native manifest versions', async () => {
    const imported = await previewImport({ format: 'dtcg', files: [source()] });
    const files = unzipSync(await exportProjectArchive(imported.document, imported));
    const manifest = JSON.parse(readText(files['varynth.project.json']!));
    manifest.version = 2;
    files['varynth.project.json'] = encodeText(JSON.stringify(manifest));
    await expect(
      previewImport({ format: 'varynth', files: [{ path: 'invalid.zip', bytes: zipSync(files) }] }),
    ).rejects.toThrow();
  });

  it('rejects a native archive whose declared original was removed', async () => {
    const imported = await previewImport({ format: 'dtcg', files: [source()] });
    const files = unzipSync(await exportProjectArchive(imported.document, imported));
    const preserved = Object.keys(files).find((path) => path.startsWith('preserved/original/'))!;
    delete files[preserved];
    await expect(
      previewImport({
        format: 'varynth',
        files: [{ path: 'incomplete.zip', bytes: zipSync(files) }],
      }),
    ).rejects.toThrow();
  });
});
