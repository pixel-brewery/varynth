import { z } from 'zod';
import { ConnectionIdSchema } from '../schemas/ConnectionIdSchema.js';

export const AssistanceConnectionResponseSchema = z
  .strictObject({
    id: ConnectionIdSchema,
    provider: z.string(),
    kind: z.enum(['api-key', 'native']),
    state: z.enum(['disconnected', 'connected', 'not-checked', 'unavailable']),
    explain: z.boolean(),
    proposal: z.boolean(),
    limitation: z.string().nullable(),
    methods: z.array(z.strictObject({ id: z.string(), label: z.string() })),
  })
  .meta({ id: 'AssistanceConnectionResponse' });
export type AssistanceConnectionResponse = z.output<typeof AssistanceConnectionResponseSchema>;
