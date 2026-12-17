// #region Imports
import { computed, inject, Injectable } from '@angular/core';
import { asyncCommand, command, ViewPresenter } from '@pixel-brewery/presenter-angular';
import { projectsLoc } from '../../loc/projects.de';
import { ProjectTokenEditor } from '../../state/ProjectTokenEditor';
import { ProjectWorkspaceSession } from '../../state/ProjectWorkspaceSession';
import { ProjectWorkspaceViewMemory } from '../../state/ProjectWorkspaceViewMemory';
// #endregion

/** Frames the selected token and switches between its properties and its usage. */
@Injectable()
export class TokenInspectorPresenter extends ViewPresenter {
  // #region Fields
  private readonly _session = inject(ProjectWorkspaceSession);
  private readonly _editor = inject(ProjectTokenEditor);
  private readonly _memory = inject(ProjectWorkspaceViewMemory);
  private readonly _showTab = command<'properties' | 'usage'>((tab) =>
    this._memory.showInspectorTab(tab),
  );
  private readonly _assistant = asyncCommand<void>(() => this._session.openAssistant());
  // #endregion

  // #region Properties
  public readonly loc = projectsLoc;
  public readonly token = this._editor.selectedToken;
  public readonly changed = this._editor.changed;
  public readonly alias = this._editor.alias;
  public readonly tab = this._memory.inspectorTab;
  public readonly title = computed(
    () => this._editor.selectedToken()?.path.split('.').slice(-2).join('.') ?? '',
  );

  public get showTabCommand() {
    return this._showTab;
  }
  public get assistantCommand() {
    return this._assistant;
  }
  // #endregion
}
