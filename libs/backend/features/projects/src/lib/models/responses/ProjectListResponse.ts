import { z } from 'zod';
import { ProjectSummaryResponseSchema } from './ProjectSummaryResponse.js';

export const ProjectListResponseSchema = z
  .strictObject({ items: z.array(ProjectSummaryResponseSchema) })
  .meta({ id: 'ProjectListResponse' });
export type ProjectListResponse = z.output<typeof ProjectListResponseSchema>;
