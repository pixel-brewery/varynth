import { z } from 'zod';

export const AssistanceAuthResponseSchema = z
  .strictObject({
    operationId: z.uuid(),
    connectionId: z.enum(['codex-native', 'claude-native']),
    state: z.enum(['starting', 'waiting', 'verifying', 'succeeded', 'failed', 'cancelled']),
    expiresAt: z.number().int(),
    interaction: z
      .strictObject({
        id: z.string(),
        type: z.string(),
        message: z.string().nullable(),
        url: z.string().nullable(),
        code: z.string().nullable(),
        fields: z.array(
          z.strictObject({
            id: z.string(),
            label: z.string(),
            secret: z.boolean(),
            required: z.boolean(),
          }),
        ),
      })
      .nullable(),
    failureCode: z.string().nullable(),
  })
  .meta({ id: 'AssistanceAuthResponse' });
export type AssistanceAuthResponse = z.output<typeof AssistanceAuthResponseSchema>;
