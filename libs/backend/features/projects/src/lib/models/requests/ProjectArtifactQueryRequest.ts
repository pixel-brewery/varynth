import { z } from 'zod';

export const ProjectArtifactQueryRequestSchema = z.strictObject({
  revision: z.coerce.number().int().positive(),
  mode: z.enum(['download', 'preview']).default('download'),
});
export type ProjectArtifactQueryRequest = z.output<typeof ProjectArtifactQueryRequestSchema>;
