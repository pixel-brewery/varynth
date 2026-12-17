// #region Imports
import { Module } from '@nestjs/common';
import { MappingModule } from '@pixel-brewery/archipel-platform-mapping';
import { SwaggerFeature } from '@pixel-brewery/archipel-platform-openapi';
import { ProjectExportController } from './controllers/ProjectExportController.js';
import { ProjectArtifactsController } from './controllers/ProjectArtifactsController.js';
import { ProjectImportsController } from './controllers/ProjectImportsController.js';
import { ProjectRevisionsController } from './controllers/ProjectRevisionsController.js';
import { ProjectTokensController } from './controllers/ProjectTokensController.js';
import { ProjectFoldersController } from './controllers/ProjectFoldersController.js';
import { ProjectsController } from './controllers/ProjectsController.js';
import { ProjectEventsService } from './events/ProjectEventsService.js';
import { ProjectMappingProfile } from './mappers/ProjectMappingProfile.js';
import { ProjectsRepository } from './repositories/ProjectsRepository.js';
import { ProjectsService } from './services/ProjectsService.js';
import { ProjectFoldersService } from './services/ProjectFoldersService.js';
// #endregion

/** The feature's composition seam for both browser and desktop API hosts. */
@SwaggerFeature({
  name: 'projects',
  title: 'Varynth Projects',
  description: 'Local versioned design-system projects.',
  tag: 'Projects',
  tags: ['Projects'],
})
@Module({
  imports: [MappingModule.withProfiles([ProjectMappingProfile])],
  controllers: [
    ProjectImportsController,
    ProjectArtifactsController,
    ProjectExportController,
    ProjectRevisionsController,
    ProjectTokensController,
    ProjectFoldersController,
    ProjectsController,
  ],
  providers: [ProjectsRepository, ProjectsService, ProjectFoldersService, ProjectEventsService],
  exports: [ProjectsService, ProjectFoldersService, ProjectEventsService],
})
export class ProjectsModule {}
