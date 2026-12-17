import { z } from 'zod';
import { CreateProjectRequestSchema } from './CreateProjectRequest.js';

export const DuplicateProjectRequestSchema = z
  .strictObject({
    expectedRevision: z.number().int().positive(),
    name: CreateProjectRequestSchema.shape.name.optional(),
    namespace: CreateProjectRequestSchema.shape.namespace.optional(),
  })
  .meta({ id: 'DuplicateProjectRequest' });
export type DuplicateProjectRequest = z.output<typeof DuplicateProjectRequestSchema>;
