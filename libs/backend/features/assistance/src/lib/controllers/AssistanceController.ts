import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  Inject,
  Param,
  Post,
  SerializeOptions,
  UseFilters,
} from '@nestjs/common';
import { ProblemDetailResponse, ResponseReturn2 } from '@pixel-brewery/archipel-platform-core';
import { MappingService } from '@pixel-brewery/archipel-platform-mapping';
import { Api } from '@pixel-brewery/archipel-platform-openapi';
import {
  ASSISTANCE_AUTH_MAPPING_KEY,
  ASSISTANCE_CONNECTION_MAPPING_KEY,
  ASSISTANCE_CONNECTIONS_MAPPING_KEY,
  ASSISTANCE_RESULT_MAPPING_KEY,
} from '../mappers/AssistanceMappingKeys.js';
import {
  AssistanceRequestSchema,
  type AssistanceRequest,
} from '../models/requests/AssistanceRequest.js';
import {
  ConnectApiKeyRequestSchema,
  type ConnectApiKeyRequest,
} from '../models/requests/ConnectApiKeyRequest.js';
import {
  ConnectionIdRequestSchema,
  type ConnectionIdRequest,
} from '../models/requests/ConnectionIdRequest.js';
import {
  OperationIdRequestSchema,
  type OperationIdRequest,
} from '../models/requests/OperationIdRequest.js';
import {
  RequestIdRequestSchema,
  type RequestIdRequest,
} from '../models/requests/RequestIdRequest.js';
import {
  RespondNativeLoginRequestSchema,
  type RespondNativeLoginRequest,
} from '../models/requests/RespondNativeLoginRequest.js';
import {
  StartNativeLoginRequestSchema,
  type StartNativeLoginRequest,
} from '../models/requests/StartNativeLoginRequest.js';
import { AssistanceAuthResponseSchema } from '../models/responses/AssistanceAuthResponse.js';
import { AssistanceCancellationResponseSchema } from '../models/responses/AssistanceCancellationResponse.js';
import { AssistanceConnectionResponseSchema } from '../models/responses/AssistanceConnectionResponse.js';
import { AssistanceConnectionsResponseSchema } from '../models/responses/AssistanceConnectionsResponse.js';
import { AssistanceResultResponseSchema } from '../models/responses/AssistanceResultResponse.js';
import { AssistanceService } from '../services/AssistanceService.js';
import { AssistanceExceptionFilter } from './AssistanceExceptionFilter.js';

const connectionsEnvelope = ResponseReturn2.schema(AssistanceConnectionsResponseSchema);
const connectionEnvelope = ResponseReturn2.schema(AssistanceConnectionResponseSchema);
const authEnvelope = ResponseReturn2.schema(AssistanceAuthResponseSchema);
const resultEnvelope = ResponseReturn2.schema(AssistanceResultResponseSchema);
const cancellationEnvelope = ResponseReturn2.schema(AssistanceCancellationResponseSchema);

@Api({
  tags: 'Assistance',
  responses: [
    {
      status: 404,
      description: 'The sign-in operation no longer exists.',
      type: ProblemDetailResponse,
    },
    {
      status: 409,
      description: 'The request was cancelled, replayed, or its connection is changing.',
      type: ProblemDetailResponse,
    },
    {
      status: 413,
      description: 'The selected unsaved input exceeds the assistance budget.',
      type: ProblemDetailResponse,
    },
    {
      status: 422,
      description: 'The operation, document or model is invalid.',
      type: ProblemDetailResponse,
    },
    {
      status: 429,
      description: 'The assistance or sign-in capacity is exhausted.',
      type: ProblemDetailResponse,
    },
    {
      status: 502,
      description: 'The provider output is invalid or exceeds the output budget.',
      type: ProblemDetailResponse,
    },
    {
      status: 503,
      description: 'The selected connection or execution policy is unavailable.',
      type: ProblemDetailResponse,
    },
    { status: 504, description: 'The assistance deadline expired.', type: ProblemDetailResponse },
  ],
})
@UseFilters(AssistanceExceptionFilter)
@Controller('assistance')
export class AssistanceController {
  public constructor(
    @Inject(AssistanceService) private readonly _service: AssistanceService,
    @Inject(MappingService) private readonly _mapping: MappingService,
  ) {}

  @Get('connections')
  @Header('Cache-Control', 'no-store')
  @Api({
    operation: {
      operationId: 'listAssistanceConnections',
      summary: 'List local connection state without provider or native I/O.',
    },
    responses: { status: 200, standardSchema: AssistanceConnectionsResponseSchema },
  })
  @SerializeOptions({ schema: connectionsEnvelope })
  public list() {
    return ResponseReturn2.ok(
      AssistanceConnectionsResponseSchema,
      this._mapping.map(ASSISTANCE_CONNECTIONS_MAPPING_KEY, this._service.list()),
    );
  }

  @Post('connections/:connectionId/api-key')
  @HttpCode(200)
  @Api({
    operation: {
      operationId: 'connectAssistanceApiKey',
      summary: 'Verify and retain an API key in backend session memory.',
    },
    responses: { status: 200, standardSchema: AssistanceConnectionResponseSchema },
  })
  @SerializeOptions({ schema: connectionEnvelope })
  public async connect(
    @Param({ schema: ConnectionIdRequestSchema }) params: ConnectionIdRequest,
    @Body({ schema: ConnectApiKeyRequestSchema }) request: ConnectApiKeyRequest,
  ) {
    return ResponseReturn2.ok(
      AssistanceConnectionResponseSchema,
      this._mapping.map(
        ASSISTANCE_CONNECTION_MAPPING_KEY,
        await this._service.connect(params.connectionId, request.apiKey),
      ),
    );
  }

  @Delete('connections/:connectionId')
  @Api({
    operation: {
      operationId: 'disconnectAssistanceConnection',
      summary: 'Explicitly disconnect this API key or isolated native profile.',
    },
    responses: { status: 200, standardSchema: AssistanceConnectionResponseSchema },
  })
  @SerializeOptions({ schema: connectionEnvelope })
  public async disconnect(
    @Param({ schema: ConnectionIdRequestSchema }) params: ConnectionIdRequest,
  ) {
    return ResponseReturn2.ok(
      AssistanceConnectionResponseSchema,
      this._mapping.map(
        ASSISTANCE_CONNECTION_MAPPING_KEY,
        await this._service.disconnect(params.connectionId),
      ),
    );
  }

  @Post('connections/:connectionId/status')
  @HttpCode(200)
  @Api({
    operation: {
      operationId: 'checkAssistanceConnection',
      summary: 'Explicitly check the selected provider key or installed native CLI profile.',
    },
    responses: { status: 200, standardSchema: AssistanceConnectionResponseSchema },
  })
  @SerializeOptions({ schema: connectionEnvelope })
  public async status(@Param({ schema: ConnectionIdRequestSchema }) params: ConnectionIdRequest) {
    return ResponseReturn2.ok(
      AssistanceConnectionResponseSchema,
      this._mapping.map(
        ASSISTANCE_CONNECTION_MAPPING_KEY,
        await this._service.status(params.connectionId),
      ),
    );
  }

  @Post('connections/:connectionId/login')
  @Header('Cache-Control', 'no-store')
  @HttpCode(202)
  @Api({
    operation: {
      operationId: 'startAssistanceNativeLogin',
      summary: 'Start only the explicitly selected native sign-in procedure.',
    },
    responses: { status: 202, standardSchema: AssistanceAuthResponseSchema },
  })
  @SerializeOptions({ schema: authEnvelope })
  public async login(
    @Param({ schema: ConnectionIdRequestSchema }) params: ConnectionIdRequest,
    @Body({ schema: StartNativeLoginRequestSchema }) request: StartNativeLoginRequest,
  ) {
    return ResponseReturn2.accepted(
      AssistanceAuthResponseSchema,
      this._mapping.map(
        ASSISTANCE_AUTH_MAPPING_KEY,
        await this._service.startLogin(params.connectionId, request.methodId),
      ),
    );
  }

  @Get('auth/:operationId')
  @Header('Cache-Control', 'no-store')
  @Api({
    operation: {
      operationId: 'getAssistanceNativeLogin',
      summary: 'Read the current correlated sign-in interaction without starting native work.',
    },
    responses: { status: 200, standardSchema: AssistanceAuthResponseSchema },
  })
  @SerializeOptions({ schema: authEnvelope })
  public auth(@Param({ schema: OperationIdRequestSchema }) params: OperationIdRequest) {
    return ResponseReturn2.ok(
      AssistanceAuthResponseSchema,
      this._mapping.map(ASSISTANCE_AUTH_MAPPING_KEY, this._service.authState(params.operationId)),
    );
  }

  @Post('auth/:operationId/respond')
  @HttpCode(200)
  @Api({
    operation: {
      operationId: 'respondAssistanceNativeLogin',
      summary: 'Submit input to the current isolated sign-in interaction.',
    },
    responses: { status: 200, standardSchema: AssistanceAuthResponseSchema },
  })
  @SerializeOptions({ schema: authEnvelope })
  public respond(
    @Param({ schema: OperationIdRequestSchema }) params: OperationIdRequest,
    @Body({ schema: RespondNativeLoginRequestSchema }) request: RespondNativeLoginRequest,
  ) {
    return ResponseReturn2.ok(
      AssistanceAuthResponseSchema,
      this._mapping.map(
        ASSISTANCE_AUTH_MAPPING_KEY,
        this._service.respondLogin(params.operationId, request.interactionId, request.values),
      ),
    );
  }

  @Delete('auth/:operationId')
  @Api({
    operation: {
      operationId: 'cancelAssistanceNativeLogin',
      summary: 'Cancel native sign-in and await owned process cleanup.',
    },
    responses: { status: 200, standardSchema: AssistanceAuthResponseSchema },
  })
  @SerializeOptions({ schema: authEnvelope })
  public async cancelLogin(
    @Param({ schema: OperationIdRequestSchema }) params: OperationIdRequest,
  ) {
    return ResponseReturn2.ok(
      AssistanceAuthResponseSchema,
      this._mapping.map(
        ASSISTANCE_AUTH_MAPPING_KEY,
        await this._service.cancelLogin(params.operationId),
      ),
    );
  }

  @Post('requests')
  @HttpCode(200)
  @Api({
    operation: {
      operationId: 'requestAssistance',
      summary: 'Explain or propose changes to a supplied unsaved document without saving it.',
    },
    responses: { status: 200, standardSchema: AssistanceResultResponseSchema },
  })
  @SerializeOptions({ schema: resultEnvelope })
  public async request(@Body({ schema: AssistanceRequestSchema }) request: AssistanceRequest) {
    return ResponseReturn2.ok(
      AssistanceResultResponseSchema,
      this._mapping.map(ASSISTANCE_RESULT_MAPPING_KEY, await this._service.request(request)),
    );
  }

  @Delete('requests/:requestId')
  @Api({
    operation: {
      operationId: 'cancelAssistanceRequest',
      summary:
        'Cancel active work or retain a bounded cancellation intent before request admission.',
    },
    responses: { status: 200, standardSchema: AssistanceCancellationResponseSchema },
  })
  @SerializeOptions({ schema: cancellationEnvelope })
  public async cancel(@Param({ schema: RequestIdRequestSchema }) params: RequestIdRequest) {
    return ResponseReturn2.ok(AssistanceCancellationResponseSchema, {
      cancelled: await this._service.cancel(params.requestId),
    });
  }
}
