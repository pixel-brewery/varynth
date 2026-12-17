import type { DesignDocument } from '@varynth/backend-projects';
import type { ConnectionId } from './ConnectionId.js';

export interface IAssistanceInput {
  requestId: string;
  connectionId: ConnectionId;
  kind: 'explain' | 'proposal';
  expectedRevision: number;
  prompt: string;
  document: DesignDocument;
  model?: string;
}
