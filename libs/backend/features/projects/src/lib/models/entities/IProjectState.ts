import type { DesignDocument } from '../../../domain/index.js';
import type { IProject } from './IProject.js';

/** The project head and its actual immutable document. */
export interface IProjectState extends IProject {
  document: DesignDocument;
}
