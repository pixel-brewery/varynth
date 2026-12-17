import { Injectable, signal } from '@angular/core';
import type { ITokenDraft } from '../models/ITokenDraft';
import type { ITextDraft } from '../models/ITextDraft';
import type { IImportDraft } from '../models/IImportDraft';
import type { IProjectDraftSnapshot } from '../models/IProjectDraftSnapshot';
import type { IDesignDocument } from '../../api/models/IDesignDocument';
import type { ISchema0 } from '../../api/models/ISchema0';
import { parseTokenText } from '../formatting/tokenValue';

function sameToken(left: ITokenDraft | undefined, right: ITokenDraft | undefined): boolean {
  return (
    left === right ||
    (!!left &&
      !!right &&
      left.projectId === right.projectId &&
      left.contextId === right.contextId &&
      left.setId === right.setId &&
      left.path === right.path &&
      left.baseRevision === right.baseRevision &&
      left.valueText === right.valueText)
  );
}

function sameText(left: ITextDraft | undefined, right: ITextDraft | undefined): boolean {
  return (
    left === right ||
    (!!left && !!right && left.baseRevision === right.baseRevision && left.text === right.text)
  );
}

function containsToken(document: IDesignDocument, draft: ITokenDraft): boolean {
  let current: ISchema0 | undefined = document.tokenSets.find(
    (set) => set.id === draft.setId,
  )?.document;
  for (const segment of draft.path.split('.')) {
    if (
      !current ||
      typeof current !== 'object' ||
      Array.isArray(current) ||
      !Object.hasOwn(current, segment)
    )
      return false;
    current = current[segment];
  }
  if (
    !current ||
    typeof current !== 'object' ||
    Array.isArray(current) ||
    current['$value'] === undefined
  )
    return false;
  try {
    return (
      JSON.stringify(parseTokenText(draft.valueText, current['$value'])) ===
      JSON.stringify(current['$value'])
    );
  } catch {
    return false;
  }
}

/** Keeps window-local drafts through route and context changes; never saves them. */
@Injectable()
export class ProjectDraftStore {
  private readonly _tokens = signal(new Map<string, ITokenDraft>());
  private readonly _texts = signal(new Map<string, ITextDraft>());
  private readonly _imports = signal(new Map<string, IImportDraft>());
  private readonly _versions = signal(new Map<string, number>());

  public tokenKey(projectId: string, contextId: string, setId: string, path: string): string {
    return JSON.stringify([projectId, contextId, setId, path]);
  }
  public getToken(key: string): ITokenDraft | undefined {
    return this._tokens().get(key);
  }
  public projectTokens(projectId: string): ITokenDraft[] {
    return [...this._tokens().values()].filter((draft) => draft.projectId === projectId);
  }
  public setToken(key: string, value: ITokenDraft | null): void {
    const previous = this._tokens().get(key);
    if (sameToken(previous, value ?? undefined)) return;
    this._tokens.update((current) => {
      const next = new Map(current);
      if (value) next.set(key, value);
      else next.delete(key);
      return next;
    });
    const projectId = value?.projectId ?? previous?.projectId;
    if (projectId) this.changed(projectId);
  }
  public getText(projectId: string, key: string): ITextDraft | undefined {
    return this._texts().get(`${projectId}:${key}`);
  }
  public setText(projectId: string, key: string, value: ITextDraft | null): void {
    if (sameText(this.getText(projectId, key), value ?? undefined)) return;
    this._texts.update((current) => {
      const next = new Map(current);
      if (value) next.set(`${projectId}:${key}`, value);
      else next.delete(`${projectId}:${key}`);
      return next;
    });
    this.changed(projectId);
  }
  public hasDraft(projectId: string): boolean {
    return (
      this._imports().has(projectId) ||
      [...this._tokens().values()].some((draft) => draft.projectId === projectId) ||
      [...this._texts().keys()].some((key) => key.startsWith(`${projectId}:`))
    );
  }
  public getImport(projectId: string): IImportDraft | undefined {
    return this._imports().get(projectId);
  }
  public setImport(projectId: string, value: IImportDraft | null): void {
    const previous = this._imports().get(projectId);
    if (
      (!previous && !value) ||
      previous === value ||
      (previous &&
        value &&
        previous.format === value.format &&
        previous.baseRevision === value.baseRevision &&
        previous.files === value.files &&
        previous.preview === value.preview)
    )
      return;
    this._imports.update((current) => {
      const next = new Map(current);
      if (value) next.set(projectId, value);
      else next.delete(projectId);
      return next;
    });
    this.changed(projectId);
  }

  /** An opaque revision for all local edits, including non-document fields. */
  public fingerprint(projectId: string): number {
    return this._versions().get(projectId) ?? 0;
  }

  public capture(projectId: string): IProjectDraftSnapshot {
    const prefix = `${projectId}:document:`;
    return {
      projectId,
      version: this.fingerprint(projectId),
      tokens: [...this._tokens()]
        .filter(([, draft]) => draft.projectId === projectId)
        .map(([key, draft]) => ({ key, draft: { ...draft } })),
      documents: [...this._texts()]
        .filter(([key]) => key.startsWith(prefix))
        .map(([key, draft]) => ({
          key,
          documentId: key.slice(prefix.length),
          draft: { ...draft },
        })),
    };
  }

  /** Clear only captured edits still unchanged and exactly represented in the committed document. */
  public clearCommitted(
    projectId: string,
    captured: IProjectDraftSnapshot,
    document: IDesignDocument,
  ): void {
    if (captured.projectId !== projectId) return;
    for (const entry of captured.tokens) {
      if (
        sameToken(this._tokens().get(entry.key), entry.draft) &&
        containsToken(document, entry.draft)
      )
        this.setToken(entry.key, null);
    }
    for (const entry of captured.documents) {
      const key = `document:${entry.documentId}`;
      if (
        sameText(this.getText(projectId, key), entry.draft) &&
        document.documents.some(
          (item) => item.id === entry.documentId && item.markdown === entry.draft.text,
        )
      )
        this.setText(projectId, key, null);
    }
    // Metadata, checkpoint text and file selections are not part of a document commit.
  }
  public discard(projectId: string): void {
    if (!this.hasDraft(projectId)) return;
    this._tokens.update(
      (current) => new Map([...current].filter(([, draft]) => draft.projectId !== projectId)),
    );
    this._texts.update(
      (current) => new Map([...current].filter(([key]) => !key.startsWith(`${projectId}:`))),
    );
    this._imports.update((current) => {
      const next = new Map(current);
      next.delete(projectId);
      return next;
    });
    this.changed(projectId);
  }

  private changed(projectId: string): void {
    this._versions.update((current) =>
      new Map(current).set(projectId, (current.get(projectId) ?? 0) + 1),
    );
  }
}
