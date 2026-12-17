import { z } from 'zod';
import { ConnectionIdSchema } from '../schemas/ConnectionIdSchema.js';
import { SnapshotSchema } from '@varynth/backend-projects';

export const AssistanceResultResponseSchema = z
  .strictObject({
    requestId: z.uuid(),
    connectionId: ConnectionIdSchema,
    kind: z.enum(['explain', 'proposal']),
    expectedRevision: z.number().int().min(1),
    explanation: z.string().min(1).max(24_000),
    proposal: SnapshotSchema.nullable(),
  })
  .meta({ id: 'AssistanceResultResponse' });
export type AssistanceResultResponse = z.output<typeof AssistanceResultResponseSchema>;
