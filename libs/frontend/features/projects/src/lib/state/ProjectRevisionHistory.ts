// #region Imports
import { computed, inject, Injectable, signal } from '@angular/core';
import { FILE_DOWNLOADER } from '@pixel-brewery/ngpel-core/browser';
import { ProjectsApiClient } from '../../api/services/ProjectsApiClient';
import type { IRevisionResponse } from '../../api/models/IRevisionResponse';
import type { IRevisionSummaryResponse } from '../../api/models/IRevisionSummaryResponse';
import { documentDifference } from '../formatting/documentDifference';
import { projectsLoc } from '../loc/projects.de';
import { ProjectDraftStore } from './ProjectDraftStore';
import { ProjectWorkspaceSession } from './ProjectWorkspaceSession';
import { ProjectWorkspaceStore } from './ProjectWorkspaceStore';
// #endregion

/** Owns the loaded revision history, the inspected revision, exports and staged proposals. */
@Injectable()
export class ProjectRevisionHistory {
  // #region Fields
  private readonly _api = inject(ProjectsApiClient);
  private readonly _session = inject(ProjectWorkspaceSession);
  private readonly _drafts = inject(ProjectDraftStore);
  private readonly _working = inject(ProjectWorkspaceStore);
  private readonly _downloads = inject(FILE_DOWNLOADER);
  private readonly _revisions = signal<IRevisionSummaryResponse[]>([]);
  private readonly _nextBefore = signal<number | null>(null);
  private readonly _revisionPreview = signal<IRevisionResponse | null>(null);
  // #endregion

  // #region Ctor
  public constructor() {
    this._session.register({
      leave: (reason) => {
        if (reason === 'project' || reason === 'deleted') {
          this._revisions.set([]);
          this._revisionPreview.set(null);
        }
      },
    });
  }
  // #endregion

  // #region Properties
  public readonly revisions = this._revisions.asReadonly();
  public readonly revisionPreview = this._revisionPreview.asReadonly();
  public readonly hasMore = computed(() => this._nextBefore() !== null);
  public readonly revisionDifferences = computed(() => {
    const project = this._session.project();
    const revision = this._revisionPreview();
    return project && revision
      ? documentDifference(project.document, revision.document)
      : Object.assign([], { changeCount: 0, truncated: false });
  });
  public readonly canRestore = computed(
    () => this._session.canWrite() && !!this._revisionPreview(),
  );
  public readonly proposal = computed(() => this._working.proposalFor(this._session.id()));
  public readonly proposalStale = computed(() => {
    const proposal = this.proposal();
    return (
      !!proposal &&
      (this._session.externalStale() ||
        proposal.baseRevision !== this._session.project()?.currentRevision ||
        !this._working.proposalMatchesWorkingCopy(proposal.projectId))
    );
  });
  public readonly proposalDifferences = computed(() => {
    const project = this._session.project();
    const proposal = this.proposal();
    return project && proposal
      ? documentDifference(project.document, proposal.document)
      : Object.assign([], { changeCount: 0, truncated: false });
  });
  public readonly canSaveProposal = computed(
    () => this._session.canWrite() && !!this.proposal() && !this.proposalStale(),
  );
  // #endregion

  // #region Methods
  /** Loads the history the overview (latest five) or the versions section shows. */
  public async enterSection(section: string): Promise<void> {
    if (section === 'versions') await this.load();
    else if (section === 'overview') await this.load(false, 5);
  }

  public async load(append = false, limit = 50): Promise<void> {
    const id = this._session.id();
    const response = await this._session.read(
      this._api.listProjectRevisions({
        id,
        limit,
        before: append ? (this._nextBefore() ?? undefined) : undefined,
      }),
    );
    if (response && id === this._session.id()) {
      this._revisions.set(append ? [...this._revisions(), ...response.items] : response.items);
      this._nextBefore.set(response.nextBefore);
    }
    if (
      response &&
      id === this._session.id() &&
      this._session.section() === 'versions' &&
      !this._revisionPreview() &&
      response.items.length
    )
      await this.inspect(response.items[1]?.number ?? response.items[0]!.number);
  }

  public async inspect(revision: number): Promise<void> {
    const id = this._session.id();
    const result = await this._session.read(this._api.getProjectRevision({ id, revision }));
    if (result && id === this._session.id()) this._revisionPreview.set(result);
  }

  public restore(): Promise<void> {
    return this.restoreRevision().catch(() => this._session.report('errorGeneric'));
  }

  public export(revision?: number): Promise<void> {
    return this.exportProject(revision).catch(() => this._session.report('errorGeneric'));
  }

  public saveProposal(): Promise<void> {
    return this.commitProposal().catch(() => this._session.report('invalid'));
  }

  public discardProposal(): void {
    this._working.clearProposal(this._session.id());
  }

  private async restoreRevision(): Promise<void> {
    const project = this._session.project();
    const revision = this._revisionPreview();
    if (!project || !revision) return;
    this._session.rememberAll();
    const result = await this._session.commit(
      revision.document,
      `${projectsLoc.restoreMessage} (${revision.number})`,
      project.currentRevision,
    );
    if (result) {
      await this._session.acceptProject(result);
      this._session.announce('saved');
    }
  }

  private async exportProject(revision?: number): Promise<void> {
    const project = this._session.project();
    if (!project) return;
    const blob = await this._session.read(this._api.exportProject({ id: project.id, revision }));
    if (blob)
      this._downloads.downloadBlobAs(
        blob,
        `${project.namespace}-r${revision ?? project.currentRevision}.varynth.zip`,
      );
  }

  private async commitProposal(): Promise<void> {
    const proposal = this.proposal();
    if (!proposal) return;
    this._session.rememberAll();
    if (this.proposalStale()) {
      this._session.report('proposalStale');
      return;
    }
    const captured = this._drafts.capture(proposal.projectId);
    const response = await this._session.commit(
      proposal.document,
      proposal.message,
      proposal.baseRevision,
    );
    if (response) {
      this._drafts.clearCommitted(response.id, captured, response.document);
      this._working.clearProposal(response.id);
      await this._session.acceptProject(response);
      this._session.announce('saved');
    }
  }
  // #endregion
}
