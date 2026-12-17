/** Persisted project metadata, independent of the HTTP representation. */
export interface IProject {
  id: string;
  name: string;
  namespace: string;
  currentRevision: number;
  archivedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}
