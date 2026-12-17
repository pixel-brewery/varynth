import { z } from 'zod';
import { CreateProjectRequestSchema } from './CreateProjectRequest.js';

export const UpdateProjectRequestSchema = z
  .strictObject({
    expectedRevision: z.number().int().positive(),
    name: CreateProjectRequestSchema.shape.name.optional(),
    namespace: CreateProjectRequestSchema.shape.namespace.optional(),
    archived: z.boolean().optional(),
  })
  .refine(
    (value) =>
      value.name !== undefined || value.namespace !== undefined || value.archived !== undefined,
    'At least one metadata change is required.',
  )
  .meta({ id: 'UpdateProjectRequest' });
export type UpdateProjectRequest = z.output<typeof UpdateProjectRequestSchema>;
