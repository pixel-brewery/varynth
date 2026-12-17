import type { DesignDocument, DesignDiagnostic } from '../domain/index.js';

export type ImportFormat = 'dtcg' | 'tokens-studio' | 'claude' | 'mosaik' | 'figma' | 'varynth';
export interface IImportFile {
  path: string;
  bytes: Uint8Array;
  mediaType?: string;
}
export interface IImportArtifact {
  id: string;
  path: string;
  bytes: Uint8Array;
  mediaType: string;
  sha256: string;
}
export interface IImportInput {
  format: ImportFormat;
  files: IImportFile[];
}
export interface IImportPreview {
  document: DesignDocument;
  originals: IImportArtifact[];
  assets: IImportArtifact[];
  diagnostics: DesignDiagnostic[];
}
export interface IArchiveArtifacts {
  originals: IImportArtifact[];
  assets: IImportArtifact[];
}

export const IMPORT_LIMITS = Object.freeze({
  inputBytes: 32 * 1024 * 1024,
  expandedBytes: 64 * 1024 * 1024,
  fileBytes: 16 * 1024 * 1024,
  inputFiles: 512,
  archiveEntries: 4_096,
});
