import type { ConnectionId } from './ConnectionId.js';

export interface IAssistanceConnection {
  id: ConnectionId;
  provider: string;
  kind: 'api-key' | 'native';
  state: 'disconnected' | 'connected' | 'not-checked' | 'unavailable';
  explain: boolean;
  proposal: boolean;
  limitation: string | null;
  methods: { id: string; label: string }[];
}
