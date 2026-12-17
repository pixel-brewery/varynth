// #region Imports
import { computed, effect, inject, Injectable, untracked } from '@angular/core';
import { applyDraftToken } from '../formatting/applyDraftToken';
import type { IProjectDocumentContribution } from '../models/IProjectDocumentContribution';
import { ProjectCheckpointEditor } from './ProjectCheckpointEditor';
import { ProjectDocumentEditor } from './ProjectDocumentEditor';
import { ProjectDraftStore } from './ProjectDraftStore';
import { ProjectImportFlow } from './ProjectImportFlow';
import { ProjectMetadataEditor } from './ProjectMetadataEditor';
import { ProjectTokenEditor } from './ProjectTokenEditor';
import { ProjectWorkspaceSession } from './ProjectWorkspaceSession';
import { ProjectWorkspaceStore } from './ProjectWorkspaceStore';
// #endregion

/**
 * Combines every editor's unsaved input into the published working copy the assistant and plugins
 * read, and owns the project-wide draft state and discard.
 */
@Injectable()
export class ProjectWorkingCopy {
  // #region Fields
  private readonly _session = inject(ProjectWorkspaceSession);
  private readonly _drafts = inject(ProjectDraftStore);
  private readonly _working = inject(ProjectWorkspaceStore);
  private readonly _token = inject(ProjectTokenEditor);
  private readonly _document = inject(ProjectDocumentEditor);
  private readonly _metadata = inject(ProjectMetadataEditor);
  private readonly _checkpoint = inject(ProjectCheckpointEditor);
  private readonly _import = inject(ProjectImportFlow);
  // #endregion

  // #region Ctor
  public constructor() {
    effect(() => {
      const project = this._session.project();
      this._token.value();
      this._document.markdown();
      this._metadata.values();
      this._session.externalStale();
      if (project) {
        this._drafts.hasDraft(project.id);
        untracked(() => this.publish());
      }
    });
  }
  // #endregion

  // #region Properties
  public readonly hasDrafts = computed(
    () =>
      !!this._session.project() &&
      (this._drafts.hasDraft(this._session.id()) ||
        this._token.changed() ||
        this._document.changed() ||
        this._metadata.changed()),
  );
  public readonly stale = computed(
    () =>
      this._session.externalStale() ||
      this._token.stale() ||
      this._document.stale() ||
      this._metadata.stale() ||
      this._checkpoint.stale() ||
      this._import.stale(),
  );
  // #endregion

  // #region Methods
  public async discardAll(): Promise<void> {
    this._drafts.discard(this._session.id());
    this._token.reset();
    this._document.reset();
    this._metadata.reset();
    this._checkpoint.reset();
    this._import.reset();
    await this._session.loadProject(false);
  }

  private publish(): void {
    const project = this._session.project();
    if (!project) return;
    const contribution: IProjectDocumentContribution = {
      document: structuredClone(project.document),
      invalidDrafts: false,
      stale: this.stale(),
    };
    for (const draft of this._drafts.projectTokens(project.id)) {
      if (!applyDraftToken(contribution.document, draft.setId, draft.path, draft.valueText))
        contribution.invalidDrafts = true;
      if (draft.baseRevision !== project.currentRevision) contribution.stale = true;
    }
    this._token.contribute(contribution);
    this._document.contribute(contribution);
    this._working.updateWorkingCopy({
      projectId: project.id,
      name: this._metadata.name(),
      baseRevision: project.currentRevision,
      document: contribution.document,
      hasDrafts: this.hasDrafts(),
      stale: contribution.stale,
      invalidDrafts: contribution.invalidDrafts,
      pendingImport: this._import.pending(),
    });
  }
  // #endregion
}
