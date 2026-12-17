import { MappingProfileBase, type IMappingBuilder } from '@pixel-brewery/archipel-platform-mapping';
import {
  ASSISTANCE_AUTH_MAPPING_KEY,
  ASSISTANCE_CONNECTION_MAPPING_KEY,
  ASSISTANCE_CONNECTIONS_MAPPING_KEY,
  ASSISTANCE_RESULT_MAPPING_KEY,
} from './AssistanceMappingKeys.js';

/** Explicit safe projections: no native paths, auth-owner internals or credential records. */
export class AssistanceMappingProfile extends MappingProfileBase {
  public configure(builder: IMappingBuilder): void {
    builder.createKeyedMap(ASSISTANCE_CONNECTION_MAPPING_KEY, (value) => ({
      id: value.id,
      provider: value.provider,
      kind: value.kind,
      state: value.state,
      explain: value.explain,
      proposal: value.proposal,
      limitation: value.limitation,
      methods: value.methods,
    }));
    builder.createKeyedMap(ASSISTANCE_CONNECTIONS_MAPPING_KEY, (values) => ({
      items: values.map((value) => ({
        id: value.id,
        provider: value.provider,
        kind: value.kind,
        state: value.state,
        explain: value.explain,
        proposal: value.proposal,
        limitation: value.limitation,
        methods: value.methods,
      })),
    }));
    builder.createKeyedMap(ASSISTANCE_AUTH_MAPPING_KEY, (value) => ({
      operationId: value.operationId,
      connectionId: value.connectionId,
      state: value.state,
      expiresAt: value.expiresAt,
      interaction: value.interaction,
      failureCode: value.failureCode,
    }));
    builder.createKeyedMap(ASSISTANCE_RESULT_MAPPING_KEY, (value) => ({
      requestId: value.requestId,
      connectionId: value.connectionId,
      kind: value.kind,
      expectedRevision: value.expectedRevision,
      explanation: value.explanation,
      proposal: value.proposal,
    }));
  }
}
