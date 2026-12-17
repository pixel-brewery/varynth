import type { ProjectFolderJournal } from '../../folders/ProjectFolderJournal.js';
import type { IProjectFolderState } from './IProjectFolderState.js';

/** Host-local binding and the bounded journal needed to resume interrupted writes. */
export interface IProjectFolderBinding {
  id: string;
  projectId: string;
  path: string;
  syncedRevision: number | null;
  error: IProjectFolderState['error'];
  journal: ProjectFolderJournal;
}
