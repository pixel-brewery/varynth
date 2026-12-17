import type { DesignDocument } from '@varynth/backend-projects';
import type { ConnectionId } from './ConnectionId.js';

export interface IAssistanceResult {
  requestId: string;
  connectionId: ConnectionId;
  kind: 'explain' | 'proposal';
  expectedRevision: number;
  explanation: string;
  proposal: DesignDocument | null;
}
