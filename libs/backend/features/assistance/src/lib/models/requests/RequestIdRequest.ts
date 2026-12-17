import { z } from 'zod';

export const RequestIdRequestSchema = z.strictObject({ requestId: z.uuid() });
export type RequestIdRequest = z.output<typeof RequestIdRequestSchema>;
