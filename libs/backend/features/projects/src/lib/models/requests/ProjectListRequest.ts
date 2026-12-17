import { z } from 'zod';

export const ProjectListRequestSchema = z.strictObject({
  filter: z.enum(['active', 'archived', 'all']).default('active'),
  q: z.string().trim().max(200).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});
export type ProjectListRequest = z.output<typeof ProjectListRequestSchema>;
