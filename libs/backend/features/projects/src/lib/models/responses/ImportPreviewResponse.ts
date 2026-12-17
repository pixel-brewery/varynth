import { z } from 'zod';
import { SnapshotSchema } from '../../../domain/index.js';
import { ImportDiagnosticResponseSchema } from './ImportDiagnosticResponse.js';

const artifact = z.strictObject({
  id: z.uuid(),
  path: z.string(),
  mediaType: z.string(),
  sha256: z.string().regex(/^[a-f0-9]{64}$/),
  byteLength: z.number().int().nonnegative(),
});
export const ImportPreviewResponseSchema = z
  .strictObject({
    document: SnapshotSchema,
    originals: z.array(artifact),
    assets: z.array(artifact),
    diagnostics: z.array(ImportDiagnosticResponseSchema),
  })
  .meta({ id: 'ImportPreviewResponse' });
export type ImportPreviewResponse = z.output<typeof ImportPreviewResponseSchema>;
