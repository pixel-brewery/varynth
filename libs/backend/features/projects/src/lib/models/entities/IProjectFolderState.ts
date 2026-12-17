/** Local projection availability; this metadata never belongs to a portable design document. */
export interface IProjectFolderState {
  projectId: string;
  state: 'unbound' | 'pending' | 'synced' | 'conflict' | 'error';
  path: string | null;
  currentRevision: number;
  syncedRevision: number | null;
  error: { code: string; message: string } | null;
}
