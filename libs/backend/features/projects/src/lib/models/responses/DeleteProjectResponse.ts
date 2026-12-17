import { z } from 'zod';

export const DeleteProjectResponseSchema = z
  .strictObject({
    id: z.uuid(),
    deleted: z.literal(true),
  })
  .meta({ id: 'DeleteProjectResponse' });
export type DeleteProjectResponse = z.output<typeof DeleteProjectResponseSchema>;
