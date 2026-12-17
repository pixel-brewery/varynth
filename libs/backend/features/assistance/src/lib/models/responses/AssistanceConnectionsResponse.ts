import { z } from 'zod';
import { AssistanceConnectionResponseSchema } from './AssistanceConnectionResponse.js';

export const AssistanceConnectionsResponseSchema = z
  .strictObject({ items: z.array(AssistanceConnectionResponseSchema) })
  .meta({ id: 'AssistanceConnectionsResponse' });
export type AssistanceConnectionsResponse = z.output<typeof AssistanceConnectionsResponseSchema>;
