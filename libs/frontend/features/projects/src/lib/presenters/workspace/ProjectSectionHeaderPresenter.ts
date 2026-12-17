// #region Imports
import { computed, inject, Injectable } from '@angular/core';
import { asyncCommand, command, ViewPresenter } from '@pixel-brewery/presenter-angular';
import { projectsLoc } from '../../loc/projects.de';
import type { ProjectSection } from '../../models/ProjectSection';
import { ProjectCheckpointEditor } from '../../state/ProjectCheckpointEditor';
import { ProjectDocumentEditor } from '../../state/ProjectDocumentEditor';
import { ProjectRevisionHistory } from '../../state/ProjectRevisionHistory';
import { ProjectWorkspaceSession } from '../../state/ProjectWorkspaceSession';
// #endregion

/** Titles the current section and offers its primary section-level action. */
@Injectable()
export class ProjectSectionHeaderPresenter extends ViewPresenter {
  // #region Fields
  private readonly _session = inject(ProjectWorkspaceSession);
  private readonly _document = inject(ProjectDocumentEditor);
  private readonly _checkpoint = inject(ProjectCheckpointEditor);
  private readonly _history = inject(ProjectRevisionHistory);
  private readonly _navigate = asyncCommand<ProjectSection>((section) =>
    this._session.open(section),
  );
  private readonly _editDocument = command<void>(() => this._document.toggleEditing());
  private readonly _showCheckpoint = command<void>(() => this._checkpoint.toggle());
  // #endregion

  // #region Properties
  public readonly loc = projectsLoc;
  public readonly section = this._session.section;
  public readonly title = computed(() => projectsLoc[this._session.section()]);
  public readonly lead = computed(
    () =>
      ({
        overview: projectsLoc.overviewLead,
        tokens: projectsLoc.tokensLead,
        themes: projectsLoc.themesLead,
        components: projectsLoc.componentsLead,
        assets: projectsLoc.assetsLead,
        documentation: projectsLoc.docsLead,
        versions: projectsLoc.versionsLead,
        import: projectsLoc.importLead,
        settings: projectsLoc.settingsLead,
      })[this._session.section()],
  );
  public readonly hint = computed(
    () =>
      ({
        overview: projectsLoc.overviewHint,
        tokens: projectsLoc.tokensHint,
        themes: projectsLoc.themesHint,
        components: projectsLoc.componentsHint,
        assets: projectsLoc.assetsHint,
        documentation: projectsLoc.docsHint,
        versions: projectsLoc.versionsHint,
        import: projectsLoc.importHint,
        settings: projectsLoc.settingsHint,
      })[this._session.section()],
  );
  public readonly hasDocument = computed(() => !!this._document.selectedDocument());
  public readonly editingDocument = this._document.editing;
  /** The checkpoint action steps back while a proposal or the checkpoint form is shown. */
  public readonly checkpointSecondary = computed(
    () => !!this._history.proposal() || this._checkpoint.open(),
  );

  public get navigateCommand() {
    return this._navigate;
  }
  public get editDocumentCommand() {
    return this._editDocument;
  }
  public get showCheckpointCommand() {
    return this._showCheckpoint;
  }
  // #endregion
}
