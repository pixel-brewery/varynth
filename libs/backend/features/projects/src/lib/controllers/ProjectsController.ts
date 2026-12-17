// #region Imports
import {
  Body,
  Controller,
  Delete,
  Get,
  Inject,
  Param,
  Patch,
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
  PROJECT_DELETION_MAPPING_KEY,
  PROJECT_LIST_MAPPING_KEY,
  PROJECT_MAPPING_KEY,
} from '../mappers/ProjectMappingKeys.js';
import {
  CreateProjectRequestSchema,
  type CreateProjectRequest,
} from '../models/requests/CreateProjectRequest.js';
import {
  DeleteProjectRequestSchema,
  type DeleteProjectRequest,
} from '../models/requests/DeleteProjectRequest.js';
import {
  DuplicateProjectRequestSchema,
  type DuplicateProjectRequest,
} from '../models/requests/DuplicateProjectRequest.js';
import {
  ProjectIdRequestSchema,
  type ProjectIdRequest,
} from '../models/requests/ProjectIdRequest.js';
import {
  ProjectListRequestSchema,
  type ProjectListRequest,
} from '../models/requests/ProjectListRequest.js';
import {
  UpdateProjectRequestSchema,
  type UpdateProjectRequest,
} from '../models/requests/UpdateProjectRequest.js';
import { DeleteProjectResponseSchema } from '../models/responses/DeleteProjectResponse.js';
import { ProjectListResponseSchema } from '../models/responses/ProjectListResponse.js';
import { ProjectResponseSchema } from '../models/responses/ProjectResponse.js';
import { ProjectsService } from '../services/ProjectsService.js';
import { PROJECT_API_FAILURES } from './ProjectApiFailures.js';
// #endregion

const projectEnvelope = ResponseReturn2.schema(ProjectResponseSchema);
const projectListEnvelope = ResponseReturn2.schema(ProjectListResponseSchema);
const projectDeletionEnvelope = ResponseReturn2.schema(DeleteProjectResponseSchema);

/** Project catalog and metadata transport. */
@Api({ tags: 'Projects', responses: PROJECT_API_FAILURES })
@UseFilters(ProjectsExceptionFilter)
@Controller('projects')
export class ProjectsController {
  // #region Ctor
  public constructor(
    @Inject(ProjectsService) private readonly _service: ProjectsService,
    @Inject(MappingService) private readonly _mapping: MappingService,
  ) {}
  // #endregion

  // #region Methods
  @Get()
  @Api({
    operation: { operationId: 'listProjects', summary: 'List a bounded project catalog.' },
    responses: { status: 200, standardSchema: ProjectListResponseSchema },
  })
  @SerializeOptions({ schema: projectListEnvelope })
  public async list(@Query({ schema: ProjectListRequestSchema }) query: ProjectListRequest) {
    return ResponseReturn2.ok(
      ProjectListResponseSchema,
      this._mapping.map(PROJECT_LIST_MAPPING_KEY, await this._service.list(query)),
    );
  }

  @Post()
  @Api({
    operation: {
      operationId: 'createProject',
      summary: 'Create a project and its empty initial revision.',
    },
    responses: { status: 201, standardSchema: ProjectResponseSchema },
  })
  @SerializeOptions({ schema: projectEnvelope })
  public async create(@Body({ schema: CreateProjectRequestSchema }) request: CreateProjectRequest) {
    return ResponseReturn2.created(
      ProjectResponseSchema,
      this._mapping.map(
        PROJECT_MAPPING_KEY,
        await this._service.create(request.name, request.namespace),
      ),
    );
  }

  @Get(':id')
  @Api({
    operation: { operationId: 'getProject', summary: 'Read a project and its current document.' },
    responses: { status: 200, standardSchema: ProjectResponseSchema },
  })
  @SerializeOptions({ schema: projectEnvelope })
  public async get(@Param({ schema: ProjectIdRequestSchema }) params: ProjectIdRequest) {
    return ResponseReturn2.ok(
      ProjectResponseSchema,
      this._mapping.map(PROJECT_MAPPING_KEY, await this._service.get(params.id)),
    );
  }

  @Patch(':id')
  @Api({
    operation: {
      operationId: 'updateProject',
      summary: 'Rename, archive or restore a project at its expected revision.',
    },
    responses: { status: 200, standardSchema: ProjectResponseSchema },
  })
  @SerializeOptions({ schema: projectEnvelope })
  public async update(
    @Param({ schema: ProjectIdRequestSchema }) params: ProjectIdRequest,
    @Body({ schema: UpdateProjectRequestSchema }) request: UpdateProjectRequest,
  ) {
    return ResponseReturn2.ok(
      ProjectResponseSchema,
      this._mapping.map(
        PROJECT_MAPPING_KEY,
        await this._service.updateMetadata(params.id, request.expectedRevision, {
          name: request.name,
          namespace: request.namespace,
          archived: request.archived,
        }),
      ),
    );
  }

  @Delete(':id')
  @Api({
    operation: {
      operationId: 'deleteProject',
      summary: 'Permanently delete an archived project at its expected revision.',
    },
    responses: { status: 200, standardSchema: DeleteProjectResponseSchema },
  })
  @SerializeOptions({ schema: projectDeletionEnvelope })
  public async delete(
    @Param({ schema: ProjectIdRequestSchema }) params: ProjectIdRequest,
    @Query({ schema: DeleteProjectRequestSchema }) query: DeleteProjectRequest,
  ) {
    return ResponseReturn2.ok(
      DeleteProjectResponseSchema,
      this._mapping.map(
        PROJECT_DELETION_MAPPING_KEY,
        await this._service.deleteProject(params.id, query.expectedRevision),
      ),
    );
  }

  @Post(':id/duplicate')
  @Api({
    operation: {
      operationId: 'duplicateProject',
      summary: 'Copy the current document with independently owned source and asset bytes.',
    },
    responses: { status: 201, standardSchema: ProjectResponseSchema },
  })
  @SerializeOptions({ schema: projectEnvelope })
  public async duplicate(
    @Param({ schema: ProjectIdRequestSchema }) params: ProjectIdRequest,
    @Body({ schema: DuplicateProjectRequestSchema }) request: DuplicateProjectRequest,
  ) {
    return ResponseReturn2.created(
      ProjectResponseSchema,
      this._mapping.map(
        PROJECT_MAPPING_KEY,
        await this._service.duplicate(
          params.id,
          request.expectedRevision,
          request.name,
          request.namespace,
        ),
      ),
    );
  }
  // #endregion
}
