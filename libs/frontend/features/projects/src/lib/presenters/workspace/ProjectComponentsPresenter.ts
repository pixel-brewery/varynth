// #region Imports
import { computed, inject, Injectable } from '@angular/core';
import { command, ViewPresenter } from '@pixel-brewery/presenter-angular';
import { projectsLoc } from '../../loc/projects.de';
import { ProjectWorkspaceSession } from '../../state/ProjectWorkspaceSession';
import { ProjectWorkspaceViewMemory } from '../../state/ProjectWorkspaceViewMemory';
// #endregion

/** Lists the catalogued components and selects the one the detail shows. */
@Injectable()
export class ProjectComponentsPresenter extends ViewPresenter {
  // #region Fields
  private readonly _session = inject(ProjectWorkspaceSession);
  private readonly _memory = inject(ProjectWorkspaceViewMemory);
  private readonly _select = command<string>((id) => this._memory.selectComponent(id));
  // #endregion

  // #region Properties
  public readonly loc = projectsLoc;
  public readonly components = computed(() => this._session.project()?.document.components ?? []);
  public readonly selectedId = computed(
    () =>
      (
        this.components().find(
          (component) => component.id === this._memory.selectedComponentId(),
        ) ?? this.components()[0]
      )?.id ?? null,
  );

  public get selectCommand() {
    return this._select;
  }
  // #endregion
}
