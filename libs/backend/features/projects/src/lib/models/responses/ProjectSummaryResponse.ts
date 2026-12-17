import { z } from 'zod';

export const ProjectSummaryResponseSchema = z
  .strictObject({
    id: z.uuid(),
    name: z.string(),
    namespace: z.string(),
    currentRevision: z.number().int().positive(),
    archivedAt: z.iso.datetime().nullable(),
    createdAt: z.iso.datetime(),
    updatedAt: z.iso.datetime(),
  })
  .meta({ id: 'ProjectSummaryResponse' });
export type ProjectSummaryResponse = z.output<typeof ProjectSummaryResponseSchema>;
