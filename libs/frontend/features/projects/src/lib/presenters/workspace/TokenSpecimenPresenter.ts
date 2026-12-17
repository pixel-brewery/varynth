// #region Imports
import { computed, inject, Injectable } from '@angular/core';
import { ViewPresenter } from '@pixel-brewery/presenter-angular';
import { tokenSpecimen } from '../../formatting/tokenSpecimen';
import { projectsLoc } from '../../loc/projects.de';
import { ProjectTokenEditor } from '../../state/ProjectTokenEditor';
// #endregion

/** Derives the bounded visual specimen of the selected token's resolved value. */
@Injectable()
export class TokenSpecimenPresenter extends ViewPresenter {
  // #region Fields
  private readonly _editor = inject(ProjectTokenEditor);
  // #endregion

  // #region Properties
  public readonly loc = projectsLoc;
  public readonly token = this._editor.selectedToken;
  public readonly specimen = computed(() => {
    const token = this._editor.selectedToken();
    return token ? tokenSpecimen(token.type, token.path, token.value) : null;
  });
  // #endregion
}
