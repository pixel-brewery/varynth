import { z } from 'zod';

export const AssistanceCancellationResponseSchema = z
  .strictObject({ cancelled: z.boolean() })
  .meta({ id: 'AssistanceCancellationResponse' });
export type AssistanceCancellationResponse = z.output<typeof AssistanceCancellationResponseSchema>;
