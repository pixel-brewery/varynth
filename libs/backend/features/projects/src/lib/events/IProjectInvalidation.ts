/** An advisory invalidation; clients reread the authoritative project head. */
export interface IProjectInvalidation {
  type: 'projects.invalidated';
  projectId: string;
  revision: number;
  reason:
    | 'created'
    | 'metadata'
    | 'revision'
    | 'token'
    | 'imported'
    | 'duplicated'
    | 'deleted'
    | 'folder';
}
