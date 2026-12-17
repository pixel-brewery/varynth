import { z } from 'zod';

export const ContextIdRequestSchema = z.strictObject({
  id: z.uuid(),
  contextId: z.string().min(1).max(160),
});
export type ContextIdRequest = z.output<typeof ContextIdRequestSchema>;
