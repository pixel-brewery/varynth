import { z } from 'zod';
import { IMPORT_LIMITS } from '../../../importers/ImportTypes.js';

const encodedFileLimit = 4 * Math.ceil(IMPORT_LIMITS.fileBytes / 3);

export const ImportPreviewRequestSchema = z
  .strictObject({
    format: z.enum(['dtcg', 'tokens-studio', 'claude', 'mosaik', 'figma', 'varynth']),
    files: z
      .array(
        z.strictObject({
          path: z.string().min(1).max(512),
          mediaType: z.string().min(1).max(160).optional(),
          // Canonical decode/re-encode below avoids regex stack growth on valid large uploads.
          base64: z.string().max(encodedFileLimit),
        }),
      )
      .min(1)
      .max(IMPORT_LIMITS.inputFiles),
  })
  .superRefine((request, context) => {
    let total = 0;
    for (const [index, file] of request.files.entries()) {
      const bytes = Buffer.from(file.base64, 'base64');
      total += bytes.length;
      if (bytes.length > IMPORT_LIMITS.fileBytes || bytes.toString('base64') !== file.base64) {
        context.addIssue({
          code: 'custom',
          path: ['files', index, 'base64'],
          message: 'The file exceeds its limit or is not canonical base64.',
        });
      }
    }
    if (total > IMPORT_LIMITS.inputBytes)
      context.addIssue({
        code: 'custom',
        path: ['files'],
        message: 'The upload exceeds its total limit.',
      });
  })
  .meta({ id: 'ImportPreviewRequest' });
export type ImportPreviewRequest = z.output<typeof ImportPreviewRequestSchema>;
