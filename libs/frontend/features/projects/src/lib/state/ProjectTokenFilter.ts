// #region Imports
import { computed, inject, Injectable, signal } from '@angular/core';
import { form } from '@angular/forms/signals';
import { fromNullable, stringCodec } from '@pixel-brewery/ngpel-core/storage';
import { queryParamSignal } from '@pixel-brewery/mosaik-elements-angular/cdk/routing';
import { tokenFacet } from '../formatting/tokenFacet';
import { projectsLoc } from '../loc/projects.de';
import { ProjectWorkspaceSession } from './ProjectWorkspaceSession';
// #endregion

/** Owns the token search and the bookmarkable collection filter of the token workspace. */
@Injectable()
export class ProjectTokenFilter {
  // #region Fields
  private readonly _session = inject(ProjectWorkspaceSession);
  private readonly _collection = queryParamSignal('collection', fromNullable(stringCodec), {
    preserveFragment: false,
  });
  private readonly _searchModel = signal({ query: '' });
  private readonly _searchForm = form(this._searchModel);
  // #endregion

  // #region Properties
  public readonly collection = computed(() => this._collection() ?? '');
  public readonly visibleTokens = computed(() => {
    const query = this._searchModel().query.trim().toLocaleLowerCase();
    const filter = this.collection();
    return this._session
      .allTokens()
      .filter(
        (token) =>
          (!filter || filter.startsWith('type:')
            ? !filter || tokenFacet(token.type, token.path) === filter.slice(5)
            : token.setId === (filter.startsWith('set:') ? filter.slice(4) : filter)) &&
          (!query ||
            token.path.toLocaleLowerCase().includes(query) ||
            token.type.toLocaleLowerCase().includes(query)),
      )
      .sort((a, b) => Number(!a.references.length) - Number(!b.references.length));
  });
  public readonly filters = computed(() => {
    const tokens = this._session.allTokens();
    const facets = [
      { id: 'color', label: projectsLoc.colors, icon: 'contrast' },
      { id: 'typography', label: projectsLoc.typography, icon: 'heading' },
      { id: 'spacing', label: projectsLoc.spacing, icon: 'auto-fit-column' },
      { id: 'radius', label: projectsLoc.radii, icon: 'stop' },
      { id: 'other', label: projectsLoc.otherTokens, icon: 'stop' },
    ];
    return [
      { id: '', label: projectsLoc.allTokens, icon: 'stop', count: tokens.length },
      ...facets.flatMap((facet) => {
        const count = tokens.filter(
          (token) => tokenFacet(token.type, token.path) === facet.id,
        ).length;
        return count ? [{ ...facet, id: `type:${facet.id}`, count }] : [];
      }),
      ...(this._session.project()?.document.tokenSets ?? []).flatMap((set) => {
        const count = tokens.filter((token) => token.setId === set.id).length;
        return count ? [{ id: `set:${set.id}`, label: set.name, icon: 'folder-open', count }] : [];
      }),
    ];
  });
  public readonly collectionLabel = computed(
    () =>
      this.filters().find((filter) => filter.id === this.collection())?.label ??
      projectsLoc.allTokens,
  );

  public get searchForm() {
    return this._searchForm;
  }
  // #endregion

  // #region Methods
  public async reset(): Promise<void> {
    this._searchModel.set({ query: '' });
    await this._collection.clear();
  }
  // #endregion
}
