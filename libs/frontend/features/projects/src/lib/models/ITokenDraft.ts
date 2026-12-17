/** An edit retains its original revision even when newer server state arrives. */
export interface ITokenDraft {
  projectId: string;
  contextId: string;
  setId: string;
  path: string;
  baseRevision: number;
  valueText: string;
}
