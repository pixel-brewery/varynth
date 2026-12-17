// #region Imports
import { computed, inject, Injectable } from '@angular/core';
import { asyncCommand, command, ViewPresenter } from '@pixel-brewery/presenter-angular';
import { projectsLoc } from '../../loc/projects.de';
import {
  ProjectCatalogSession,
  type ProjectCatalogFilter,
} from '../../state/ProjectCatalogSession';
// #endregion

/** Shows the project count and changes the status filter and search. */
@Injectable()
export class ProjectCatalogToolbarPresenter extends ViewPresenter {
  // #region Fields
  private readonly _session = inject(ProjectCatalogSession);
  private readonly _setFilter = asyncCommand<ProjectCatalogFilter>((filter) =>
    this._session.setFilter(filter),
  );
  /** Explicit search button: uses the field's current query and waits for a running reload. */
  private readonly _search = command<void>(
    () => void this._session.search(),
    computed(() => !this._session.reloading()),
  );
  /** Search box event: carries its own query and is never dropped while a reload runs. */
  private readonly _searched = command<string>((query) => void this._session.search(query));
  // #endregion

  // #region Properties
  public readonly loc = projectsLoc;
  public readonly count = computed(() => this._session.projects().length.toString());
  public readonly filter = this._session.filter;
  public readonly loading = this._session.loading;

  public get searchForm() {
    return this._session.searchForm;
  }
  public get setFilter() {
    return this._setFilter;
  }
  public get search() {
    return this._search;
  }
  public get searched() {
    return this._searched;
  }
  // #endregion
}
