import {
  Body,
  Controller,
  Get,
  Inject,
  Param,
  Post,
  SerializeOptions,
  UseFilters,
} from '@nestjs/common';
import { ResponseReturn2 } from '@pixel-brewery/archipel-platform-core';
import { MappingService } from '@pixel-brewery/archipel-platform-mapping';
import { Api } from '@pixel-brewery/archipel-platform-openapi';
import { PluginsExceptionFilter } from '../filters/PluginsExceptionFilter.js';
import {
  PLUGIN_MAPPING,
  PLUGINS_MAPPING,
  PLUGIN_PREVIEW_MAPPING,
  PLUGIN_SOURCE_MAPPING,
  PLUGIN_RESULT_MAPPING,
} from '../mappers/PluginMappingProfile.js';
import {
  PreviewPluginRequestSchema,
  InstallPluginRequestSchema,
  PluginIdRequestSchema,
  PluginStateRequestSchema,
  type PreviewPluginRequest,
  type InstallPluginRequest,
  type PluginIdRequest,
  type PluginStateRequest,
} from '../models/requests/PluginRequests.js';
import {
  PluginSummaryResponseSchema,
  PluginListResponseSchema,
  PluginPreviewResponseSchema,
  PluginSourceResponseSchema,
} from '../models/responses/PluginResponses.js';
import { PluginsService } from '../services/PluginsService.js';
import {
  PreviewPluginResultRequestSchema,
  type PreviewPluginResultRequest,
} from '../models/requests/PluginRequests.js';
import { PluginResultResponseSchema } from '../models/responses/PluginResponses.js';

const summaryEnvelope = ResponseReturn2.schema(PluginSummaryResponseSchema);
const listEnvelope = ResponseReturn2.schema(PluginListResponseSchema);
const previewEnvelope = ResponseReturn2.schema(PluginPreviewResponseSchema);
const sourceEnvelope = ResponseReturn2.schema(PluginSourceResponseSchema);
const resultEnvelope = ResponseReturn2.schema(PluginResultResponseSchema);

@Api({ tags: 'Plugins' })
@UseFilters(PluginsExceptionFilter)
@Controller('plugins')
export class PluginsController {
  public constructor(
    @Inject(PluginsService) private readonly _service: PluginsService,
    @Inject(MappingService) private readonly _mapping: MappingService,
  ) {}

  @Get()
  @Api({
    operation: {
      operationId: 'listLocalPlugins',
      summary: 'List local packages including disabled and removed installations.',
    },
    responses: { status: 200, standardSchema: PluginListResponseSchema },
  })
  @SerializeOptions({ schema: listEnvelope })
  public async list() {
    return ResponseReturn2.ok(
      PluginListResponseSchema,
      this._mapping.map(PLUGINS_MAPPING, await this._service.list()),
    );
  }

  @Post('preview')
  @Api({
    operation: {
      operationId: 'previewLocalPlugin',
      summary: 'Inspect a local package without executing or storing its code.',
    },
    responses: { status: 201, standardSchema: PluginPreviewResponseSchema },
  })
  @SerializeOptions({ schema: previewEnvelope })
  public async preview(
    @Body({ schema: PreviewPluginRequestSchema }) request: PreviewPluginRequest,
  ) {
    return ResponseReturn2.created(
      PluginPreviewResponseSchema,
      this._mapping.map(PLUGIN_PREVIEW_MAPPING, this._service.preview(request.package)),
    );
  }

  @Post()
  @Api({
    operation: {
      operationId: 'installLocalPlugin',
      summary: 'Install immutable content after exact fingerprint and permission confirmation.',
    },
    responses: { status: 201, standardSchema: PluginSummaryResponseSchema },
  })
  @SerializeOptions({ schema: summaryEnvelope })
  public async install(
    @Body({ schema: InstallPluginRequestSchema }) request: InstallPluginRequest,
  ) {
    return ResponseReturn2.created(
      PluginSummaryResponseSchema,
      this._mapping.map(
        PLUGIN_MAPPING,
        await this._service.install(
          request.package,
          request.confirmedFingerprint,
          request.confirmedPermissions,
        ),
      ),
    );
  }

  @Get(':id/package')
  @Api({
    operation: {
      operationId: 'getLocalPluginSource',
      summary: 'Read enabled immutable source as data for an explicit sandbox run.',
    },
    responses: { status: 200, standardSchema: PluginSourceResponseSchema },
  })
  @SerializeOptions({ schema: sourceEnvelope })
  public async source(@Param({ schema: PluginIdRequestSchema }) params: PluginIdRequest) {
    return ResponseReturn2.ok(
      PluginSourceResponseSchema,
      this._mapping.map(PLUGIN_SOURCE_MAPPING, await this._service.source(params.id)),
    );
  }

  @Post(':id/state')
  @Api({
    operation: {
      operationId: 'changeLocalPluginState',
      summary: 'Explicitly enable, disable, remove or restore a local package.',
    },
    responses: { status: 201, standardSchema: PluginSummaryResponseSchema },
  })
  @SerializeOptions({ schema: summaryEnvelope })
  public async state(
    @Param({ schema: PluginIdRequestSchema }) params: PluginIdRequest,
    @Body({ schema: PluginStateRequestSchema }) request: PluginStateRequest,
  ) {
    return ResponseReturn2.created(
      PluginSummaryResponseSchema,
      this._mapping.map(PLUGIN_MAPPING, await this._service.state(params.id, request.action)),
    );
  }

  @Post(':id/results/preview')
  @Api({
    operation: {
      operationId: 'previewLocalPluginResult',
      summary:
        'Validate a role-specific transient proposal, export file or diagnostics without saving.',
    },
    responses: { status: 201, standardSchema: PluginResultResponseSchema },
  })
  @SerializeOptions({ schema: resultEnvelope })
  public async result(
    @Param({ schema: PluginIdRequestSchema }) params: PluginIdRequest,
    @Body({ schema: PreviewPluginResultRequestSchema }) request: PreviewPluginResultRequest,
  ) {
    return ResponseReturn2.created(
      PluginResultResponseSchema,
      this._mapping.map(
        PLUGIN_RESULT_MAPPING,
        await this._service.previewResult(params.id, request),
      ),
    );
  }
}
