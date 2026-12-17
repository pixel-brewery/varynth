// #region Imports
import { computed, inject, Injectable } from '@angular/core';
import { asyncCommand, command, ViewPresenter } from '@pixel-brewery/presenter-angular';
import { projectsLoc } from '../../loc/projects.de';
import type { ProjectSection } from '../../models/ProjectSection';
import { ProjectDocumentEditor } from '../../state/ProjectDocumentEditor';
import { ProjectWorkspaceSession } from '../../state/ProjectWorkspaceSession';
// #endregion

/** Reads and edits the project's Markdown documentation pages. */
@Injectable()
export class ProjectDocumentationPresenter extends ViewPresenter {
  // #region Fields
  private readonly _session = inject(ProjectWorkspaceSession);
  private readonly _editor = inject(ProjectDocumentEditor);
  private readonly _navigate = asyncCommand<ProjectSection>((section) =>
    this._session.open(section),
  );
  private readonly _assistant = asyncCommand<void>(() => this._session.openAssistant());
  private readonly _select = command<string>((id) => this._editor.select(id));
  private readonly _save = asyncCommand<void>(() => this._editor.save(), this._editor.canSave);
  // #endregion

  // #region Properties
  public readonly loc = projectsLoc;
  public readonly project = this._session.project;
  public readonly documents = computed(() => this._session.project()?.document.documents ?? []);
  public readonly document = this._editor.selectedDocument;
  public readonly editing = this._editor.editing;
  public readonly changed = this._editor.changed;
  public readonly preview = this._editor.preview;

  public get form() {
    return this._editor.form;
  }
  public get navigateCommand() {
    return this._navigate;
  }
  public get assistantCommand() {
    return this._assistant;
  }
  public get selectCommand() {
    return this._select;
  }
  public get saveCommand() {
    return this._save;
  }
  // #endregion
}
