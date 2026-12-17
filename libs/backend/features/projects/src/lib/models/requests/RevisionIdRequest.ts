import { z } from 'zod';

export const RevisionIdRequestSchema = z.strictObject({
  id: z.uuid(),
  revision: z.coerce.number().int().positive(),
});
export type RevisionIdRequest = z.output<typeof RevisionIdRequestSchema>;
