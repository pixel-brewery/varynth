import type { IProjectState } from './IProjectState.js';

/** Whether a successful transaction actually moved the project head. */
export interface IProjectMutationResult {
  project: IProjectState;
  changed: boolean;
}
