import { z } from 'zod';
import { ImportPreviewRequestSchema } from './ImportPreviewRequest.js';

export const ImportProjectRequestSchema = ImportPreviewRequestSchema.safeExtend({
  expectedRevision: z.number().int().positive(),
}).meta({ id: 'ImportProjectRequest' });
export type ImportProjectRequest = z.output<typeof ImportProjectRequestSchema>;
