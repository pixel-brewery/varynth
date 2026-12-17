// #region Imports
import { computed, inject, Injectable } from '@angular/core';
import { asyncCommand, command, ViewPresenter } from '@pixel-brewery/presenter-angular';
import { componentDetails } from '../../formatting/componentDetails';
import { projectsLoc } from '../../loc/projects.de';
import type { IProjectArtifact } from '../../models/IProjectArtifact';
import type { ProjectSection } from '../../models/ProjectSection';
import { ProjectArtifacts } from '../../state/ProjectArtifacts';
import { ProjectWorkspaceSession } from '../../state/ProjectWorkspaceSession';
import { ProjectWorkspaceViewMemory } from '../../state/ProjectWorkspaceViewMemory';
// #endregion

/** Shows the selected component's reference preview, token bindings, variants and metadata. */
@Injectable()
export class ComponentDetailPresenter extends ViewPresenter {
  // #region Fields
  private readonly _session = inject(ProjectWorkspaceSession);
  private readonly _memory = inject(ProjectWorkspaceViewMemory);
  private readonly _artifacts = inject(ProjectArtifacts);
  private readonly _navigate = asyncCommand<ProjectSection>((section) =>
    this._session.open(section),
  );
  private readonly _showState = command<boolean>((disabled) =>
    this._memory.showComponentDisabled(disabled),
  );
  private readonly _sample = command<void>(() => this._session.announce('sampleNotice'));
  private readonly _download = asyncCommand<IProjectArtifact>(
    (artifact) => this._artifacts.download(artifact),
    this._artifacts.canDownload,
  );
  // #endregion

  // #region Properties
  public readonly loc = projectsLoc;
  public readonly project = this._session.project;
  public readonly contextLabel = this._session.contextLabel;
  public readonly disabledState = this._memory.componentDisabled;
  public readonly component = computed(() => {
    const components = this._session.project()?.document.components ?? [];
    return (
      components.find((component) => component.id === this._memory.selectedComponentId()) ??
      components[0] ??
      null
    );
  });
  public readonly details = computed(() => {
    const component = this.component();
    return component
      ? componentDetails(
          component,
          this._session.project()?.document.assetRefs ?? [],
          this._session.currentResolution(),
        )
      : null;
  });
  public readonly pattern = computed(() => {
    const name = this.component()?.name.toLocaleLowerCase();
    return { kind: name === 'button' || name === 'link' || name === 'badge' ? name : 'generic' };
  });

  public get navigateCommand() {
    return this._navigate;
  }
  public get showStateCommand() {
    return this._showState;
  }
  public get sampleCommand() {
    return this._sample;
  }
  public get downloadCommand() {
    return this._download;
  }
  // #endregion
}
