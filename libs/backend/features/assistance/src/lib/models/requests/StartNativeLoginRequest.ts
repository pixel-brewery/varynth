import { z } from 'zod';

export const StartNativeLoginRequestSchema = z
  .strictObject({ methodId: z.enum(['chatgpt-device', 'subscription', 'console']) })
  .meta({ id: 'AssistanceStartNativeLoginRequest' });
export type StartNativeLoginRequest = z.output<typeof StartNativeLoginRequestSchema>;
