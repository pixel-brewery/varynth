/** An immutable revision's metadata. */
export interface IRevision {
  id: string;
  projectId: string;
  number: number;
  label: string | null;
  message: string;
  createdAt: Date;
}
