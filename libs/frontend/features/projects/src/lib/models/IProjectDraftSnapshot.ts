import type { ITokenDraft } from './ITokenDraft';
import type { ITextDraft } from './ITextDraft';

/** Exact document edits present before an asynchronous proposal commit starts. */
export interface IProjectDraftSnapshot {
  projectId: string;
  version: number;
  tokens: ReadonlyArray<{ key: string; draft: ITokenDraft }>;
  documents: ReadonlyArray<{ key: string; documentId: string; draft: ITextDraft }>;
}
