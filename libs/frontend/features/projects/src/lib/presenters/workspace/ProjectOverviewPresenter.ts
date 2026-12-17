// #region Imports
import { computed, inject, Injectable } from '@angular/core';
import { asyncCommand, ViewPresenter } from '@pixel-brewery/presenter-angular';
import { projectsLoc } from '../../loc/projects.de';
import type { ProjectSection } from '../../models/ProjectSection';
import { ProjectRevisionHistory } from '../../state/ProjectRevisionHistory';
import { ProjectWorkspaceSession } from '../../state/ProjectWorkspaceSession';
// #endregion

/** Summarizes the project's areas, latest revisions and sources with entry points into them. */
@Injectable()
export class ProjectOverviewPresenter extends ViewPresenter {
  // #region Fields
  private readonly _session = inject(ProjectWorkspaceSession);
  private readonly _history = inject(ProjectRevisionHistory);
  private readonly _navigate = asyncCommand<ProjectSection>((section) =>
    this._session.open(section),
  );
  private readonly _assistant = asyncCommand<void>(() => this._session.openAssistant());
  // #endregion

  // #region Properties
  public readonly loc = projectsLoc;
  public readonly project = this._session.project;
  public readonly resolving = this._session.resolving;
  public readonly metrics = computed(() => {
    const project = this._session.project();
    if (!project) return [];
    return [
      {
        section: 'tokens' as const,
        label: projectsLoc.tokens,
        count: this._session.tokenCount(),
        hint: projectsLoc.overviewTokensHint,
      },
      {
        section: 'themes' as const,
        label: projectsLoc.context,
        count: project.document.contexts.length,
        hint: projectsLoc.overviewContextsHint,
      },
      {
        section: 'components' as const,
        label: projectsLoc.components,
        count: project.document.components.length,
        hint: projectsLoc.overviewComponentsHint,
      },
      {
        section: 'documentation' as const,
        label: projectsLoc.documentation,
        count: project.document.documents.length,
        hint: projectsLoc.overviewDocumentsHint,
      },
    ];
  });
  public readonly empty = computed(() => {
    const resolution = this._session.currentResolution();
    return (
      !!resolution &&
      !resolution.tokens.length &&
      !resolution.diagnostics.some((diagnostic) => diagnostic.severity === 'error')
    );
  });
  public readonly activity = computed(() => this._history.revisions().slice(0, 3));
  public readonly sources = computed(
    () => this._session.project()?.document.sourceRefs.slice(0, 3) ?? [],
  );

  public get navigateCommand() {
    return this._navigate;
  }
  public get assistantCommand() {
    return this._assistant;
  }
  // #endregion
}
