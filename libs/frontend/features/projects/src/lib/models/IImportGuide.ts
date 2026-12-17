import type { IImportPreviewRequest } from '../../api/models/IImportPreviewRequest';

/** Read-only help content; choosing a guide never changes an import request. */
export interface IImportGuide {
  readonly format: IImportPreviewRequest['format'];
  readonly label: string;
  readonly where: string;
  readonly steps: readonly string[];
  readonly files: string;
  readonly importSteps: string;
  readonly availability: string;
  readonly prompt?: string;
  readonly sources: readonly { readonly label: string; readonly href: string }[];
}
