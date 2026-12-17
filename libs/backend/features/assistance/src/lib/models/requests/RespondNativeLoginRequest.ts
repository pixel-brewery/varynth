import { z } from 'zod';

export const RespondNativeLoginRequestSchema = z
  .strictObject({
    interactionId: z.uuid(),
    values: z
      .record(z.string().regex(/^[a-zA-Z][a-zA-Z0-9_-]{0,63}$/u), z.string().max(8_192))
      .refine((values) => Object.keys(values).length <= 4),
  })
  .meta({ id: 'AssistanceRespondNativeLoginRequest' });
export type RespondNativeLoginRequest = z.output<typeof RespondNativeLoginRequestSchema>;
