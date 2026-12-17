import { randomUUID } from 'node:crypto';
import { zipSync } from 'fflate';
import { z } from 'zod';
import {
  assertSafePath,
  DesignDomainError,
  parseDesignDocument,
  remapBlobReferences,
  SnapshotSchema,
  validateDesignDocument,
} from '../domain/index.js';
import type { DesignDocument } from '../domain/index.js';
import { encodeText, readArchive, readJson, sha256 } from './ImportFiles.js';
import { IMPORT_LIMITS } from './ImportTypes.js';
import type {
  IArchiveArtifacts,
  IImportArtifact,
  IImportFile,
  IImportPreview,
} from './ImportTypes.js';

const manifestPath = 'varynth.project.json';
const ArchivedFileSchema = z.strictObject({
  kind: z.enum(['original', 'asset']),
  id: z.string().min(1).max(160),
  path: z.string().min(1).max(512),
  entryPath: z.string().min(1).max(512),
  mediaType: z.string().min(1).max(160),
  sha256: z.string().regex(/^[a-f\d]{64}$/),
});
const ArchiveManifestSchema = z.strictObject({
  format: z.literal('varynth-project'),
  version: z.literal(1),
  document: SnapshotSchema,
  files: z.array(ArchivedFileSchema).max(IMPORT_LIMITS.archiveEntries),
});

function requireReferences(document: DesignDocument, artifacts: IArchiveArtifacts): void {
  for (const [references, files] of [
    [document.sourceRefs, artifacts.originals],
    [document.assetRefs, artifacts.assets],
  ] as const) {
    for (const reference of references) {
      const file = files.find((entry) => entry.id === reference.id);
      if (
        !file ||
        file.path !== reference.path ||
        file.sha256 !== reference.sha256 ||
        file.mediaType !== reference.mediaType
      ) {
        throw new DesignDomainError(
          'INCOMPLETE_ARCHIVE',
          'A referenced original or asset is missing or inconsistent.',
        );
      }
    }
  }
}

/** Materialize canonical portable files for one validated immutable document. */
export async function exportProjectFiles(
  input: DesignDocument,
  artifacts: IArchiveArtifacts,
): Promise<Record<string, Uint8Array>> {
  const document = parseDesignDocument(input);
  const diagnostics = await validateDesignDocument(document);
  if (diagnostics.some((entry) => entry.severity === 'error'))
    throw new DesignDomainError(
      'INVALID_DOCUMENT',
      'An invalid document cannot be exported as a valid project.',
      diagnostics,
    );
  requireReferences(document, artifacts);
  const entries: Record<string, Uint8Array> = Object.create(null) as Record<string, Uint8Array>;
  const manifestFiles: z.infer<typeof ArchivedFileSchema>[] = [];
  let expanded = 0;
  const add = (path: string, bytes: Uint8Array): void => {
    assertSafePath(path);
    if (Object.hasOwn(entries, path))
      throw new DesignDomainError('ARCHIVE_PATH_CONFLICT', 'Archive paths must be unique.');
    expanded += bytes.length;
    if (bytes.length > IMPORT_LIMITS.fileBytes || expanded > IMPORT_LIMITS.expandedBytes)
      throw new DesignDomainError('ARCHIVE_LIMIT', 'The project exceeds export limits.');
    entries[path] = bytes;
  };
  for (const [kind, files, references] of [
    ['original', artifacts.originals, document.sourceRefs],
    ['asset', artifacts.assets, document.assetRefs],
  ] as const) {
    const ids = new Set<string>();
    // Reference order belongs to the saved document; database row order does not.
    // Preserve it through native restore and append unreferenced files stably.
    const positions = new Map(references.map((reference, index) => [reference.id, index]));
    const ordered = [...files].sort((left, right) => {
      const difference =
        (positions.get(left.id) ?? files.length) - (positions.get(right.id) ?? files.length);
      return difference || (left.id < right.id ? -1 : left.id > right.id ? 1 : 0);
    });
    for (const file of ordered) {
      assertSafePath(file.path);
      if (ids.has(file.id) || file.sha256 !== sha256(file.bytes))
        throw new DesignDomainError(
          'INVALID_ARTIFACT',
          'A preserved file has a duplicate identity or failed its checksum.',
        );
      ids.add(file.id);
      const entryPath = `preserved/${kind}/${file.id}-${file.sha256}.bin`;
      add(entryPath, file.bytes);
      manifestFiles.push({
        kind,
        id: file.id,
        path: file.path,
        mediaType: file.mediaType,
        sha256: file.sha256,
        entryPath,
      });
    }
  }
  // Token sources are also usable without unpacking the internal preservation area.
  for (const set of document.tokenSets)
    add(set.path, encodeText(JSON.stringify(set.document, null, 2)));
  const importerMetadata = document.extensions['dev.varynth'];
  const resolverPath =
    importerMetadata &&
    typeof importerMetadata === 'object' &&
    !Array.isArray(importerMetadata) &&
    typeof importerMetadata['resolverPath'] === 'string'
      ? importerMetadata['resolverPath']
      : 'varynth.resolver.json';
  add(resolverPath, encodeText(JSON.stringify(document.resolver, null, 2)));
  add(
    manifestPath,
    encodeText(
      JSON.stringify(
        { format: 'varynth-project', version: 1, document, files: manifestFiles },
        null,
        2,
      ) + '\n',
    ),
  );
  if (Object.keys(entries).length > IMPORT_LIMITS.archiveEntries)
    throw new DesignDomainError('ARCHIVE_LIMIT', 'The project contains too many archive entries.');
  return entries;
}

/** Export exactly one validated immutable document and its owned file contents. */
export async function exportProjectArchive(
  input: DesignDocument,
  artifacts: IArchiveArtifacts,
): Promise<Uint8Array> {
  const entries = await exportProjectFiles(input, artifacts);
  const bytes = zipSync(entries, { level: 6 });
  if (bytes.length > IMPORT_LIMITS.inputBytes)
    throw new DesignDomainError(
      'ARCHIVE_LIMIT',
      'The compressed project exceeds the archive limit.',
    );
  return bytes;
}

/** Restore native format v1; archived blob identities never leak into another project. */
export async function importProjectArchive(file: IImportFile): Promise<IImportPreview> {
  const files = readArchive(file.bytes);
  const manifestFile = files.find((entry) => entry.path === manifestPath);
  if (!manifestFile)
    throw new DesignDomainError('UNSUPPORTED_PROFILE', 'The ZIP has no Varynth project manifest.');
  const parsed = ArchiveManifestSchema.safeParse(readJson(manifestFile));
  if (!parsed.success)
    throw new DesignDomainError(
      'INVALID_MANIFEST',
      'The Varynth project manifest or version is not supported.',
    );
  const manifest = parsed.data;
  const originals: IImportArtifact[] = [];
  const assets: IImportArtifact[] = [];
  const mappings = {
    sources: Object.create(null) as Record<string, string>,
    assets: Object.create(null) as Record<string, string>,
  };
  const usedEntries = new Set<string>();
  for (const entry of manifest.files) {
    assertSafePath(entry.path);
    assertSafePath(entry.entryPath);
    const mapping = entry.kind === 'original' ? mappings.sources : mappings.assets;
    if (Object.hasOwn(mapping, entry.id) || usedEntries.has(entry.entryPath))
      throw new DesignDomainError(
        'INVALID_MANIFEST',
        'The manifest contains duplicate file references.',
      );
    usedEntries.add(entry.entryPath);
    const content = files.find((candidate) => candidate.path === entry.entryPath);
    if (!content || sha256(content.bytes) !== entry.sha256)
      throw new DesignDomainError(
        'ARCHIVE_INTEGRITY',
        'A declared original or asset is missing or corrupt.',
      );
    const id = randomUUID();
    mapping[entry.id] = id;
    (entry.kind === 'original' ? originals : assets).push({
      id,
      path: entry.path,
      bytes: content.bytes,
      mediaType: entry.mediaType,
      sha256: entry.sha256,
    });
  }
  requireReferences(manifest.document, {
    originals: originals.map((entry) => ({
      ...entry,
      id: Object.keys(mappings.sources).find((id) => mappings.sources[id] === entry.id)!,
    })),
    assets: assets.map((entry) => ({
      ...entry,
      id: Object.keys(mappings.assets).find((id) => mappings.assets[id] === entry.id)!,
    })),
  });
  const document = remapBlobReferences(manifest.document, mappings);
  const diagnostics = await validateDesignDocument(document);
  // Native archives already carry their original vendor files; do not recursively
  // preserve each exported Varynth ZIP inside the next one.
  return { document, originals, assets, diagnostics };
}
