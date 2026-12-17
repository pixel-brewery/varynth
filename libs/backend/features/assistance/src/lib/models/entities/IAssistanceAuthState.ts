import type { NativeConnectionId } from './NativeConnectionId.js';

export interface IAssistanceAuthState {
  operationId: string;
  connectionId: NativeConnectionId;
  state: 'starting' | 'waiting' | 'verifying' | 'succeeded' | 'failed' | 'cancelled';
  expiresAt: number;
  interaction: {
    id: string;
    type: string;
    message: string | null;
    url: string | null;
    code: string | null;
    fields: { id: string; label: string; secret: boolean; required: boolean }[];
  } | null;
  failureCode: string | null;
}
