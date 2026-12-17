// #region Imports
import {
  Body,
  Controller,
  Get,
  Inject,
  Param,
  Post,
  Query,
  SerializeOptions,
  UseFilters,
} from '@nestjs/common';
import { ResponseReturn2 } from '@pixel-brewery/archipel-platform-core';
import { MappingService } from '@pixel-brewery/archipel-platform-mapping';
import { Api } from '@pixel-brewery/archipel-platform-openapi';
import { ProjectsExceptionFilter } from '../filters/ProjectsExceptionFilter.js';
import {
  PROJECT_MAPPING_KEY,
  REVISION_LIST_MAPPING_KEY,
  REVISION_MAPPING_KEY,
} from '../mappers/ProjectMappingKeys.js';
import {
  CommitRevisionRequestSchema,
  type CommitRevisionRequest,
} from '../models/requests/CommitRevisionRequest.js';
import {
  ProjectIdRequestSchema,
  type ProjectIdRequest,
} from '../models/requests/ProjectIdRequest.js';
import {
  RevisionIdRequestSchema,
  type RevisionIdRequest,
} from '../models/requests/RevisionIdRequest.js';
import {
  RevisionListRequestSchema,
  type RevisionListRequest,
} from '../models/requests/RevisionListRequest.js';
import { ProjectResponseSchema } from '../models/responses/ProjectResponse.js';
import { RevisionListResponseSchema } from '../models/responses/RevisionListResponse.js';
import { RevisionResponseSchema } from '../models/responses/RevisionResponse.js';
import { ProjectsService } from '../services/ProjectsService.js';
import { PROJECT_API_FAILURES } from './ProjectApiFailures.js';
// #endregion

const projectEnvelope = ResponseReturn2.schema(ProjectResponseSchema);
const revisionEnvelope = ResponseReturn2.schema(RevisionResponseSchema);
const revisionListEnvelope = ResponseReturn2.schema(RevisionListResponseSchema);

/** Immutable history and the generic validated checkpoint path. */
@Api({ tags: 'Projects', responses: PROJECT_API_FAILURES })
@UseFilters(ProjectsExceptionFilter)
@Controller('projects/:id/revisions')
export class ProjectRevisionsController {
  // #region Ctor
  public constructor(
    @Inject(ProjectsService) private readonly _service: ProjectsService,
    @Inject(MappingService) private readonly _mapping: MappingService,
  ) {}
  // #endregion

  // #region Methods
  @Get()
  @Api({
    operation: {
      operationId: 'listProjectRevisions',
      summary: 'Read immutable revision metadata, newest first.',
    },
    responses: { status: 200, standardSchema: RevisionListResponseSchema },
  })
  @SerializeOptions({ schema: revisionListEnvelope })
  public async list(
    @Param({ schema: ProjectIdRequestSchema }) params: ProjectIdRequest,
    @Query({ schema: RevisionListRequestSchema }) query: RevisionListRequest,
  ) {
    return ResponseReturn2.ok(
      RevisionListResponseSchema,
      this._mapping.map(
        REVISION_LIST_MAPPING_KEY,
        await this._service.revisions(params.id, query.limit, query.before),
      ),
    );
  }

  @Get(':revision')
  @Api({
    operation: { operationId: 'getProjectRevision', summary: 'Read an exact historical document.' },
    responses: { status: 200, standardSchema: RevisionResponseSchema },
  })
  @SerializeOptions({ schema: revisionEnvelope })
  public async get(@Param({ schema: RevisionIdRequestSchema }) params: RevisionIdRequest) {
    return ResponseReturn2.ok(
      RevisionResponseSchema,
      this._mapping.map(
        REVISION_MAPPING_KEY,
        await this._service.revision(params.id, params.revision),
      ),
    );
  }

  @Post()
  @Api({
    operation: {
      operationId: 'commitProjectRevision',
      summary: 'Validate and atomically commit a document against its expected head.',
    },
    responses: { status: 201, standardSchema: ProjectResponseSchema },
  })
  @SerializeOptions({ schema: projectEnvelope })
  public async commit(
    @Param({ schema: ProjectIdRequestSchema }) params: ProjectIdRequest,
    @Body({ schema: CommitRevisionRequestSchema }) request: CommitRevisionRequest,
  ) {
    return ResponseReturn2.created(
      ProjectResponseSchema,
      this._mapping.map(
        PROJECT_MAPPING_KEY,
        await this._service.commitRevision(
          params.id,
          request.expectedRevision,
          request.document,
          request.message,
          request.label,
        ),
      ),
    );
  }
  // #endregion
}
