import { z } from 'zod';

export const DeleteProjectRequestSchema = z.strictObject({
  expectedRevision: z.coerce.number().int().positive(),
});
export type DeleteProjectRequest = z.output<typeof DeleteProjectRequestSchema>;
