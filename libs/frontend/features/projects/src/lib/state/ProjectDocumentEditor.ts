// #region Imports
import { computed, effect, inject, Injectable, signal, untracked } from '@angular/core';
import { form, maxLength } from '@angular/forms/signals';
import type { IDesignDocument } from '../../api/models/IDesignDocument';
import type { IProjectResponse } from '../../api/models/IProjectResponse';
import { markdownPreview } from '../formatting/markdownPreview';
import { projectsLoc } from '../loc/projects.de';
import type { IProjectDocumentContribution } from '../models/IProjectDocumentContribution';
import { ProjectDraftStore } from './ProjectDraftStore';
import { ProjectWorkspaceSession } from './ProjectWorkspaceSession';
// #endregion

/** Owns the selected documentation page and its revision-bound Markdown draft. */
@Injectable()
export class ProjectDocumentEditor {
  // #region Fields
  private readonly _session = inject(ProjectWorkspaceSession);
  private readonly _drafts = inject(ProjectDraftStore);
  private readonly _documentId = signal('');
  private readonly _editing = signal(false);
  private readonly _base = signal(0);
  private readonly _baseline = signal('');
  private readonly _model = signal({ markdown: '' });
  private readonly _form = form(this._model, (path) => maxLength(path.markdown, 2_000_000));
  // #endregion

  // #region Ctor
  public constructor() {
    this._session.register({
      accept: (project) => {
        if (!project.document.documents.some((document) => document.id === this._documentId()))
          this._documentId.set(project.document.documents[0]?.id ?? '');
        this.hydrate(project);
      },
      remember: () => this.remember(),
    });
    effect(() => {
      this._model();
      if (this._session.project()) untracked(() => this.remember());
    });
  }
  // #endregion

  // #region Properties
  public readonly editing = this._editing.asReadonly();
  public readonly markdown = computed(() => this._model().markdown);
  public readonly selectedDocument = computed(
    () =>
      this._session
        .project()
        ?.document.documents.find((document) => document.id === this._documentId()) ?? null,
  );
  public readonly preview = computed(() =>
    markdownPreview(
      this._editing() ? this._model().markdown : (this.selectedDocument()?.markdown ?? ''),
    ),
  );
  public readonly changed = computed(
    () => !!this.selectedDocument() && this._model().markdown !== this._baseline(),
  );
  public readonly stale = computed(
    () => this.changed() && this._base() !== this._session.project()?.currentRevision,
  );
  public readonly canSave = computed(
    () =>
      this._session.canWrite() &&
      this._form().valid() &&
      !!this.selectedDocument() &&
      this.changed() &&
      this._base() === this._session.project()?.currentRevision,
  );

  public get form() {
    return this._form;
  }
  // #endregion

  // #region Methods
  public select(id: string): void {
    this.remember();
    this._documentId.set(id);
    this.hydrate(this._session.project());
  }

  public toggleEditing(): void {
    this._editing.update((value) => !value);
  }

  public reset(): void {
    this._model.set({ markdown: this._baseline() });
  }

  public save(): Promise<void> {
    return this.saveDocument().catch(() => this._session.report('errorGeneric'));
  }

  /** Applies saved and unsaved page drafts to a working-copy document. */
  public contribute(contribution: IProjectDocumentContribution): void {
    const project = this._session.project();
    if (!project) return;
    for (const entry of contribution.document.documents) {
      const draft = this._drafts.getText(project.id, `document:${entry.id}`);
      if (draft) {
        entry.markdown = draft.text;
        if (draft.baseRevision !== project.currentRevision) contribution.stale = true;
      }
      if (entry.id === this._documentId() && this.changed())
        entry.markdown = this._model().markdown;
    }
  }

  private async saveDocument(): Promise<void> {
    const project = this._session.project();
    const selected = this.selectedDocument();
    if (!project || !selected) return;
    const text = this._model().markdown;
    const base = this._base();
    this.remember();
    const document: IDesignDocument = {
      ...project.document,
      documents: project.document.documents.map((entry) =>
        entry.id === selected.id ? { ...entry, markdown: text } : entry,
      ),
    };
    const result = await this._session.commit(document, projectsLoc.documentSaveMessage, base);
    if (result) {
      const key = `document:${selected.id}`;
      const draft = this._drafts.getText(project.id, key);
      if (draft?.text === text && draft.baseRevision === base)
        this._drafts.setText(project.id, key, null);
      await this._session.acceptProject(result);
      this._session.announce('saved');
    }
  }

  private hydrate(project: IProjectResponse | null): void {
    const document = this.selectedDocument();
    if (!project || !document) {
      this._model.set({ markdown: '' });
      this._baseline.set('');
      return;
    }
    const draft = this._drafts.getText(project.id, `document:${document.id}`);
    this._baseline.set(document.markdown);
    this._base.set(draft?.baseRevision ?? project.currentRevision);
    this._model.set({ markdown: draft?.text ?? document.markdown });
  }

  private remember(): void {
    const document = this.selectedDocument();
    if (!document) return;
    this._drafts.setText(
      this._session.id(),
      `document:${document.id}`,
      this.changed() ? { baseRevision: this._base(), text: this._model().markdown } : null,
    );
  }
  // #endregion
}
