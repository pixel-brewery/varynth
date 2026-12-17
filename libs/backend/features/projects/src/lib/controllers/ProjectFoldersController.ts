import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Inject,
  Param,
  Post,
  SerializeOptions,
  UseFilters,
} from '@nestjs/common';
import { ResponseReturn2 } from '@pixel-brewery/archipel-platform-core';
import { MappingService } from '@pixel-brewery/archipel-platform-mapping';
import { Api } from '@pixel-brewery/archipel-platform-openapi';
import { ProjectsExceptionFilter } from '../filters/ProjectsExceptionFilter.js';
import { PROJECT_FOLDER_MAPPING_KEY } from '../mappers/ProjectMappingKeys.js';
import {
  ProjectIdRequestSchema,
  type ProjectIdRequest,
} from '../models/requests/ProjectIdRequest.js';
import {
  SyncProjectFolderRequestSchema,
  type SyncProjectFolderRequest,
} from '../models/requests/SyncProjectFolderRequest.js';
import { ProjectFolderResponseSchema } from '../models/responses/ProjectFolderResponse.js';
import { ProjectFoldersService } from '../services/ProjectFoldersService.js';
import { PROJECT_API_FAILURES } from './ProjectApiFailures.js';

const envelope = ResponseReturn2.schema(ProjectFolderResponseSchema);

/** Admitted sessions can inspect, synchronize or detach an already host-granted binding. */
@Api({ tags: 'Projects', responses: PROJECT_API_FAILURES })
@UseFilters(ProjectsExceptionFilter)
@Controller('projects/:id/folder')
export class ProjectFoldersController {
  public constructor(
    @Inject(ProjectFoldersService) private readonly _service: ProjectFoldersService,
    @Inject(MappingService) private readonly _mapping: MappingService,
  ) {}

  @Get()
  @Api({
    operation: {
      operationId: 'getProjectFolder',
      summary: 'Read local folder projection status without filesystem repair.',
    },
    responses: { status: 200, standardSchema: ProjectFolderResponseSchema },
  })
  @SerializeOptions({ schema: envelope })
  public async get(@Param({ schema: ProjectIdRequestSchema }) params: ProjectIdRequest) {
    return ResponseReturn2.ok(
      ProjectFolderResponseSchema,
      this._mapping.map(PROJECT_FOLDER_MAPPING_KEY, await this._service.status(params.id)),
    );
  }

  @Post('sync')
  @HttpCode(200)
  @Api({
    operation: {
      operationId: 'syncProjectFolder',
      summary: 'Synchronize the expected saved revision into its host-granted folder.',
    },
    responses: { status: 200, standardSchema: ProjectFolderResponseSchema },
  })
  @SerializeOptions({ schema: envelope })
  public async sync(
    @Param({ schema: ProjectIdRequestSchema }) params: ProjectIdRequest,
    @Body({ schema: SyncProjectFolderRequestSchema }) request: SyncProjectFolderRequest,
  ) {
    return ResponseReturn2.ok(
      ProjectFolderResponseSchema,
      this._mapping.map(
        PROJECT_FOLDER_MAPPING_KEY,
        await this._service.sync(params.id, request.expectedRevision),
      ),
    );
  }

  @Delete()
  @Api({
    operation: {
      operationId: 'detachProjectFolder',
      summary: 'Detach the folder while preserving all repository files.',
    },
    responses: { status: 200, standardSchema: ProjectFolderResponseSchema },
  })
  @SerializeOptions({ schema: envelope })
  public async detach(@Param({ schema: ProjectIdRequestSchema }) params: ProjectIdRequest) {
    return ResponseReturn2.ok(
      ProjectFolderResponseSchema,
      this._mapping.map(PROJECT_FOLDER_MAPPING_KEY, await this._service.detach(params.id)),
    );
  }
}
