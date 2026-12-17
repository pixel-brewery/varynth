// #region Imports
import { computed, inject, Injectable } from '@angular/core';
import { command, ViewPresenter } from '@pixel-brewery/presenter-angular';
import { projectsLoc } from '../../loc/projects.de';
import { ProjectTokenEditor } from '../../state/ProjectTokenEditor';
import { ProjectWorkspaceSession } from '../../state/ProjectWorkspaceSession';
import { ProjectWorkspaceViewMemory } from '../../state/ProjectWorkspaceViewMemory';
// #endregion

/** Lists the components bound to the selected token or its dependents in the active context. */
@Injectable()
export class TokenUsagePresenter extends ViewPresenter {
  // #region Fields
  private readonly _session = inject(ProjectWorkspaceSession);
  private readonly _editor = inject(ProjectTokenEditor);
  private readonly _memory = inject(ProjectWorkspaceViewMemory);
  private readonly _openComponent = command<string>((id) => {
    this._memory.selectComponent(id);
    void this._session.open('components');
  });
  private readonly _select = command<string>((id) => this._editor.select(id));
  // #endregion

  // #region Properties
  public readonly loc = projectsLoc;
  public readonly referencedBy = this._editor.referencedBy;
  public readonly components = computed(() => {
    const token = this._editor.selectedToken();
    if (!token) return [];
    const related = new Set([
      token.path,
      ...this._editor.referencedBy().map((entry) => entry.path),
    ]);
    return (this._session.project()?.document.components ?? []).filter((component) =>
      component.bindings.some(
        (binding) =>
          (!binding.contextId || binding.contextId === this._session.contextId()) &&
          related.has(binding.tokenPath),
      ),
    );
  });

  public get openComponentCommand() {
    return this._openComponent;
  }
  public get selectCommand() {
    return this._select;
  }
  // #endregion
}
