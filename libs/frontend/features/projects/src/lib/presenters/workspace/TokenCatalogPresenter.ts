// #region Imports
import { computed, inject, Injectable } from '@angular/core';
import { asyncCommand, command, ViewPresenter } from '@pixel-brewery/presenter-angular';
import { projectsLoc } from '../../loc/projects.de';
import type { ProjectSection } from '../../models/ProjectSection';
import { ProjectTokenEditor } from '../../state/ProjectTokenEditor';
import { ProjectTokenFilter } from '../../state/ProjectTokenFilter';
import { ProjectWorkspaceSession } from '../../state/ProjectWorkspaceSession';
// #endregion

/** Lists the filtered tokens of the active context and selects one for the inspector. */
@Injectable()
export class TokenCatalogPresenter extends ViewPresenter {
  // #region Fields
  private readonly _session = inject(ProjectWorkspaceSession);
  private readonly _filter = inject(ProjectTokenFilter);
  private readonly _editor = inject(ProjectTokenEditor);
  private readonly _reload = asyncCommand<void>(() => this._session.reload());
  private readonly _navigate = asyncCommand<ProjectSection>((section) =>
    this._session.open(section),
  );
  private readonly _assistant = asyncCommand<void>(() => this._session.openAssistant());
  private readonly _resetFilters = asyncCommand<void>(() => this._filter.reset());
  private readonly _selectToken = command<string>((id) => this._editor.select(id));
  // #endregion

  // #region Properties
  public readonly loc = projectsLoc;
  public readonly project = this._session.project;
  public readonly busy = this._session.loading;
  public readonly resolving = this._session.resolving;
  public readonly resolved = computed(() => !!this._session.currentResolution());
  public readonly contextLabel = this._session.contextLabel;
  public readonly tokenCount = computed(() => this._session.allTokens().length);
  public readonly aliasCount = computed(
    () => this._session.allTokens().filter((token) => token.references.length > 0).length,
  );
  public readonly visibleTokens = this._filter.visibleTokens;
  public readonly collectionLabel = this._filter.collectionLabel;
  public readonly selectedTokenId = computed(() => this._editor.selectedToken()?.id ?? null);

  public get searchForm() {
    return this._filter.searchForm;
  }
  public get reloadCommand() {
    return this._reload;
  }
  public get navigateCommand() {
    return this._navigate;
  }
  public get assistantCommand() {
    return this._assistant;
  }
  public get resetFiltersCommand() {
    return this._resetFilters;
  }
  public get selectTokenCommand() {
    return this._selectToken;
  }
  // #endregion
}
