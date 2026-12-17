// #region Imports
import { MappingProfileBase, type IMappingBuilder } from '@pixel-brewery/archipel-platform-mapping';
import type { IImportArtifact } from '../../importers/ImportTypes.js';
import type { IProject } from '../models/entities/IProject.js';
import type { IRevision } from '../models/entities/IRevision.js';
import type { ProjectSummaryResponse } from '../models/responses/ProjectSummaryResponse.js';
import type { RevisionSummaryResponse } from '../models/responses/RevisionSummaryResponse.js';
import {
  IMPORT_PREVIEW_MAPPING_KEY,
  PROJECT_DELETION_MAPPING_KEY,
  PROJECT_FOLDER_MAPPING_KEY,
  PROJECT_LIST_MAPPING_KEY,
  PROJECT_MAPPING_KEY,
  RESOLVED_CONTEXT_MAPPING_KEY,
  REVISION_LIST_MAPPING_KEY,
  REVISION_MAPPING_KEY,
} from './ProjectMappingKeys.js';
// #endregion

/** Owns the projection from persisted/domain values to the public wire schemas. */
export class ProjectMappingProfile extends MappingProfileBase {
  // #region Methods
  public configure(builder: IMappingBuilder): void {
    builder.createKeyedMap(PROJECT_MAPPING_KEY, (project) => ({
      ...this.summary(project),
      document: project.document,
    }));
    builder.createKeyedMap(PROJECT_LIST_MAPPING_KEY, (projects) => ({
      items: projects.map((project) => this.summary(project)),
    }));
    builder.createKeyedMap(PROJECT_DELETION_MAPPING_KEY, (project) => ({
      id: project.id,
      deleted: true as const,
    }));
    builder.createKeyedMap(PROJECT_FOLDER_MAPPING_KEY, (folder) => ({ ...folder }));
    builder.createKeyedMap(REVISION_MAPPING_KEY, (revision) => ({
      ...this.revisionSummary(revision),
      document: revision.document,
    }));
    builder.createKeyedMap(REVISION_LIST_MAPPING_KEY, (page) => ({
      items: page.items.map((revision) => this.revisionSummary(revision)),
      nextBefore: page.nextBefore,
    }));
    builder.createKeyedMap(IMPORT_PREVIEW_MAPPING_KEY, (preview) => ({
      document: preview.document,
      diagnostics: preview.diagnostics,
      originals: preview.originals.map((artifact) => this.artifact(artifact)),
      assets: preview.assets.map((artifact) => this.artifact(artifact)),
    }));
    builder.createKeyedMap(RESOLVED_CONTEXT_MAPPING_KEY, (context) => ({
      contextId: context.contextId,
      tokens: context.tokens,
      diagnostics: context.diagnostics,
    }));
  }

  private summary(project: IProject): ProjectSummaryResponse {
    return {
      id: project.id,
      name: project.name,
      namespace: project.namespace,
      currentRevision: project.currentRevision,
      archivedAt: project.archivedAt?.toISOString() ?? null,
      createdAt: project.createdAt.toISOString(),
      updatedAt: project.updatedAt.toISOString(),
    };
  }

  private revisionSummary(revision: IRevision): RevisionSummaryResponse {
    return {
      id: revision.id,
      projectId: revision.projectId,
      number: revision.number,
      label: revision.label,
      message: revision.message,
      createdAt: revision.createdAt.toISOString(),
    };
  }

  private artifact(artifact: IImportArtifact) {
    return {
      id: artifact.id,
      path: artifact.path,
      mediaType: artifact.mediaType,
      sha256: artifact.sha256,
      byteLength: artifact.bytes.byteLength,
    };
  }
  // #endregion
}
