import { z } from 'zod';
import { JsonValueSchema } from '../../../domain/index.js';
import { ImportDiagnosticResponseSchema } from './ImportDiagnosticResponse.js';

export const ResolvedContextResponseSchema = z
  .strictObject({
    contextId: z.string(),
    tokens: z.array(
      z.strictObject({
        id: z.string(),
        path: z.string(),
        setId: z.string(),
        type: z.string(),
        value: JsonValueSchema,
        rawValue: JsonValueSchema,
        description: z.string(),
        references: z.array(z.string()),
        sourcePath: z.string(),
      }),
    ),
    diagnostics: z.array(ImportDiagnosticResponseSchema),
  })
  .meta({ id: 'ResolvedContextResponse' });
export type ResolvedContextResponse = z.output<typeof ResolvedContextResponseSchema>;
