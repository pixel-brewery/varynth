import type { IImportFile } from '../../importers/ImportTypes.js';
import { IMPORT_LIMITS } from '../../importers/ImportTypes.js';
import type { IEncodedImportFile } from '../models/entities/IEncodedImportFile.js';
import { ProjectError } from '../models/errors/ProjectError.js';

/** Decode upload content without filesystem access, preserving canonical bytes. */
export function decodeImportFiles(files: readonly IEncodedImportFile[]): IImportFile[] {
  let total = 0;
  return files.map((file) => {
    const bytes = Buffer.from(file.base64, 'base64');
    total += bytes.length;
    if (
      bytes.toString('base64') !== file.base64 ||
      bytes.length > IMPORT_LIMITS.fileBytes ||
      total > IMPORT_LIMITS.inputBytes
    ) {
      throw new ProjectError('IMPORT_LIMIT', 'The upload is invalid or exceeds its content limit.');
    }
    return { path: file.path, mediaType: file.mediaType, bytes: Uint8Array.from(bytes) };
  });
}
