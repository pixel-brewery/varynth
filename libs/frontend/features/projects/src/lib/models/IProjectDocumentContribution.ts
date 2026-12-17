import type { IDesignDocument } from '../../api/models/IDesignDocument';

/** A working-copy document that editors amend with their unsaved input. */
export interface IProjectDocumentContribution {
  readonly document: IDesignDocument;
  invalidDrafts: boolean;
  stale: boolean;
}
