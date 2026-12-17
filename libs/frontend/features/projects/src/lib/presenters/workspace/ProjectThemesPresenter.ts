// #region Imports
import { computed, inject, Injectable } from '@angular/core';
import { asyncCommand, ViewPresenter } from '@pixel-brewery/presenter-angular';
import { projectsLoc } from '../../loc/projects.de';
import type { ProjectSection } from '../../models/ProjectSection';
import { ProjectWorkspaceSession } from '../../state/ProjectWorkspaceSession';
// #endregion

/** Previews the active and compared contexts and lists every token's value in both. */
@Injectable()
export class ProjectThemesPresenter extends ViewPresenter {
  // #region Fields
  private readonly _session = inject(ProjectWorkspaceSession);
  private readonly _navigate = asyncCommand<ProjectSection>((section) =>
    this._session.open(section),
  );
  private readonly _selectContext = asyncCommand<string>((id) =>
    this._session.changeContext(id).catch(() => this._session.report('offline')),
  );
  private readonly _compare = asyncCommand<string>((id) => this._session.compare(id));
  // #endregion

  // #region Properties
  public readonly loc = projectsLoc;
  public readonly contexts = this._session.contexts;
  public readonly contextId = this._session.contextId;
  public readonly compareId = this._session.compareId;
  public readonly contextLabel = this._session.contextLabel;
  public readonly compareLabel = this._session.compareLabel;
  public readonly contextCards = computed(() =>
    this._session
      .contexts()
      .filter(
        (context) =>
          context.id === this._session.contextId() || context.id === this._session.compareId(),
      )
      .map((context) => {
        const tokens = (this._session.resolution(context.id)?.tokens ?? []).filter(
          (token) => token.type === 'color',
        );
        const examples = tokens.filter(
          (token) =>
            token.path === 'color.background.canvas' || token.path === 'color.text.primary',
        );
        const aliases = tokens.filter((token) => token.references.length > 0);
        return {
          ...context,
          colors: [...new Set([...examples, ...aliases, ...tokens])].slice(0, 5),
          selected: context.id === this._session.contextId(),
        };
      }),
  );
  public readonly comparisonRows = computed(() => {
    const current = new Map(this._session.allTokens().map((token) => [token.path, token]));
    const other = new Map(
      (this._session.compareResolution()?.tokens ?? []).map((token) => [token.path, token]),
    );
    return [...new Set([...current.keys(), ...other.keys()])].sort().flatMap((path) => {
      const token = current.get(path) ?? other.get(path);
      return token
        ? [{ token, current: current.get(path) ?? null, other: other.get(path) ?? null }]
        : [];
    });
  });

  public get navigateCommand() {
    return this._navigate;
  }
  public get selectContextCommand() {
    return this._selectContext;
  }
  public get compareCommand() {
    return this._compare;
  }
  // #endregion
}
