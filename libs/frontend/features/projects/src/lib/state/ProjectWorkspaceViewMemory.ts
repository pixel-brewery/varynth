// #region Imports
import { Injectable, signal } from '@angular/core';
// #endregion

/** Keeps the inspector tab and component choices while the workspace switches sections. */
@Injectable()
export class ProjectWorkspaceViewMemory {
  // #region Fields
  private readonly _inspectorTab = signal<'properties' | 'usage'>('properties');
  private readonly _componentDisabled = signal(false);
  private readonly _selectedComponentId = signal('');
  // #endregion

  // #region Properties
  public readonly inspectorTab = this._inspectorTab.asReadonly();
  public readonly componentDisabled = this._componentDisabled.asReadonly();
  public readonly selectedComponentId = this._selectedComponentId.asReadonly();
  // #endregion

  // #region Methods
  public showInspectorTab(tab: 'properties' | 'usage'): void {
    this._inspectorTab.set(tab);
  }

  public showComponentDisabled(disabled: boolean): void {
    this._componentDisabled.set(disabled);
  }

  public selectComponent(id: string): void {
    this._selectedComponentId.set(id);
  }
  // #endregion
}
