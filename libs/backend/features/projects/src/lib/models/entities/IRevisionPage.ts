import type { IRevision } from './IRevision.js';

/** A keyset-paginated immutable revision history. */
export interface IRevisionPage {
  items: IRevision[];
  nextBefore: number | null;
}
