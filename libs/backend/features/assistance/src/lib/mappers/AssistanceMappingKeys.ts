import { createMappingKey } from '@pixel-brewery/archipel-platform-mapping';
import type { IAssistanceAuthState } from '../models/entities/IAssistanceAuthState.js';
import type { IAssistanceConnection } from '../models/entities/IAssistanceConnection.js';
import type { IAssistanceResult } from '../models/entities/IAssistanceResult.js';
import type { AssistanceAuthResponse } from '../models/responses/AssistanceAuthResponse.js';
import type { AssistanceConnectionResponse } from '../models/responses/AssistanceConnectionResponse.js';
import type { AssistanceConnectionsResponse } from '../models/responses/AssistanceConnectionsResponse.js';
import type { AssistanceResultResponse } from '../models/responses/AssistanceResultResponse.js';

export const ASSISTANCE_CONNECTION_MAPPING_KEY = createMappingKey<
  IAssistanceConnection,
  AssistanceConnectionResponse
>('assistance.connection');
export const ASSISTANCE_CONNECTIONS_MAPPING_KEY = createMappingKey<
  IAssistanceConnection[],
  AssistanceConnectionsResponse
>('assistance.connections');
export const ASSISTANCE_AUTH_MAPPING_KEY = createMappingKey<
  IAssistanceAuthState,
  AssistanceAuthResponse
>('assistance.auth');
export const ASSISTANCE_RESULT_MAPPING_KEY = createMappingKey<
  IAssistanceResult,
  AssistanceResultResponse
>('assistance.result');
