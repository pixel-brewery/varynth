import { z } from 'zod';

export const ProjectIdRequestSchema = z.strictObject({ id: z.uuid() });
export type ProjectIdRequest = z.output<typeof ProjectIdRequestSchema>;
