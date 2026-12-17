import { z } from 'zod';
import { assertSafePath } from '../../domain/index.js';
import { IMPORT_LIMITS } from '../../importers/ImportTypes.js';

const hashes = z
  .record(z.string().min(1).max(512), z.string().regex(/^[a-f\d]{64}$/))
  .superRefine((files, context) => {
    if (Object.keys(files).length > IMPORT_LIMITS.archiveEntries)
      context.addIssue({ code: 'custom', message: 'Too many managed files.' });
    for (const path of Object.keys(files)) {
      try {
        assertSafePath(path);
      } catch {
        context.addIssue({ code: 'custom', message: 'Invalid managed file path.' });
      }
    }
  });

/** A durable baseline and optional interrupted exact-revision projection intent. */
export const ProjectFolderJournalSchema = z.strictObject({
  version: z.literal(1),
  files: hashes,
  pending: z.strictObject({ revision: z.number().int().positive(), files: hashes }).optional(),
});
export type ProjectFolderJournal = z.output<typeof ProjectFolderJournalSchema>;
