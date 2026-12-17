// #region Imports
import { effect, inject, Injectable, untracked } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { Subscription } from 'rxjs';
import { ServerEventsService, WorkspaceContext } from '@varynth/frontend-core';
import { asyncCommand, ViewPresenter } from '@pixel-brewery/presenter-angular';
import { isProjectInvalidation } from '../events/isProjectInvalidation';
import { projectsLoc } from '../loc/projects.de';
import { ProjectRevisionHistory } from '../state/ProjectRevisionHistory';
import { ProjectTokenFilter } from '../state/ProjectTokenFilter';
import { ProjectWorkingCopy } from '../state/ProjectWorkingCopy';
import { ProjectWorkspaceSession } from '../state/ProjectWorkspaceSession';
import { ProjectAssetBrowser } from '../state/ProjectAssetBrowser';
import { ProjectFolderPresenter } from './ProjectFolderPresenter';
// #endregion

/**
 * Composes one project workspace: follows the route and server invalidations, publishes the shell
 * selection and token navigation, and lets the section Views render the shared session.
 */
@Injectable()
export class ProjectWorkspacePresenter extends ViewPresenter {
  // #region Fields
  private readonly _route = inject(ActivatedRoute);
  private readonly _events = inject(ServerEventsService);
  private readonly _workspace = inject(WorkspaceContext);
  private readonly _session = inject(ProjectWorkspaceSession);
  private readonly _folder = inject(ProjectFolderPresenter);
  private readonly _workingCopy = inject(ProjectWorkingCopy);
  private readonly _history = inject(ProjectRevisionHistory);
  private readonly _filter = inject(ProjectTokenFilter);
  private readonly _viewSubscriptions = new Subscription();
  private readonly _reload = asyncCommand<void>(() => this._session.reload());
  // #endregion

  // #region Ctor
  public constructor() {
    super();
    // Created with the workspace so its asset selection resets with the first project change.
    inject(ProjectAssetBrowser);
    this._session.register({
      enterSection: async (project, section) => {
        this._folder.setContext(
          project
            ? {
                projectId: project.id,
                revision: project.currentRevision,
                active: section === 'settings',
              }
            : null,
        );
        if (section === 'settings' && project) this._folder.refresh.execute();
        if (project) await this._history.enterSection(section);
      },
      leave: (reason) => {
        if (reason === 'project' || reason === 'deleted') this._folder.setContext(null);
      },
    });
    effect(() => {
      const epoch = this._events.connectionEpoch();
      if (this._session.ready() && epoch > 0) untracked(() => this.externalChange());
    });
    effect(() => {
      const project = this._session.project();
      const ready = this._session.ready();
      const section = this._session.section();
      const filters = this._filter.filters();
      const tokenCount = this._session.tokenCount();
      const collection = this._filter.collection();
      untracked(() => {
        if (!ready || !project) return;
        const counts: Record<string, number> = {
          themes: project.document.contexts.length,
          components: project.document.components.length,
          assets: project.document.assetRefs.length,
          documentation: project.document.documents.length,
        };
        if (tokenCount !== null) counts['tokens'] = tokenCount;
        this._workspace.select({
          id: project.id,
          name: project.name,
          revision: project.currentRevision,
          counts,
        });
        if (section === 'tokens')
          this._workspace.setNavigation({
            projectId: project.id,
            note: projectsLoc.tokenFiltersHint,
            items: filters.map((filter) => ({
              ...filter,
              href: `/projects/${encodeURIComponent(project.id)}/tokens${filter.id ? `?collection=${encodeURIComponent(filter.id)}` : ''}`,
              active: collection === filter.id,
            })),
          });
        else this._workspace.clearNavigation(project.id);
      });
    });
  }
  // #endregion

  // #region Properties
  public readonly loc = projectsLoc;
  public readonly project = this._session.project;
  public readonly section = this._session.section;
  public readonly error = this._session.error;
  public readonly busy = this._session.loading;

  public get reloadCommand() {
    return this._reload;
  }
  // #endregion

  // #region Methods
  public override initialize(): void {
    if (this.initialized() || this.disposed()) return;
    super.initialize();
    this._folder.initialize();
    this._viewSubscriptions.add(
      this._route.paramMap.subscribe((parameters) =>
        this._session.route(parameters.get('id') ?? '', parameters.get('section')),
      ),
    );
    this._viewSubscriptions.add(
      this._events.events.subscribe((event) => {
        if (!isProjectInvalidation(event) || event.projectId !== this._session.id()) return;
        if (event.reason === 'deleted') this._session.leaveDeletedProject();
        else if (event.revision > (this._session.project()?.currentRevision ?? 0))
          this.externalChange();
      }),
    );
    this._session.start();
  }

  public override dispose(): void {
    if (this.disposed()) return;
    super.dispose();
    this._folder.dispose();
    this._session.stop();
    this._viewSubscriptions.unsubscribe();
  }

  private externalChange(): void {
    this._session.invalidate(this._workingCopy.hasDrafts());
  }
  // #endregion
}
