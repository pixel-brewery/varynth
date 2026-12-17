// #region Imports
import { computed, effect, inject, Injectable, signal, untracked } from '@angular/core';
import { form, maxLength, pattern, required } from '@angular/forms/signals';
import { Router } from '@angular/router';
import { ProjectsApiClient } from '../../api/services/ProjectsApiClient';
import type { IProjectResponse } from '../../api/models/IProjectResponse';
import { projectsLoc } from '../loc/projects.de';
import { ProjectDraftStore } from './ProjectDraftStore';
import { ProjectWorkspaceSession } from './ProjectWorkspaceSession';
// #endregion

/** Owns the project identity draft and the project-level archive and duplicate operations. */
@Injectable()
export class ProjectMetadataEditor {
  // #region Fields
  private readonly _api = inject(ProjectsApiClient);
  private readonly _router = inject(Router);
  private readonly _session = inject(ProjectWorkspaceSession);
  private readonly _drafts = inject(ProjectDraftStore);
  private readonly _base = signal(0);
  private readonly _model = signal({ name: '', namespace: '' });
  private readonly _form = form(this._model, (path) => {
    required(path.name);
    maxLength(path.name, 200);
    required(path.namespace);
    maxLength(path.namespace, 160);
    pattern(path.namespace, /^[a-zA-Z0-9][a-zA-Z0-9._-]*$/, {
      message: projectsLoc.namespaceRules,
    });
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
  public readonly values = this._model.asReadonly();
  /** The edited name, falling back to the saved one while the field is empty. */
  public readonly name = computed(
    () => this._model().name || (this._session.project()?.name ?? ''),
  );
  public readonly changed = computed(() => {
    const project = this._session.project();
    return (
      !!project &&
      (this._model().name !== project.name || this._model().namespace !== project.namespace)
    );
  });
  public readonly stale = computed(
    () => this.changed() && this._base() !== this._session.project()?.currentRevision,
  );
  public readonly canSave = computed(
    () =>
      this._session.canWrite() &&
      this._form().valid() &&
      this.changed() &&
      this._base() === this._session.project()?.currentRevision,
  );
  public readonly canToggleArchive = computed(
    () => !!this._session.project() && !this._session.mutating(),
  );

  public get form() {
    return this._form;
  }
  // #endregion

  // #region Methods
  public reset(): void {
    this._model.set({
      name: this._session.project()?.name ?? '',
      namespace: this._session.project()?.namespace ?? '',
    });
  }

  public save(): Promise<void> {
    return this.saveMetadata().catch(() => this._session.report('errorGeneric'));
  }

  public toggleArchive(): Promise<void> {
    return this.archive().catch(() => this._session.report('errorGeneric'));
  }

  public duplicate(): Promise<void> {
    return this.duplicateProject().catch(() => this._session.report('errorGeneric'));
  }

  private async saveMetadata(): Promise<void> {
    const project = this._session.project();
    if (!project) return;
    const values = this._model();
    const base = this._base();
    this._session.rememberAll();
    const result = await this._session.mutate(
      this._api.updateProject({
        id: project.id,
        body: {
          expectedRevision: base,
          name: values.name.trim(),
          namespace: values.namespace.trim(),
        },
      }),
    );
    if (result) {
      this.clearSaved(project.id, 'metadata:name', values.name, base);
      this.clearSaved(project.id, 'metadata:namespace', values.namespace, base);
      await this._session.acceptProject(result);
      this._session.announce('saved');
    }
  }

  private async archive(): Promise<void> {
    const project = this._session.project();
    if (!project) return;
    this._session.rememberAll();
    const result = await this._session.mutate(
      this._api.updateProject({
        id: project.id,
        body: { expectedRevision: project.currentRevision, archived: !project.archivedAt },
      }),
    );
    if (result) await this._session.acceptProject(result);
  }

  private async duplicateProject(): Promise<void> {
    const project = this._session.project();
    if (!project) return;
    this._session.rememberAll();
    const result = await this._session.mutate(
      this._api.duplicateProject({
        id: project.id,
        body: { expectedRevision: project.currentRevision },
      }),
    );
    if (result && this._session.ready())
      await this._router.navigate(['/projects', result.id, 'overview']);
  }

  private hydrate(project: IProjectResponse): void {
    const name = this._drafts.getText(project.id, 'metadata:name');
    const namespace = this._drafts.getText(project.id, 'metadata:namespace');
    this._base.set(name?.baseRevision ?? namespace?.baseRevision ?? project.currentRevision);
    this._model.set({
      name: name?.text ?? project.name,
      namespace: namespace?.text ?? project.namespace,
    });
  }

  private remember(): void {
    const project = this._session.project();
    if (!project) return;
    const metadata = this._model();
    this._drafts.setText(
      project.id,
      'metadata:name',
      metadata.name !== project.name ? { baseRevision: this._base(), text: metadata.name } : null,
    );
    this._drafts.setText(
      project.id,
      'metadata:namespace',
      metadata.namespace !== project.namespace
        ? { baseRevision: this._base(), text: metadata.namespace }
        : null,
    );
  }

  private clearSaved(projectId: string, key: string, text: string, revision: number): void {
    const draft = this._drafts.getText(projectId, key);
    if (draft?.text === text && draft.baseRevision === revision)
      this._drafts.setText(projectId, key, null);
  }
  // #endregion
}
