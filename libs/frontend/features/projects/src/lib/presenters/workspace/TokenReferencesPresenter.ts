// #region Imports
import { computed, inject, Injectable } from '@angular/core';
import { command, ViewPresenter } from '@pixel-brewery/presenter-angular';
import { focusedTokenGraph } from '../../formatting/focusedTokenGraph';
import { projectsLoc } from '../../loc/projects.de';
import { ProjectTokenEditor } from '../../state/ProjectTokenEditor';
import { ProjectWorkspaceSession } from '../../state/ProjectWorkspaceSession';
// #endregion

/** Shows where the selected token's value comes from and which tokens depend on it. */
@Injectable()
export class TokenReferencesPresenter extends ViewPresenter {
  // #region Fields
  private readonly _session = inject(ProjectWorkspaceSession);
  private readonly _editor = inject(ProjectTokenEditor);
  private readonly _follow = command<string>((path) => this._editor.follow(path));
  private readonly _select = command<string>((id) => this._editor.select(id));
  // #endregion

  // #region Properties
  public readonly loc = projectsLoc;
  public readonly token = this._editor.selectedToken;
  public readonly referencedBy = this._editor.referencedBy;
  public readonly graph = computed(() =>
    focusedTokenGraph(this._editor.selectedToken(), this._session.allTokens()),
  );

  public get followCommand() {
    return this._follow;
  }
  public get selectCommand() {
    return this._select;
  }
  // #endregion
}
