import { z } from 'zod';

export const RevisionSummaryResponseSchema = z
  .strictObject({
    id: z.uuid(),
    projectId: z.uuid(),
    number: z.number().int().positive(),
    label: z.string().nullable(),
    message: z.string(),
    createdAt: z.iso.datetime(),
  })
  .meta({ id: 'RevisionSummaryResponse' });
export type RevisionSummaryResponse = z.output<typeof RevisionSummaryResponseSchema>;
