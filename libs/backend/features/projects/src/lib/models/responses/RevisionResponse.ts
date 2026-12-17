import { z } from 'zod';
import { SnapshotSchema } from '../../../domain/index.js';
import { RevisionSummaryResponseSchema } from './RevisionSummaryResponse.js';

export const RevisionResponseSchema = RevisionSummaryResponseSchema.extend({
  document: SnapshotSchema,
}).meta({ id: 'RevisionResponse' });
export type RevisionResponse = z.output<typeof RevisionResponseSchema>;
