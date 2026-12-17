import type { IDesignDocument } from '../../api/models/IDesignDocument';

/** A window-local AI context; the backend remains authoritative for any commit. */
export interface IProjectWorkingCopy {
  projectId: string;
  name: string;
  baseRevision: number;
  document: IDesignDocument;
  hasDrafts: boolean;
  stale: boolean;
  invalidDrafts: boolean;
  pendingImport: boolean;
}
