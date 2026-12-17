import { z } from 'zod';
import { RevisionSummaryResponseSchema } from './RevisionSummaryResponse.js';

export const RevisionListResponseSchema = z
  .strictObject({
    items: z.array(RevisionSummaryResponseSchema),
    nextBefore: z.number().int().positive().nullable(),
  })
  .meta({ id: 'RevisionListResponse' });
export type RevisionListResponse = z.output<typeof RevisionListResponseSchema>;
