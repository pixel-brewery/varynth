/** A feature-owned navigation action rendered by the workspace shell. */
export interface IWorkspaceNavigationItem {
  readonly id: string;
  readonly label: string;
  readonly icon: string;
  readonly href: string;
  readonly active: boolean;
  readonly count?: number;
}
