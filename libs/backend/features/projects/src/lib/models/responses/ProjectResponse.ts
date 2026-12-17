import { z } from 'zod';
import { SnapshotSchema } from '../../../domain/index.js';
import { ProjectSummaryResponseSchema } from './ProjectSummaryResponse.js';

export const ProjectResponseSchema = ProjectSummaryResponseSchema.extend({
  document: SnapshotSchema,
}).meta({ id: 'ProjectResponse' });
export type ProjectResponse = z.output<typeof ProjectResponseSchema>;
