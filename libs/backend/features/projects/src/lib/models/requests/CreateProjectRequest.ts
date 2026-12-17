import { z } from 'zod';

export const CreateProjectRequestSchema = z
  .strictObject({
    name: z.string().trim().min(1).max(200),
    namespace: z
      .string()
      .trim()
      .min(1)
      .max(160)
      .regex(/^[a-zA-Z0-9][a-zA-Z0-9._-]*$/),
  })
  .meta({ id: 'CreateProjectRequest' });
export type CreateProjectRequest = z.output<typeof CreateProjectRequestSchema>;
