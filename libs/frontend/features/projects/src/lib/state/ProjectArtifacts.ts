// #region Imports
import { computed, inject, Injectable } from '@angular/core';
import { FILE_DOWNLOADER } from '@pixel-brewery/ngpel-core/browser';
import { ProjectsApiClient } from '../../api/services/ProjectsApiClient';
import type { IProjectArtifact } from '../models/IProjectArtifact';
import { ProjectWorkspaceSession } from './ProjectWorkspaceSession';
// #endregion

/** Downloads stored assets and original source files of the loaded revision. */
@Injectable()
export class ProjectArtifacts {
  // #region Fields
  private readonly _api = inject(ProjectsApiClient);
  private readonly _session = inject(ProjectWorkspaceSession);
  private readonly _downloads = inject(FILE_DOWNLOADER);
  // #endregion

  // #region Properties
  public readonly canDownload = computed(
    () => !!this._session.project() && !this._session.loading(),
  );
  // #endregion

  // #region Methods
  public download(artifact: IProjectArtifact): Promise<void> {
    return this.downloadArtifact(artifact).catch(() => this._session.report('errorGeneric'));
  }

  private async downloadArtifact(artifact: IProjectArtifact): Promise<void> {
    const project = this._session.project();
    if (!project) return;
    const blob = await this._session.read(
      this._api.getProjectArtifact$Any({
        id: project.id,
        kind: artifact.kind,
        artifactId: artifact.artifactId,
        revision: project.currentRevision,
        mode: 'download',
      }),
    );
    if (blob)
      this._downloads.downloadBlobAs(blob, artifact.path.split('/').at(-1) ?? artifact.path);
  }
  // #endregion
}
