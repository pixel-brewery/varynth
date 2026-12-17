// #region Imports
import { inject, Injectable } from '@angular/core';
import { asyncCommand, ViewPresenter } from '@pixel-brewery/presenter-angular';
import { projectsLoc } from '../../loc/projects.de';
import type { IProjectArtifact } from '../../models/IProjectArtifact';
import { ProjectArtifacts } from '../../state/ProjectArtifacts';
import { ProjectAssetBrowser } from '../../state/ProjectAssetBrowser';
import { ProjectWorkspaceSession } from '../../state/ProjectWorkspaceSession';
// #endregion

/** Shows the selected asset's preview, source, media type and checksum. */
@Injectable()
export class AssetDetailPresenter extends ViewPresenter {
  // #region Fields
  private readonly _session = inject(ProjectWorkspaceSession);
  private readonly _browser = inject(ProjectAssetBrowser);
  private readonly _artifacts = inject(ProjectArtifacts);
  private readonly _download = asyncCommand<IProjectArtifact>(
    (artifact) => this._artifacts.download(artifact),
    this._artifacts.canDownload,
  );
  // #endregion

  // #region Properties
  public readonly loc = projectsLoc;
  public readonly project = this._session.project;
  public readonly asset = this._browser.selected;

  public get downloadCommand() {
    return this._download;
  }
  // #endregion
}
