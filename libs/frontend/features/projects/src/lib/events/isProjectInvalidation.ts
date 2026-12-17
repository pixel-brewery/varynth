/** Only the declared event shape can invalidate project-owned UI state. */
export function isProjectInvalidation(value: unknown): value is {
  type: 'projects.invalidated';
  projectId: string;
  revision: number;
  reason?: unknown;
} {
  return (
    typeof value === 'object' &&
    value !== null &&
    'type' in value &&
    value.type === 'projects.invalidated' &&
    'projectId' in value &&
    typeof value.projectId === 'string' &&
    'revision' in value &&
    typeof value.revision === 'number'
  );
}
