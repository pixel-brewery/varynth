// #region Imports
import {
  Body,
  Controller,
  Get,
  Inject,
  Param,
  Patch,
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
  RESOLVED_CONTEXT_MAPPING_KEY,
} from '../mappers/ProjectMappingKeys.js';
import {
  ContextIdRequestSchema,
  type ContextIdRequest,
} from '../models/requests/ContextIdRequest.js';
import {
  ProjectIdRequestSchema,
  type ProjectIdRequest,
} from '../models/requests/ProjectIdRequest.js';
import {
  RevisionQueryRequestSchema,
  type RevisionQueryRequest,
} from '../models/requests/RevisionQueryRequest.js';
import {
  UpdateTokenRequestSchema,
  type UpdateTokenRequest,
} from '../models/requests/UpdateTokenRequest.js';
import { ProjectResponseSchema } from '../models/responses/ProjectResponse.js';
import { ResolvedContextResponseSchema } from '../models/responses/ResolvedContextResponse.js';
import { ProjectsService } from '../services/ProjectsService.js';
import { PROJECT_API_FAILURES } from './ProjectApiFailures.js';
// #endregion

const projectEnvelope = ResponseReturn2.schema(ProjectResponseSchema);
const contextEnvelope = ResponseReturn2.schema(ResolvedContextResponseSchema);

/** Manual token edits and actual resolver output for all visualizations. */
@Api({ tags: 'Projects', responses: PROJECT_API_FAILURES })
@UseFilters(ProjectsExceptionFilter)
@Controller('projects/:id')
export class ProjectTokensController {
  // #region Ctor
  public constructor(
    @Inject(ProjectsService) private readonly _service: ProjectsService,
    @Inject(MappingService) private readonly _mapping: MappingService,
  ) {}
  // #endregion

  // #region Methods
  @Patch('tokens')
  @Api({
    operation: {
      operationId: 'updateProjectToken',
      summary: 'Apply one token value through the validated revision transaction.',
    },
    responses: { status: 200, standardSchema: ProjectResponseSchema },
  })
  @SerializeOptions({ schema: projectEnvelope })
  public async update(
    @Param({ schema: ProjectIdRequestSchema }) params: ProjectIdRequest,
    @Body({ schema: UpdateTokenRequestSchema }) request: UpdateTokenRequest,
  ) {
    return ResponseReturn2.ok(
      ProjectResponseSchema,
      this._mapping.map(
        PROJECT_MAPPING_KEY,
        await this._service.updateToken(params.id, request.expectedRevision, {
          setId: request.setId,
          path: request.path,
          value: request.value,
        }),
      ),
    );
  }

  @Get('contexts/:contextId')
  @Api({
    operation: {
      operationId: 'resolveProjectContext',
      summary: 'Resolve real token values and alias edges for a project context.',
    },
    responses: { status: 200, standardSchema: ResolvedContextResponseSchema },
  })
  @SerializeOptions({ schema: contextEnvelope })
  public async resolve(
    @Param({ schema: ContextIdRequestSchema }) params: ContextIdRequest,
    @Query({ schema: RevisionQueryRequestSchema }) query: RevisionQueryRequest,
  ) {
    return ResponseReturn2.ok(
      ResolvedContextResponseSchema,
      this._mapping.map(
        RESOLVED_CONTEXT_MAPPING_KEY,
        await this._service.resolve(params.id, params.contextId, query.revision),
      ),
    );
  }
  // #endregion
}
