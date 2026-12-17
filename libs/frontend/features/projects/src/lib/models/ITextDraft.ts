/** A document or metadata edit with an explicit base revision. */
export interface ITextDraft {
  baseRevision: number;
  text: string;
}
