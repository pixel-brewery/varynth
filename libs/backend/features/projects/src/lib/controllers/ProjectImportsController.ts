// #region Imports
import {
  Body,
  Controller,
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
import { IMPORT_PREVIEW_MAPPING_KEY, PROJECT_MAPPING_KEY } from '../mappers/ProjectMappingKeys.js';
import {
  ImportPreviewRequestSchema,
  type ImportPreviewRequest,
} from '../models/requests/ImportPreviewRequest.js';
import {
  ImportProjectRequestSchema,
  type ImportProjectRequest,
} from '../models/requests/ImportProjectRequest.js';
import {
  ProjectIdRequestSchema,
  type ProjectIdRequest,
} from '../models/requests/ProjectIdRequest.js';
import { ImportPreviewResponseSchema } from '../models/responses/ImportPreviewResponse.js';
import { ProjectResponseSchema } from '../models/responses/ProjectResponse.js';
import { ProjectsService } from '../services/ProjectsService.js';
import { PROJECT_API_FAILURES } from './ProjectApiFailures.js';
// #endregion

const previewEnvelope = ResponseReturn2.schema(ImportPreviewResponseSchema);
const projectEnvelope = ResponseReturn2.schema(ProjectResponseSchema);

/** Upload preview and commit are distinct calls; commit reparses original bytes. */
@Api({ tags: 'Projects', responses: PROJECT_API_FAILURES })
@UseFilters(ProjectsExceptionFilter)
@Controller('projects')
export class ProjectImportsController {
  // #region Ctor
  public constructor(
    @Inject(ProjectsService) private readonly _service: ProjectsService,
    @Inject(MappingService) private readonly _mapping: MappingService,
  ) {}
  // #endregion

  // #region Methods
  @Post('import/preview')
  @HttpCode(200)
  @Api({
    operation: {
      operationId: 'previewProjectImport',
      summary: 'Inspect bounded import bytes without changing a project.',
    },
    responses: { status: 200, standardSchema: ImportPreviewResponseSchema },
  })
  @SerializeOptions({ schema: previewEnvelope })
  public async preview(
    @Body({ schema: ImportPreviewRequestSchema }) request: ImportPreviewRequest,
  ) {
    return ResponseReturn2.ok(
      ImportPreviewResponseSchema,
      this._mapping.map(
        IMPORT_PREVIEW_MAPPING_KEY,
        await this._service.preview(request.format, request.files),
      ),
    );
  }

  @Post(':id/import')
  @HttpCode(200)
  @Api({
    operation: {
      operationId: 'importProject',
      summary: 'Reparse and atomically commit import bytes at the expected revision.',
    },
    responses: { status: 200, standardSchema: ProjectResponseSchema },
  })
  @SerializeOptions({ schema: projectEnvelope })
  public async commit(
    @Param({ schema: ProjectIdRequestSchema }) params: ProjectIdRequest,
    @Body({ schema: ImportProjectRequestSchema }) request: ImportProjectRequest,
  ) {
    return ResponseReturn2.ok(
      ProjectResponseSchema,
      this._mapping.map(
        PROJECT_MAPPING_KEY,
        await this._service.importProject(
          params.id,
          request.expectedRevision,
          request.format,
          request.files,
        ),
      ),
    );
  }
  // #endregion
}
