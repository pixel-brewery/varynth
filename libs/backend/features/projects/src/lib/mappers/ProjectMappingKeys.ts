import { createMappingKey } from '@pixel-brewery/archipel-platform-mapping';
import type { IImportPreview } from '../../importers/ImportTypes.js';
import type { ResolvedContext } from '../../domain/index.js';
import type { IProject } from '../models/entities/IProject.js';
import type { IProjectState } from '../models/entities/IProjectState.js';
import type { IRevisionPage } from '../models/entities/IRevisionPage.js';
import type { IRevisionState } from '../models/entities/IRevisionState.js';
import type { DeleteProjectResponse } from '../models/responses/DeleteProjectResponse.js';
import type { IProjectFolderState } from '../models/entities/IProjectFolderState.js';
import type { ProjectFolderResponse } from '../models/responses/ProjectFolderResponse.js';
import type { ImportPreviewResponse } from '../models/responses/ImportPreviewResponse.js';
import type { ProjectListResponse } from '../models/responses/ProjectListResponse.js';
import type { ProjectResponse } from '../models/responses/ProjectResponse.js';
import type { ResolvedContextResponse } from '../models/responses/ResolvedContextResponse.js';
import type { RevisionListResponse } from '../models/responses/RevisionListResponse.js';
import type { RevisionResponse } from '../models/responses/RevisionResponse.js';

export const PROJECT_MAPPING_KEY = createMappingKey<IProjectState, ProjectResponse>(
  'projects.project',
);
export const PROJECT_LIST_MAPPING_KEY = createMappingKey<IProject[], ProjectListResponse>(
  'projects.list',
);
export const PROJECT_DELETION_MAPPING_KEY = createMappingKey<IProject, DeleteProjectResponse>(
  'projects.deleted',
);
export const PROJECT_FOLDER_MAPPING_KEY = createMappingKey<
  IProjectFolderState,
  ProjectFolderResponse
>('projects.folder');
export const REVISION_MAPPING_KEY = createMappingKey<IRevisionState, RevisionResponse>(
  'projects.revision',
);
export const REVISION_LIST_MAPPING_KEY = createMappingKey<IRevisionPage, RevisionListResponse>(
  'projects.revisions',
);
export const IMPORT_PREVIEW_MAPPING_KEY = createMappingKey<IImportPreview, ImportPreviewResponse>(
  'projects.preview',
);
export const RESOLVED_CONTEXT_MAPPING_KEY = createMappingKey<
  ResolvedContext,
  ResolvedContextResponse
>('projects.context');
