import type { IProjectResponse } from '../../api/models/IProjectResponse';
import type { ProjectSection } from './ProjectSection';

/** Why the workspace releases project-bound state. */
export type ProjectWorkspaceLeaveReason = 'route' | 'project' | 'deleted' | 'disposed';

/**
 * Lifecycle hooks a workspace-scoped editor registers with the session, so the session can
 * hydrate, persist and release editors without knowing them.
 */
export interface IProjectWorkspaceParticipant {
  /** Restores editor input from an accepted project and its saved drafts. */
  accept?(project: IProjectResponse): void;
  /** Runs after the selected contexts resolved for the accepted project. */
  resolved?(): void;
  /** Persists unsaved input to the draft store. */
  remember?(): void;
  /** Persists context-bound input before the active context changes. */
  leaveContext?(): void;
  /** Loads what the entered section needs. */
  enterSection?(project: IProjectResponse | null, section: ProjectSection): Promise<void> | void;
  /** Releases project-bound state when the workspace leaves a route, project or lifetime. */
  leave?(reason: ProjectWorkspaceLeaveReason): void;
}
