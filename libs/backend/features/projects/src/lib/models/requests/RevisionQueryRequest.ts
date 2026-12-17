import { z } from 'zod';

export const RevisionQueryRequestSchema = z.strictObject({
  revision: z.coerce.number().int().positive().optional(),
});
export type RevisionQueryRequest = z.output<typeof RevisionQueryRequestSchema>;
