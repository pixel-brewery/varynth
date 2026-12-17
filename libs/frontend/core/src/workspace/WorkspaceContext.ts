import { Injectable, signal } from '@angular/core';
import type { IWorkspaceNavigation } from './IWorkspaceNavigation';
/** Navigation metadata, independent of feature-owned API models and editable project state. */
export interface IWorkspaceSelection {
  id: string;
  name: string;
  revision: number;
  counts?: Readonly<Record<string, number>>;
}
@Injectable({ providedIn: 'root' })
export class WorkspaceContext {
  private readonly _selected = signal<IWorkspaceSelection | null>(null);
  private readonly _navigation = signal<IWorkspaceNavigation | null>(null);
  public readonly selected = this._selected.asReadonly();
  public readonly navigation = this._navigation.asReadonly();
  public select(value: IWorkspaceSelection | null): void {
    if (value?.id !== this._selected()?.id) this._navigation.set(null);
    this._selected.set(value ? structuredClone(value) : null);
  }
  public setNavigation(value: IWorkspaceNavigation | null): void {
    if (value && value.projectId !== this._selected()?.id) return;
    this._navigation.set(value ? structuredClone(value) : null);
  }
  public clearNavigation(projectId: string): void {
    if (this._navigation()?.projectId === projectId) this._navigation.set(null);
  }
}
