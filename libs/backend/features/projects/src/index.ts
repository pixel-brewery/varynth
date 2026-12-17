export { ProjectsModule } from './lib/ProjectsModule.js';
// The assistance feature validates transient proposals through the project owner's canonical document boundary.
export {
  SnapshotSchema,
  createEmptyDocument,
  parseDesignDocument,
} from './domain/DesignDocument.js';
export type { DesignDocument } from './domain/DesignDocument.js';
export { validateDesignDocument } from './domain/TokenEngine.js';
export type { DesignDiagnostic } from './domain/DesignDomainError.js';
export { ProjectsService } from './lib/services/ProjectsService.js';
export { ProjectEventsService } from './lib/events/ProjectEventsService.js';
export type { IProjectInvalidation } from './lib/events/IProjectInvalidation.js';
export { ProjectError } from './lib/models/errors/ProjectError.js';
export { ProjectsExceptionFilter } from './lib/filters/ProjectsExceptionFilter.js';
export { ProjectFolderResponseSchema } from './lib/models/responses/ProjectFolderResponse.js';
export type { ProjectFolderResponse } from './lib/models/responses/ProjectFolderResponse.js';
export { ProjectFoldersService } from './lib/services/ProjectFoldersService.js';
