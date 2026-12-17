import { z } from 'zod';
import { SnapshotSchema } from '../../../domain/index.js';

export const CommitRevisionRequestSchema = z
  .strictObject({
    expectedRevision: z.number().int().positive(),
    document: SnapshotSchema,
    message: z.string().trim().min(1).max(2_000),
    label: z.string().trim().min(1).max(160).optional(),
  })
  .meta({ id: 'CommitRevisionRequest' });
export type CommitRevisionRequest = z.output<typeof CommitRevisionRequestSchema>;
