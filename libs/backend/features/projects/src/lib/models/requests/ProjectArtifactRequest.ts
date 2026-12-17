import { z } from 'zod';

export const ProjectArtifactRequestSchema = z.strictObject({
  id: z.uuid(),
  kind: z.enum(['asset', 'original']),
  artifactId: z.uuid(),
});
export type ProjectArtifactRequest = z.output<typeof ProjectArtifactRequestSchema>;
