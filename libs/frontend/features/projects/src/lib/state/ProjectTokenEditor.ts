// #region Imports
import { computed, effect, inject, Injectable, signal, untracked } from '@angular/core';
import { form } from '@angular/forms/signals';
import type { IColorChangedEventDetail } from '@pixel-brewery/mosaik-elements-foundation/controls';
import { ProjectsApiClient } from '../../api/services/ProjectsApiClient';
import type { IResolvedContextResponse } from '../../api/models/IResolvedContextResponse';
import { editableTokenText, parseTokenText } from '../formatting/tokenValue';
import type { IProjectDocumentContribution } from '../models/IProjectDocumentContribution';
import { applyDraftToken } from '../formatting/applyDraftToken';
import { ProjectDraftStore } from './ProjectDraftStore';
import { ProjectWorkspaceSession } from './ProjectWorkspaceSession';
// #endregion

type ResolvedToken = IResolvedContextResponse['tokens'][number];

/** Owns the selected token and its revision-bound value draft in the active context. */
@Injectable()
export class ProjectTokenEditor {
  // #region Fields
  private readonly _api = inject(ProjectsApiClient);
  private readonly _session = inject(ProjectWorkspaceSession);
  private readonly _drafts = inject(ProjectDraftStore);
  private readonly _selectedTokenId = signal('');
  private readonly _base = signal(0);
  private readonly _baseline = signal('');
  private readonly _model = signal({ value: '' });
  private readonly _form = form(this._model);
  // #endregion

  // #region Ctor
  public constructor() {
    this._session.register({
      resolved: () => {
        if (!this._session.allTokens().some((token) => token.id === this._selectedTokenId()))
          this._selectedTokenId.set(this._session.allTokens()[0]?.id ?? '');
        this.hydrate();
      },
      remember: () => this.remember(),
      leaveContext: () => this.remember(),
    });
    effect(() => {
      const value = this._model().value;
      const project = this._session.project();
      const token = this.selectedToken();
      if (project && token) untracked(() => this.remember(value));
    });
  }
  // #endregion

  // #region Properties
  public readonly base = this._base.asReadonly();
  public readonly value = computed(() => this._model().value);
  public readonly selectedToken = computed(
    () => this._session.allTokens().find((token) => token.id === this._selectedTokenId()) ?? null,
  );
  public readonly editable = computed(() => !!this.selectedToken()?.setId);
  public readonly alias = computed(
    () =>
      typeof this.selectedToken()?.rawValue === 'string' &&
      String(this.selectedToken()?.rawValue).startsWith('{'),
  );
  public readonly referencedBy = computed(() => {
    const token = this.selectedToken();
    return token
      ? this._session.allTokens().filter((entry) => entry.references.includes(token.path))
      : [];
  });
  public readonly changed = computed(
    () => !!this.selectedToken() && this._model().value !== this._baseline(),
  );
  public readonly stale = computed(
    () => this.changed() && this._base() !== this._session.project()?.currentRevision,
  );
  public readonly inputValid = computed(() => {
    const token = this.selectedToken();
    if (!token) return false;
    try {
      parseTokenText(this._model().value, token.rawValue);
      return true;
    } catch {
      return false;
    }
  });
  public readonly canSave = computed(
    () =>
      this._session.canWrite() &&
      this.editable() &&
      this.changed() &&
      this.inputValid() &&
      this._base() === this._session.project()?.currentRevision,
  );

  public get form() {
    return this._form;
  }
  // #endregion

  // #region Methods
  public select(id: string): void {
    this.remember();
    this._selectedTokenId.set(id);
    this.hydrate();
  }

  public follow(path: string): void {
    const token = this._session.allTokens().find((entry) => entry.path === path);
    if (token) this.select(token.id);
  }

  public discard(): void {
    const token = this.selectedToken();
    if (token) this._drafts.setToken(this.key(token), null);
    this._model.set({ value: this._baseline() });
    this.hydrate();
  }

  /** Restores the unsaved value to its loaded text without touching saved drafts. */
  public reset(): void {
    this._model.set({ value: this._baseline() });
  }

  public chooseColor(detail: IColorChangedEventDetail | null | undefined): void {
    const color = detail?.color;
    if (typeof color !== 'string' || !/^#[a-f\d]{6}([a-f\d]{2})?$/i.test(color)) {
      this._session.report('invalid');
      return;
    }
    if (this.editable() && !this.alias()) this._model.set({ value: color });
  }

  public save(): Promise<void> {
    return this.saveToken().catch(() => this._session.report('invalid'));
  }

  /** Applies the unsaved selected value to a working-copy document. */
  public contribute(contribution: IProjectDocumentContribution): void {
    const token = this.selectedToken();
    const project = this._session.project();
    if (!token || !project || !this.changed()) return;
    if (!applyDraftToken(contribution.document, token.setId, token.path, this._model().value))
      contribution.invalidDrafts = true;
    if (this._base() !== project.currentRevision) contribution.stale = true;
  }

  private async saveToken(): Promise<void> {
    const project = this._session.project();
    const token = this.selectedToken();
    if (!project || !token?.setId) return;
    this.remember();
    const key = this.key(token);
    const text = this._model().value;
    const base = this._base();
    const result = await this._session.mutate(
      this._api.updateProjectToken({
        id: project.id,
        body: {
          expectedRevision: base,
          setId: token.setId,
          path: token.path,
          value: parseTokenText(text, token.rawValue),
        },
      }),
    );
    if (result) {
      const draft = this._drafts.getToken(key);
      if (draft?.valueText === text && draft.baseRevision === base)
        this._drafts.setToken(key, null);
      await this._session.acceptProject(result);
      this._session.announce('saved');
    }
  }

  private hydrate(): void {
    const project = this._session.project();
    const token = this.selectedToken();
    if (!project || !token) {
      this._model.set({ value: '' });
      return;
    }
    const draft = this._drafts.getToken(this.key(token));
    const original = editableTokenText(token.rawValue);
    this._baseline.set(original);
    this._base.set(draft?.baseRevision ?? project.currentRevision);
    this._model.set({ value: draft?.valueText ?? original });
  }

  private key(token: ResolvedToken): string {
    return this._drafts.tokenKey(
      this._session.id(),
      this._session.contextId(),
      token.setId,
      token.path,
    );
  }

  private remember(value = this._model().value): void {
    const token = this.selectedToken();
    if (!token?.setId || !this._session.project()) return;
    this._drafts.setToken(
      this.key(token),
      value === this._baseline()
        ? null
        : {
            projectId: this._session.id(),
            contextId: this._session.contextId(),
            setId: token.setId,
            path: token.path,
            baseRevision: this._base(),
            valueText: value,
          },
    );
  }
  // #endregion
}
