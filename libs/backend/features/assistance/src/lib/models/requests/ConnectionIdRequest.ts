import { z } from 'zod';
import { ConnectionIdSchema } from '../schemas/ConnectionIdSchema.js';

export const ConnectionIdRequestSchema = z.strictObject({ connectionId: ConnectionIdSchema });
export type ConnectionIdRequest = z.output<typeof ConnectionIdRequestSchema>;
