import type { IWorkspaceNavigationItem } from './IWorkspaceNavigationItem';

/** UI metadata only; the shell never imports feature documents or API models. */
export interface IWorkspaceNavigation {
  readonly projectId: string;
  readonly items: readonly IWorkspaceNavigationItem[];
  readonly note?: string;
}
