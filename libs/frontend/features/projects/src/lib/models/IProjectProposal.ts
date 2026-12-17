import type { IDesignDocument } from '../../api/models/IDesignDocument';

/** A reviewable full-document proposal, never an automatically applied edit. */
export interface IProjectProposal {
  projectId: string;
  baseRevision: number;
  document: IDesignDocument;
  message: string;
}
