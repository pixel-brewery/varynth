import {
  DesignDomainError,
  createEmptyDocument,
  parseDesignDocument,
  validateDesignDocument,
} from '../domain/index.js';
import type { DesignDocument, DesignDiagnostic, JsonObject } from '../domain/index.js';
import {
  isArchive,
  makeArtifact,
  readArchive,
  readJson,
  readText,
  validateFiles,
} from './ImportFiles.js';
import { importProjectArchive } from './ProjectArchive.js';
import { importFigma } from './FigmaProfile.js';
import { importClaudePackage } from './ClaudePackageProfile.js';
import { importClaudeStructured } from './ClaudeStructuredProfile.js';
import {
  importDtcg,
  importMosaikMarkdown,
  importMosaikTheme,
  importTokensStudio,
} from './TokenProfiles.js';
import type { IImportInput, IImportPreview } from './ImportTypes.js';

function hasLegacyTokens(value: JsonObject): boolean {
  if (Object.hasOwn(value, 'value') && typeof value['type'] === 'string') return true;
  return Object.entries(value).some(
    ([key, entry]) =>
      !key.startsWith('$') &&
      entry &&
      typeof entry === 'object' &&
      !Array.isArray(entry) &&
      hasLegacyTokens(entry),
  );
}

/** Known Claude package files are consumed as data; component bundles are never loaded. */
function importClaude(
  files: IImportInput['files'],
  diagnostics: DesignDiagnostic[],
): DesignDocument {
  const structuredDocument = importClaudeStructured(files, diagnostics);
  if (structuredDocument) return structuredDocument;
  const packageDocument = importClaudePackage(files, diagnostics);
  if (packageDocument) return packageDocument;
  const readme = files.find((entry) => /(?:^|\/)README\.md$/i.test(entry.path));
  const tokens = files.find((entry) => /(?:^|\/)tokens\.json$/i.test(entry.path));
  const tokenDocumentation = files.find((entry) => /(?:^|\/)api\/tokens\.md$/i.test(entry.path));
  if (!readme || (!tokens && !tokenDocumentation))
    throw new DesignDomainError(
      'UNSUPPORTED_PROFILE',
      'A Claude package requires README.md and tokens.json or api/tokens.md.',
    );
  let document: DesignDocument;
  if (tokens) {
    const content = readJson(tokens);
    try {
      document =
        hasLegacyTokens(content) || Array.isArray(content['$themes'])
          ? importTokensStudio([tokens], diagnostics)
          : importDtcg([tokens], diagnostics);
    } catch (error) {
      if (!(error instanceof DesignDomainError) || error.code !== 'UNSUPPORTED_PROFILE')
        throw error;
      document = createEmptyDocument([{ id: 'default', label: 'Default', inputs: {} }]);
      diagnostics.push({
        severity: 'warning',
        code: 'CLAUDE_TOKENS_PRESERVED',
        message:
          'This Claude tokens.json structure is preserved verbatim but has no supported typed token mapping. No token values were invented.',
        path: tokens.path,
      });
    }
  } else {
    document = createEmptyDocument([{ id: 'default', label: 'Default', inputs: {} }]);
    diagnostics.push({
      severity: 'warning',
      code: 'CLAUDE_MARKDOWN_ONLY',
      message:
        'Token descriptions were preserved as Markdown; typed token values were not inferred from prose.',
    });
  }
  for (const file of files.filter((entry) => /\.md$/i.test(entry.path))) {
    const markdown = readText(file.bytes);
    document.documents.push({
      id: `document-${document.documents.length + 1}`,
      title: /^#\s+(.+)$/m.exec(markdown)?.[1] ?? file.path,
      markdown,
    });
    const component = /(?:^|\/)api\/components\/([^/]+)\.md$/i.exec(file.path);
    if (component)
      document.components.push({
        id: `component-${document.components.length + 1}`,
        name: component[1]!,
        metadata: { sourcePath: file.path, descriptionMarkdown: markdown },
        bindings: [],
      });
  }
  diagnostics.push({
    severity: 'warning',
    code: 'CLAUDE_FILE_PROFILE',
    message:
      'Imported the recognized README/api documentation, supported token JSON and assets. JavaScript bundles are retained as originals and never executed; this is not universal Claude export compatibility.',
  });
  return parseDesignDocument(document);
}

/** Prepare a complete, side-effect-free import proposal for the revision service. */
export async function previewImport(input: IImportInput): Promise<IImportPreview> {
  if (!['dtcg', 'tokens-studio', 'claude', 'mosaik', 'figma', 'varynth'].includes(input.format))
    throw new DesignDomainError(
      'UNSUPPORTED_FORMAT',
      'The selected import format is not supported.',
    );
  validateFiles(input.files);
  if (input.format === 'varynth') {
    if (input.files.length !== 1 || !isArchive(input.files[0]!))
      throw new DesignDomainError('UNSUPPORTED_PROFILE', 'Choose one Varynth project ZIP.');
    return importProjectArchive(input.files[0]!);
  }
  const archives = input.files.filter(isArchive);
  if (archives.length && input.files.length !== 1)
    throw new DesignDomainError(
      'UNSUPPORTED_PROFILE',
      'Choose either one ZIP or a set of ordinary files.',
    );
  const files = archives[0] ? readArchive(archives[0].bytes) : input.files;
  const diagnostics: DesignDiagnostic[] = [];
  let document: DesignDocument;
  switch (input.format) {
    case 'dtcg':
      document = importDtcg(files, diagnostics);
      break;
    case 'tokens-studio':
      document = importTokensStudio(files, diagnostics);
      break;
    case 'claude':
      document = importClaude(files, diagnostics);
      break;
    case 'figma':
      document = importFigma(files, diagnostics);
      break;
    case 'mosaik': {
      const theme = files.find((entry) => /\.json$/i.test(entry.path));
      document = theme
        ? importMosaikTheme(theme, diagnostics)
        : importMosaikMarkdown(files, diagnostics);
      break;
    }
  }
  const isAsset = (path: string): boolean =>
    /\.(?:svg|png|jpe?g|webp|woff2?|ttf|otf|pdf)$/i.test(path);
  const assets = files.filter((entry) => isAsset(entry.path)).map(makeArtifact);
  const originalFiles = archives[0]
    ? [...input.files, ...files.filter((entry) => !isAsset(entry.path))]
    : files.filter((entry) => !isAsset(entry.path));
  const originals = originalFiles.map(makeArtifact);
  if (new Set(originals.map((entry) => entry.path)).size !== originals.length)
    throw new DesignDomainError(
      'DUPLICATE_PATH',
      'The input archive name conflicts with one of its contents.',
    );
  const ref = ({ id, path, mediaType, sha256 }: (typeof originals)[number]) => ({
    id,
    path,
    mediaType,
    sha256,
  });
  document.sourceRefs = originals.map(ref);
  document.assetRefs = assets.map(ref);
  document = parseDesignDocument(document);
  diagnostics.push(...(await validateDesignDocument(document)));
  return { document, originals, assets, diagnostics };
}

export type {
  ImportFormat,
  IImportInput,
  IImportFile,
  IImportArtifact,
  IImportPreview,
  IArchiveArtifacts,
} from './ImportTypes.js';
export { IMPORT_LIMITS } from './ImportTypes.js';
