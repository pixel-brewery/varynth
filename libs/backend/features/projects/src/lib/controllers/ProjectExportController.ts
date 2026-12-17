// #region Imports
import {
  Controller,
  Get,
  Header,
  Inject,
  Param,
  Query,
  StreamableFile,
  UseFilters,
} from '@nestjs/common';
import { Api } from '@pixel-brewery/archipel-platform-openapi';
import { ProjectsExceptionFilter } from '../filters/ProjectsExceptionFilter.js';
import {
  ProjectIdRequestSchema,
  type ProjectIdRequest,
} from '../models/requests/ProjectIdRequest.js';
import {
  RevisionQueryRequestSchema,
  type RevisionQueryRequest,
} from '../models/requests/RevisionQueryRequest.js';
import { ProjectsService } from '../services/ProjectsService.js';
import { PROJECT_API_FAILURES } from './ProjectApiFailures.js';
// #endregion

/** A binary exact-revision download, deliberately outside the JSON envelope. */
@Api({ tags: 'Projects', responses: PROJECT_API_FAILURES })
@UseFilters(ProjectsExceptionFilter)
@Controller('projects/:id/export')
export class ProjectExportController {
  // #region Ctor
  public constructor(@Inject(ProjectsService) private readonly _service: ProjectsService) {}
  // #endregion

  // #region Methods
  @Get()
  @Header('Cache-Control', 'no-store')
  @Api({
    operation: {
      operationId: 'exportProject',
      summary: 'Download a portable archive for the selected immutable revision.',
    },
    produces: 'application/zip',
    responses: {
      status: 200,
      content: { 'application/zip': { schema: { type: 'string', format: 'binary' } } },
    },
  })
  public async export(
    @Param({ schema: ProjectIdRequestSchema }) params: ProjectIdRequest,
    @Query({ schema: RevisionQueryRequestSchema }) query: RevisionQueryRequest,
  ): Promise<StreamableFile> {
    const archive = await this._service.exportProject(params.id, query.revision);
    return new StreamableFile(Buffer.from(archive.bytes), {
      type: 'application/zip',
      disposition: `attachment; filename="${archive.filename}"`,
      length: archive.bytes.byteLength,
    });
  }
  // #endregion
}
