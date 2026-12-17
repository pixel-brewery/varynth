export interface IAssistantContext {
  projectId: string;
  name: string;
  baseRevision: number;
  source: 'working-copy' | 'saved';
  initialText: string;
  workingCopyFingerprint: string | null;
}
