import { z } from 'zod';

export const ConnectApiKeyRequestSchema = z
  .strictObject({
    apiKey: z
      .string()
      .trim()
      .min(1)
      .max(8_192)
      // eslint-disable-next-line no-control-regex -- Control bytes are rejected from external input.
      .regex(/^[^\s\x00-\x1f\x7f]+$/u),
  })
  .meta({ id: 'AssistanceConnectApiKeyRequest' });
export type ConnectApiKeyRequest = z.output<typeof ConnectApiKeyRequestSchema>;
