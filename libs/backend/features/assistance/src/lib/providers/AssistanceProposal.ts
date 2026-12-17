import { z } from 'zod';
import { SnapshotSchema } from '@varynth/backend-projects';

/** Provider output is checked by the canonical semantic validator before returning. */
export const AssistanceProposalSchema = z.strictObject({
  explanation: z.string().trim().min(1).max(24_000),
  document: SnapshotSchema,
});
export type AssistanceProposal = z.output<typeof AssistanceProposalSchema>;
