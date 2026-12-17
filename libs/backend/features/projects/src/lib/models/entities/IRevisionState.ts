import type { DesignDocument } from '../../../domain/index.js';
import type { IRevision } from './IRevision.js';

/** A historical document and its immutable revision metadata. */
export interface IRevisionState extends IRevision {
  document: DesignDocument;
}
