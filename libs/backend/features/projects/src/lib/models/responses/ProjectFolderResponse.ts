import { z } from 'zod';

export const ProjectFolderResponseSchema = z
  .strictObject({
    projectId: z.uuid(),
    state: z.enum(['unbound', 'pending', 'synced', 'conflict', 'error']),
    path: z.string().min(1).max(4096).nullable(),
    currentRevision: z.number().int().positive(),
    syncedRevision: z.number().int().positive().nullable(),
    error: z
      .strictObject({ code: z.string().min(1).max(80), message: z.string().min(1).max(500) })
      .nullable(),
  })
  .meta({ id: 'ProjectFolderResponse' });
export type ProjectFolderResponse = z.output<typeof ProjectFolderResponseSchema>;
