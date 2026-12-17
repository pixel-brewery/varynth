// #region Imports
import { inject, Injectable } from '@angular/core';
import { asyncCommand, command, ViewPresenter } from '@pixel-brewery/presenter-angular';
import { projectsLoc } from '../../loc/projects.de';
import type { IProjectArtifact } from '../../models/IProjectArtifact';
import { ProjectArtifacts } from '../../state/ProjectArtifacts';
import { ProjectAssetBrowser } from '../../state/ProjectAssetBrowser';
import { ProjectWorkspaceSession } from '../../state/ProjectWorkspaceSession';
// #endregion

/** Searches and pages the stored assets and downloads assets and original sources. */
@Injectable()
export class ProjectAssetsPresenter extends ViewPresenter {
  // #region Fields
  private readonly _session = inject(ProjectWorkspaceSession);
  private readonly _browser = inject(ProjectAssetBrowser);
  private readonly _artifacts = inject(ProjectArtifacts);
  private readonly _select = command<string>((id) => this._browser.select(id));
  private readonly _more = command<void>(() => this._browser.showMore());
  private readonly _download = asyncCommand<IProjectArtifact>(
    (artifact) => this._artifacts.download(artifact),
    this._artifacts.canDownload,
  );
  // #endregion

  // #region Properties
  public readonly loc = projectsLoc;
  public readonly project = this._session.project;
  public readonly rows = this._browser.rows;
  public readonly matching = this._browser.matching;
  public readonly visible = this._browser.visible;
  public readonly selected = this._browser.selected;

  public get searchForm() {
    return this._browser.searchForm;
  }
  public get selectCommand() {
    return this._select;
  }
  public get moreCommand() {
    return this._more;
  }
  public get downloadCommand() {
    return this._download;
  }
  // #endregion
}
