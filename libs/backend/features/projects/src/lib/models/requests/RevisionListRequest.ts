import { z } from 'zod';

export const RevisionListRequestSchema = z.strictObject({
  before: z.coerce.number().int().positive().optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});
export type RevisionListRequest = z.output<typeof RevisionListRequestSchema>;
