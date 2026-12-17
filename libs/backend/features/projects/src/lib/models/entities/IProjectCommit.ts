import type { DesignDocument } from '../../../domain/index.js';
import type { IImportPreview, ImportFormat } from '../../../importers/ImportTypes.js';
import type { IProjectMetadataUpdate } from './IProjectMetadataUpdate.js';

/** A validated document proposal applied through the common head transaction. */
export interface IProjectCommit {
  document?: DesignDocument;
  metadata?: IProjectMetadataUpdate;
  message: string;
  label?: string;
  imported?: IImportPreview;
  importFormat?: ImportFormat;
  skipUnchanged?: boolean;
}
