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
  ProjectArtifactRequestSchema,
  type ProjectArtifactRequest,
} from '../models/requests/ProjectArtifactRequest.js';
import {
  ProjectArtifactQueryRequestSchema,
  type ProjectArtifactQueryRequest,
} from '../models/requests/ProjectArtifactQueryRequest.js';
import { ProjectsService } from '../services/ProjectsService.js';
import { artifactDisposition } from './artifactDisposition.js';
import { PROJECT_API_FAILURES } from './ProjectApiFailures.js';

/** Downloads remain attachments; inline delivery is restricted to verified static rasters. */
@Api({ tags: 'Projects', responses: PROJECT_API_FAILURES })
@UseFilters(ProjectsExceptionFilter)
@Controller('projects/:id/artifacts/:kind/:artifactId')
export class ProjectArtifactsController {
  public constructor(@Inject(ProjectsService) private readonly _service: ProjectsService) {}

  @Get()
  @Header('Cache-Control', 'no-store')
  @Header('X-Content-Type-Options', 'nosniff')
  @Header('Content-Security-Policy', "default-src 'none'; sandbox")
  @Api({
    operation: {
      operationId: 'getProjectArtifact',
      summary: 'Read an owned original or asset referenced by an exact project revision.',
    },
    responses: {
      status: 200,
      content: {
        'application/octet-stream': { schema: { type: 'string', format: 'binary' } },
        'image/png': { schema: { type: 'string', format: 'binary' } },
        'image/jpeg': { schema: { type: 'string', format: 'binary' } },
        'image/webp': { schema: { type: 'string', format: 'binary' } },
      },
    },
  })
  public async get(
    @Param({ schema: ProjectArtifactRequestSchema }) params: ProjectArtifactRequest,
    @Query({ schema: ProjectArtifactQueryRequestSchema }) query: ProjectArtifactQueryRequest,
  ): Promise<StreamableFile> {
    const artifact = await this._service.artifact(
      params.id,
      query.revision,
      params.kind,
      params.artifactId,
      query.mode,
    );
    return new StreamableFile(Buffer.from(artifact.bytes), {
      type: artifact.image?.mediaType ?? 'application/octet-stream',
      length: artifact.bytes.byteLength,
      disposition: artifactDisposition(artifact.name, artifact.image !== null),
    });
  }
}
