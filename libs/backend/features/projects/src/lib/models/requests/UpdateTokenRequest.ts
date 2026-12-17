import { z } from 'zod';
import { JsonValueSchema } from '../../../domain/index.js';

export const UpdateTokenRequestSchema = z
  .strictObject({
    expectedRevision: z.number().int().positive(),
    setId: z.string().min(1).max(160),
    path: z.string().min(1).max(512),
    value: JsonValueSchema,
  })
  .meta({ id: 'UpdateTokenRequest' });
export type UpdateTokenRequest = z.output<typeof UpdateTokenRequestSchema>;
