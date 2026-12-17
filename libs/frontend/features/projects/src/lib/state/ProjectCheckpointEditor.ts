// #region Imports
import { computed, effect, inject, Injectable, signal, untracked } from '@angular/core';
import { form, maxLength, required } from '@angular/forms/signals';
import type { IProjectResponse } from '../../api/models/IProjectResponse';
import { ProjectDraftStore } from './ProjectDraftStore';
import { ProjectWorkspaceSession } from './ProjectWorkspaceSession';
// #endregion

/** Owns the named checkpoint draft that commits the current revision with a message. */
@Injectable()
export class ProjectCheckpointEditor {
  // #region Fields
  private readonly _session = inject(ProjectWorkspaceSession);
  private readonly _drafts = inject(ProjectDraftStore);
  private readonly _open = signal(false);
  private readonly _base = signal(0);
  private readonly _model = signal({ message: '', label: '' });
  private readonly _form = form(this._model, (path) => {
    required(path.message);
    maxLength(path.message, 2_000);
    maxLength(path.label, 160);
  });
  // #endregion

  // #region Ctor
  public constructor() {
    this._session.register({
      accept: (project) => this.hydrate(project),
      remember: () => this.remember(),
    });
    effect(() => {
      this._model();
      if (this._session.project()) untracked(() => this.remember());
    });
  }
  // #endregion

  // #region Properties
  public readonly open = this._open.asReadonly();
  public readonly stale = computed(
    () =>
      (!!this._model().message || !!this._model().label) &&
      this._base() !== this._session.project()?.currentRevision,
  );
  public readonly canCreate = computed(
    () =>
      this._session.canWrite() &&
      this._form().valid() &&
      this._base() === this._session.project()?.currentRevision,
  );

  public get form() {
    return this._form;
  }
  // #endregion

  // #region Methods
  public toggle(): void {
    this._open.update((value) => !value);
  }

  public reset(): void {
    this._model.set({ message: '', label: '' });
  }

  public create(): Promise<void> {
    return this.createCheckpoint().catch(() => this._session.report('errorGeneric'));
  }

  private async createCheckpoint(): Promise<void> {
    const project = this._session.project();
    if (!project) return;
    const values = this._model();
    const base = this._base();
    this._session.rememberAll();
    const result = await this._session.commit(
      project.document,
      values.message,
      base,
      values.label || undefined,
    );
    if (result) {
      this.clearSaved(project.id, 'checkpoint:message', values.message, base);
      this.clearSaved(project.id, 'checkpoint:label', values.label, base);
      await this._session.acceptProject(result);
      this._session.announce('saved');
    }
  }

  private hydrate(project: IProjectResponse): void {
    const message = this._drafts.getText(project.id, 'checkpoint:message');
    const label = this._drafts.getText(project.id, 'checkpoint:label');
    this._base.set(message?.baseRevision ?? label?.baseRevision ?? project.currentRevision);
    this._model.set({ message: message?.text ?? '', label: label?.text ?? '' });
  }

  private remember(): void {
    const project = this._session.project();
    if (!project) return;
    const checkpoint = this._model();
    for (const key of ['message', 'label'] as const)
      this._drafts.setText(
        project.id,
        `checkpoint:${key}`,
        checkpoint[key] ? { baseRevision: this._base(), text: checkpoint[key] } : null,
      );
  }

  private clearSaved(projectId: string, key: string, text: string, revision: number): void {
    const draft = this._drafts.getText(projectId, key);
    if (draft?.text === text && draft.baseRevision === revision)
      this._drafts.setText(projectId, key, null);
  }
  // #endregion
}
