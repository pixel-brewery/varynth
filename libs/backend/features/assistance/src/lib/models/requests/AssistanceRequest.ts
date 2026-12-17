import { z } from 'zod';
import { ConnectionIdSchema } from '../schemas/ConnectionIdSchema.js';
import { SnapshotSchema } from '@varynth/backend-projects';
import { ASSISTANCE_LIMITS } from '../AssistanceLimits.js';

export const AssistanceRequestSchema = z
  .strictObject({
    requestId: z.uuid(),
    connectionId: ConnectionIdSchema,
    kind: z.enum(['explain', 'proposal']),
    expectedRevision: z.number().int().min(1),
    prompt: z.string().trim().min(1).max(ASSISTANCE_LIMITS.promptCharacters),
    document: SnapshotSchema,
    model: z
      .string()
      .min(1)
      .max(128)
      .regex(/^[a-zA-Z0-9][a-zA-Z0-9._:-]*$/u)
      .optional(),
  })
  .meta({ id: 'AssistanceRequest' });
export type AssistanceRequest = z.output<typeof AssistanceRequestSchema>;
