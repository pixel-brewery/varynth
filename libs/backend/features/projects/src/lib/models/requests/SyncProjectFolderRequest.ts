import { z } from 'zod';

export const SyncProjectFolderRequestSchema = z
  .strictObject({
    expectedRevision: z.number().int().positive(),
  })
  .meta({ id: 'SyncProjectFolderRequest' });
export type SyncProjectFolderRequest = z.output<typeof SyncProjectFolderRequestSchema>;
