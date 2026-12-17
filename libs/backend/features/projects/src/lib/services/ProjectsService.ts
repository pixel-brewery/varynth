// #region Imports
import { createHash } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import {
  applyTokenUpdate,
  createEmptyDocument,
  parseDesignDocument,
  resolveContext,
  validateDesignDocument,
} from '../../domain/index.js';
import type { DesignDocument, ITokenUpdate, ResolvedContext } from '../../domain/index.js';
import { previewImport } from '../../importers/DesignImporter.js';
import { exportProjectArchive } from '../../importers/ProjectArchive.js';
import type { IImportPreview, ImportFormat } from '../../importers/ImportTypes.js';
import { decodeImportFiles } from '../adapters/decodeImportFiles.js';
import { ProjectEventsService } from '../events/ProjectEventsService.js';
import type { IProjectInvalidation } from '../events/IProjectInvalidation.js';
import type { IEncodedImportFile } from '../models/entities/IEncodedImportFile.js';
import type { IProject } from '../models/entities/IProject.js';
import type { IProjectArchive } from '../models/entities/IProjectArchive.js';
import type { IProjectFilter } from '../models/entities/IProjectFilter.js';
import type { IProjectMetadataUpdate } from '../models/entities/IProjectMetadataUpdate.js';
import type { IProjectMutationResult } from '../models/entities/IProjectMutationResult.js';
import type { IProjectState } from '../models/entities/IProjectState.js';
import type { IRevisionPage } from '../models/entities/IRevisionPage.js';
import type { IRevisionState } from '../models/entities/IRevisionState.js';
import { ProjectError } from '../models/errors/ProjectError.js';
import { ProjectQueryFactory } from '../queries/ProjectQueryFactory.js';
import { ProjectsRepository } from '../repositories/ProjectsRepository.js';
import { inspectRasterImage } from '../artifacts/inspectRasterImage.js';
import type { IProjectArtifact } from '../models/entities/IProjectArtifact.js';
// #endregion

/** Orchestrates project policy; storage and HTTP projections have separate owners. */
@Injectable()
export class ProjectsService {
  // #region Fields
  private readonly _repository: ProjectsRepository;
  private readonly _events: ProjectEventsService;
  // #endregion

  // #region Ctor
  public constructor(
    @Inject(ProjectsRepository) repository: ProjectsRepository,
    @Inject(ProjectEventsService) events: ProjectEventsService,
  ) {
    this._repository = repository;
    this._events = events;
  }
  // #endregion

  // #region Methods
  public list(filter: IProjectFilter): Promise<IProject[]> {
    return this._repository.execute(ProjectQueryFactory.list(filter));
  }

  public get(id: string): Promise<IProjectState> {
    return this._repository.executeTransactional(ProjectQueryFactory.get(id));
  }

  public async create(name: string, namespace: string): Promise<IProjectState> {
    const project = await this._repository.executeTransactional(
      ProjectQueryFactory.create(name, namespace, createEmptyDocument()),
    );
    this.publish(project, 'created');
    return project;
  }

  public async updateMetadata(
    id: string,
    expectedRevision: number,
    metadata: IProjectMetadataUpdate,
  ): Promise<IProjectState> {
    return this.afterCommit(
      await this._repository.executeTransactional(
        ProjectQueryFactory.commit(id, expectedRevision, {
          metadata,
          message: 'Project metadata updated.',
          skipUnchanged: true,
        }),
      ),
      'metadata',
    );
  }

  /** Permanent deletion is available only for the exact archived head. */
  public async deleteProject(id: string, expectedRevision: number): Promise<IProject> {
    const project = await this._repository.executeTransactional(
      ProjectQueryFactory.delete(id, expectedRevision),
    );
    this.publish(project, 'deleted');
    return project;
  }

  public async duplicate(
    id: string,
    expectedRevision: number,
    name?: string,
    namespace?: string,
  ): Promise<IProjectState> {
    const project = await this._repository.executeTransactional(
      ProjectQueryFactory.duplicate(id, expectedRevision, name, namespace),
    );
    this.publish(project, 'duplicated');
    return project;
  }

  public revisions(id: string, limit: number, before?: number): Promise<IRevisionPage> {
    return this._repository.executeTransactional(ProjectQueryFactory.revisions(id, limit, before));
  }

  public revision(id: string, number: number): Promise<IRevisionState> {
    return this._repository.executeTransactional(ProjectQueryFactory.revision(id, number));
  }

  /** Explicit checkpoints may intentionally preserve an identical document. */
  public async commitRevision(
    id: string,
    expectedRevision: number,
    document: DesignDocument,
    message: string,
    label?: string,
  ): Promise<IProjectState> {
    const validated = await this.validateDocument(document);
    return this.afterCommit(
      await this._repository.executeTransactional(
        ProjectQueryFactory.commit(id, expectedRevision, {
          document: validated,
          message,
          label,
        }),
      ),
      'revision',
    );
  }

  public async updateToken(
    id: string,
    expectedRevision: number,
    update: ITokenUpdate,
  ): Promise<IProjectState> {
    const current = await this.get(id);
    if (current.currentRevision !== expectedRevision)
      throw new ProjectError(
        'REVISION_CONFLICT',
        'The project changed. Reload it before saving again.',
        409,
      );
    const document = await applyTokenUpdate(current.document, update);
    return this.afterCommit(
      await this._repository.executeTransactional(
        ProjectQueryFactory.commit(id, expectedRevision, {
          document,
          message: `Token ${update.path} updated.`,
          skipUnchanged: true,
        }),
      ),
      'token',
    );
  }

  /** Preview has no project writes, immutable blobs or events. */
  public preview(
    format: ImportFormat,
    files: readonly IEncodedImportFile[],
  ): Promise<IImportPreview> {
    return previewImport({ format, files: decodeImportFiles(files) });
  }

  /** Reparse the supplied bytes; client previews are never trusted as commits. */
  public async importProject(
    id: string,
    expectedRevision: number,
    format: ImportFormat,
    files: readonly IEncodedImportFile[],
  ): Promise<IProjectState> {
    const prepared = await this.preview(format, files);
    if (prepared.diagnostics.some((diagnostic) => diagnostic.severity === 'error')) {
      throw new ProjectError('INVALID_IMPORT', 'Resolve the import errors before applying it.');
    }
    const document = await this.validateDocument(prepared.document);
    for (const artifact of [...prepared.originals, ...prepared.assets]) {
      const digest = createHash('sha256').update(artifact.bytes).digest('hex');
      if (artifact.sha256 !== digest)
        throw new ProjectError(
          'INVALID_IMPORT',
          'The imported content failed its integrity check.',
        );
    }
    return this.afterCommit(
      await this._repository.executeTransactional(
        ProjectQueryFactory.commit(id, expectedRevision, {
          document,
          message: `Imported ${format}.`,
          imported: prepared,
          importFormat: format,
        }),
      ),
      'imported',
    );
  }

  public async resolve(id: string, contextId: string, revision?: number): Promise<ResolvedContext> {
    const state = revision === undefined ? await this.get(id) : await this.revision(id, revision);
    if (!state.document.contexts.some((context) => context.id === contextId))
      throw new ProjectError('CONTEXT_NOT_FOUND', 'The project context was not found.', 404);
    return resolveContext(state.document, contextId);
  }

  public async exportProject(id: string, revision?: number): Promise<IProjectArchive> {
    const archive = await this._repository.executeTransactional(
      ProjectQueryFactory.archive(id, revision),
    );
    const bytes = await exportProjectArchive(archive.document, archive.artifacts);
    return {
      bytes,
      filename: `varynth-${id}-r${archive.revision}.zip`,
      revision: archive.revision,
    };
  }

  public async artifact(
    id: string,
    revision: number,
    kind: 'asset' | 'original',
    artifactId: string,
    mode: 'download' | 'preview',
  ): Promise<IProjectArtifact> {
    const artifact = await this._repository.executeTransactional(
      ProjectQueryFactory.artifact(id, revision, kind, artifactId),
    );
    if (mode === 'download') return artifact;
    const image = kind === 'asset' ? inspectRasterImage(artifact.bytes, artifact.mediaType) : null;
    if (!image)
      throw new ProjectError(
        'UNSUPPORTED_PREVIEW',
        'A verified static PNG, JPEG or WebP within preview limits is required.',
      );
    return { ...artifact, image };
  }

  private async validateDocument(document: DesignDocument): Promise<DesignDocument> {
    const parsed = parseDesignDocument(document);
    const diagnostics = await validateDesignDocument(parsed);
    if (diagnostics.some((diagnostic) => diagnostic.severity === 'error'))
      throw new ProjectError('INVALID_DOCUMENT', 'The design document contains unresolved errors.');
    return parsed;
  }

  private afterCommit(
    result: IProjectMutationResult,
    reason: IProjectInvalidation['reason'],
  ): IProjectState {
    if (result.changed) this.publish(result.project, reason);
    return result.project;
  }

  private publish(project: IProject, reason: IProjectInvalidation['reason']): void {
    this._events.publish({
      type: 'projects.invalidated',
      projectId: project.id,
      revision: project.currentRevision,
      reason,
    });
  }
  // #endregion
}
