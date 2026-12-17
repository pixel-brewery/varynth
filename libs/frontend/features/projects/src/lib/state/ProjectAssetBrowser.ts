// #region Imports
import { computed, inject, Injectable, signal } from '@angular/core';
import { form } from '@angular/forms/signals';
import { ProjectWorkspaceSession } from './ProjectWorkspaceSession';
// #endregion

/** Searches, pages and selects the stored assets of the loaded revision across section visits. */
@Injectable()
export class ProjectAssetBrowser {
  // #region Fields
  private readonly _session = inject(ProjectWorkspaceSession);
  private readonly _selectedAssetId = signal('');
  private readonly _limit = signal(24);
  private readonly _searchModel = signal({ query: '' });
  private readonly _searchForm = form(this._searchModel);
  // #endregion

  // #region Ctor
  public constructor() {
    this._session.register({
      leave: (reason) => {
        if (reason === 'project') this._selectedAssetId.set('');
      },
    });
  }
  // #endregion

  // #region Properties
  public readonly rows = computed(() =>
    (this._session.project()?.document.assetRefs ?? []).map((asset) => ({
      ...asset,
      name: asset.path.split('/').at(-1) ?? asset.path,
      previewable: ['image/png', 'image/jpeg', 'image/webp'].includes(asset.mediaType),
    })),
  );
  public readonly matching = computed(() => {
    const query = this._searchModel().query.trim().toLocaleLowerCase();
    return this.rows().filter(
      (asset) => !query || `${asset.path} ${asset.mediaType}`.toLocaleLowerCase().includes(query),
    );
  });
  public readonly visible = computed(() => this.matching().slice(0, this._limit()));
  public readonly selected = computed(
    () =>
      this.rows().find((asset) => asset.id === this._selectedAssetId()) ??
      this.visible()[0] ??
      null,
  );

  public get searchForm() {
    return this._searchForm;
  }
  // #endregion

  // #region Methods
  public select(id: string): void {
    this._selectedAssetId.set(id);
  }

  public showMore(): void {
    this._limit.update((limit) => limit + 24);
  }
  // #endregion
}
