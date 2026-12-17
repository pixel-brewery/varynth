import { zipSync } from 'fflate';
import { describe, expect, it } from 'vitest';
import { createEmptyDocument, parseDesignDocument } from '../domain/DesignDocument.js';
import { previewImport } from './DesignImporter.js';
import { encodeText, readArchive, sha256, validateFiles } from './ImportFiles.js';
import type { IImportArtifact, IImportFile } from './ImportTypes.js';
import { IMPORT_LIMITS } from './ImportTypes.js';
import { exportProjectArchive, importProjectArchive } from './ProjectArchive.js';

function archiveFiles(count: number): Record<string, Uint8Array> {
  return Object.fromEntries(
    Array.from({ length: count }, (_, index) => [
      `sources/module-${index}.txt`,
      encodeText(`preserved source ${index}`),
    ]),
  );
}

function preservedSources(count: number): IImportArtifact[] {
  const bytes = encodeText('preserved source');
  const hash = sha256(bytes);
  return Array.from({ length: count }, (_, index) => ({
    id: `00000000-0000-4000-8000-${(index + 1).toString(16).padStart(12, '0')}`,
    path: `sources/module-${index}.txt`,
    bytes,
    mediaType: 'text/plain',
    sha256: hash,
  }));
}

function fileReference(file: IImportArtifact) {
  return { id: file.id, path: file.path, mediaType: file.mediaType, sha256: file.sha256 };
}

describe('ImportTypes archive budgets', () => {
  it('keeps selected input files capped at 512 independently of ZIP entries', () => {
    const files: IImportFile[] = Array.from({ length: 513 }, (_, index) => ({
      path: `file-${index}.txt`,
      bytes: encodeText('source'),
    }));

    expect(() => validateFiles(files.slice(0, 512))).not.toThrow();
    expect(() => validateFiles(files)).toThrowError(
      expect.objectContaining({ code: 'IMPORT_LIMIT' }),
    );
  });

  it('keeps the selected input byte budget at 32 MiB', () => {
    const bytes = new Uint8Array(16 * 1024 * 1024);
    const files: IImportFile[] = [
      { path: 'first.bin', bytes },
      { path: 'second.bin', bytes },
      { path: 'third.bin', bytes: new Uint8Array([1]) },
    ];

    expect(() => validateFiles(files.slice(0, 2))).not.toThrow();
    expect(() => validateFiles(files)).toThrowError(
      expect.objectContaining({ code: 'IMPORT_LIMIT' }),
    );
  });

  it('accepts 4096 ZIP entries and rejects the next entry before returning content', () => {
    const files = archiveFiles(4_096);
    const accepted = readArchive(zipSync(files, { level: 0 }));
    expect(accepted).toHaveLength(4_096);
    expect(accepted.at(-1)?.bytes).toEqual(files['sources/module-4095.txt']);

    files['sources/overflow.txt'] = encodeText('overflow');
    expect(() => readArchive(zipSync(files, { level: 0 }))).toThrowError(
      expect.objectContaining({ code: 'ARCHIVE_LIMIT' }),
    );
  });

  it.each(['file', 'expanded'] as const)(
    'retains the %s byte budget before ZIP inflation',
    (budget) => {
      const files = archiveFiles(budget === 'file' ? 1 : 5);
      const bytes = zipSync(files, { level: 0 });
      const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
      let central = view.getUint32(bytes.length - 22 + 16, true);
      for (let index = 0; index < Object.keys(files).length; index++) {
        view.setUint32(central + 24, 16 * 1024 * 1024 + (budget === 'file' ? 1 : 0), true);
        central +=
          46 +
          view.getUint16(central + 28, true) +
          view.getUint16(central + 30, true) +
          view.getUint16(central + 32, true);
      }

      expect(() => readArchive(bytes)).toThrowError(
        expect.objectContaining({ code: 'ARCHIVE_LIMIT' }),
      );
      expect(IMPORT_LIMITS.fileBytes).toBe(16 * 1024 * 1024);
      expect(IMPORT_LIMITS.expandedBytes).toBe(64 * 1024 * 1024);
    },
  );

  it('preserves every source from a 1386-entry ZIP through native export and restore', async () => {
    const files = archiveFiles(1_385);
    files['tokens.json'] = encodeText(JSON.stringify({ scale: { $type: 'number', $value: 8 } }));
    const archive = zipSync(files, { level: 0 });

    const imported = await previewImport({
      format: 'dtcg',
      files: [{ path: 'download.zip', bytes: archive }],
    });
    expect(imported.diagnostics.filter((entry) => entry.severity === 'error')).toEqual([]);
    expect(imported.document.sourceRefs).toHaveLength(1_387);
    expect(imported.originals.find((entry) => entry.path === 'download.zip')?.bytes).toEqual(
      archive,
    );
    const restored = await importProjectArchive({
      path: 'restored.varynth.zip',
      bytes: await exportProjectArchive(imported.document, imported),
    });

    expect(restored.originals.map((entry) => [entry.path, entry.sha256])).toEqual(
      imported.originals.map((entry) => [entry.path, entry.sha256]),
    );
    expect(restored.document.tokenSets).toEqual(imported.document.tokenSets);
    expect(
      restored.originals.find((entry) => entry.path === 'sources/module-1384.txt')?.bytes,
    ).toEqual(files['sources/module-1384.txt']);
  });

  it('allows 4096 preserved source references and rejects an additional reference', () => {
    const document = createEmptyDocument();
    document.sourceRefs = preservedSources(4_096).map(fileReference);
    expect(parseDesignDocument(document).sourceRefs).toHaveLength(4_096);

    document.sourceRefs.push(fileReference(preservedSources(4_097).at(-1)!));
    expect(() => parseDesignDocument(document)).toThrowError(
      expect.objectContaining({ code: 'INVALID_DOCUMENT' }),
    );
  });

  it('counts the manifest, resolver and generated token source in the 4096-entry export limit', async () => {
    const document = createEmptyDocument();
    const originals = preservedSources(4_093);
    document.sourceRefs = originals.map(fileReference);

    const bytes = await exportProjectArchive(document, { originals, assets: [] });
    const exported = readArchive(bytes);
    expect(exported).toHaveLength(4_096);
    expect(exported.map((entry) => entry.path)).toEqual(
      expect.arrayContaining([
        'varynth.project.json',
        'varynth.resolver.json',
        'tokens/base.tokens.json',
      ]),
    );
    const restored = await importProjectArchive({ path: 'bounded.varynth.zip', bytes });
    expect(restored.document.sourceRefs).toHaveLength(4_093);
    expect(restored.originals.map((entry) => entry.sha256)).toEqual(
      originals.map((entry) => entry.sha256),
    );

    const overflow = preservedSources(4_094).at(-1)!;
    originals.push(overflow);
    document.sourceRefs.push(fileReference(overflow));
    await expect(exportProjectArchive(document, { originals, assets: [] })).rejects.toThrowError(
      expect.objectContaining({ code: 'ARCHIVE_LIMIT' }),
    );
  });
});
