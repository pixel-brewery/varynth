import { z } from 'zod';

export const OperationIdRequestSchema = z.strictObject({ operationId: z.uuid() });
export type OperationIdRequest = z.output<typeof OperationIdRequestSchema>;
