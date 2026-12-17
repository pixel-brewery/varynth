// #region Imports
import { computed, inject, Injectable } from '@angular/core';
import type { IColorChangedEventDetail } from '@pixel-brewery/mosaik-elements-foundation/controls';
import { asyncCommand, command, ViewPresenter } from '@pixel-brewery/presenter-angular';
import { exactColorHex } from '../../formatting/tokenText';
import { projectsLoc } from '../../loc/projects.de';
import { ProjectTokenEditor } from '../../state/ProjectTokenEditor';
import { ProjectWorkspaceSession } from '../../state/ProjectWorkspaceSession';
// #endregion

/** Edits the selected token's value in the active context and saves it against its revision. */
@Injectable()
export class TokenValueEditorPresenter extends ViewPresenter {
  // #region Fields
  private readonly _session = inject(ProjectWorkspaceSession);
  private readonly _editor = inject(ProjectTokenEditor);
  private readonly _chooseColor = command<IColorChangedEventDetail | null | undefined>((detail) =>
    this._editor.chooseColor(detail),
  );
  private readonly _discard = command<void>(() => this._editor.discard());
  private readonly _save = asyncCommand<void>(() => this._editor.save(), this._editor.canSave);
  // #endregion

  // #region Properties
  public readonly loc = projectsLoc;
  public readonly token = this._editor.selectedToken;
  public readonly editable = this._editor.editable;
  public readonly alias = this._editor.alias;
  public readonly changed = this._editor.changed;
  public readonly inputValid = this._editor.inputValid;
  public readonly base = this._editor.base;
  public readonly canWrite = this._session.canWrite;
  public readonly contextLabel = this._session.contextLabel;
  public readonly currentRevision = computed(() => this._session.project()?.currentRevision);
  public readonly color = computed(() => {
    const token = this._editor.selectedToken();
    return token?.type === 'color' ? exactColorHex(token.value) : null;
  });
  public readonly multiline = computed(() => {
    const token = this._editor.selectedToken();
    return !!token && typeof token.rawValue === 'object' && exactColorHex(token.rawValue) === null;
  });

  public get form() {
    return this._editor.form;
  }
  public get chooseColorCommand() {
    return this._chooseColor;
  }
  public get discardCommand() {
    return this._discard;
  }
  public get saveCommand() {
    return this._save;
  }
  // #endregion
}
