import type { IImportPreviewRequest } from '../../api/models/IImportPreviewRequest';
import type { IImportPreviewResponse } from '../../api/models/IImportPreviewResponse';

/** Window-local file selection and reviewed proposal with a fixed head revision. */
export interface IImportDraft {
  format: IImportPreviewRequest['format'];
  files: IImportPreviewRequest['files'];
  baseRevision: number;
  preview: IImportPreviewResponse | null;
}
