import { z } from 'zod';

export const ImportDiagnosticResponseSchema = z
  .strictObject({
    severity: z.enum(['error', 'warning']),
    code: z.string(),
    message: z.string(),
    path: z.string().optional(),
    contextId: z.string().optional(),
  })
  .meta({ id: 'ImportDiagnosticResponse' });
export type ImportDiagnosticResponse = z.output<typeof ImportDiagnosticResponseSchema>;
