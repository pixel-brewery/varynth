// #region Imports
import { computed, inject, Injectable } from '@angular/core';
import { ViewPresenter } from '@pixel-brewery/presenter-angular';
import { projectsLoc } from '../../loc/projects.de';
import { ProjectWorkspaceSession } from '../../state/ProjectWorkspaceSession';
// #endregion

/** Separates blocking resolution errors from collapsible warnings of the active context. */
@Injectable()
export class TokenDiagnosticsPresenter extends ViewPresenter {
  // #region Fields
  private readonly _session = inject(ProjectWorkspaceSession);
  // #endregion

  // #region Properties
  public readonly loc = projectsLoc;
  public readonly warnings = computed(
    () =>
      this._session
        .currentResolution()
        ?.diagnostics.filter((diagnostic) => diagnostic.severity === 'warning') ?? [],
  );
  public readonly errors = computed(
    () =>
      this._session
        .currentResolution()
        ?.diagnostics.filter((diagnostic) => diagnostic.severity === 'error') ?? [],
  );
  public readonly warningHeader = computed(
    () => `${this.warnings().length} ${projectsLoc.resolutionWarnings}`,
  );
  public readonly errorHeader = computed(
    () => `${this.errors().length} ${projectsLoc.resolutionErrors}`,
  );
  // #endregion
}
