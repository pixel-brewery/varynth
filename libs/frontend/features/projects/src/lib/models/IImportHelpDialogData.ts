import type { IImportPreviewRequest } from '../../api/models/IImportPreviewRequest';

/** Opens the import help on the guide of the format the import form currently names. */
export interface IImportHelpDialogData {
  readonly format: IImportPreviewRequest['format'];
}
