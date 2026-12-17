import { z } from 'zod';
import { SnapshotSchema } from '@varynth/backend-projects';
import {
  PluginManifestSchema,
  PluginPackageSchema,
  PluginKindSchema,
} from '../../domain/PluginPackage.js';
import { PluginDiagnosticSchema, PluginFileSchema } from '../../domain/PluginResult.js';

export const PluginSummaryResponseSchema = z
  .strictObject({
    id: z.uuid(),
    manifest: PluginManifestSchema,
    fingerprint: z.string(),
    enabled: z.boolean(),
    removedAt: z.iso.datetime().nullable(),
    createdAt: z.iso.datetime(),
    updatedAt: z.iso.datetime(),
  })
  .meta({ id: 'PluginSummaryResponse' });
export type PluginSummaryResponse = z.output<typeof PluginSummaryResponseSchema>;
export const PluginListResponseSchema = z
  .strictObject({ items: z.array(PluginSummaryResponseSchema).max(64) })
  .meta({ id: 'PluginListResponse' });
export const PluginPreviewResponseSchema = z
  .strictObject({
    manifest: PluginManifestSchema,
    fingerprint: z.string(),
    sourceBytes: z.number().int(),
  })
  .meta({ id: 'PluginPreviewResponse' });
export const PluginSourceResponseSchema = z
  .strictObject({ package: PluginPackageSchema, fingerprint: z.string() })
  .meta({ id: 'PluginSourceResponse' });
export const PluginProposalResponseSchema = z
  .strictObject({
    projectId: z.uuid(),
    baseRevision: z.number().int().positive(),
    document: SnapshotSchema,
    message: z.string(),
  })
  .meta({ id: 'PluginProposalResponse' });
export const PluginResultResponseSchema = z
  .strictObject({
    kind: PluginKindSchema,
    proposal: PluginProposalResponseSchema.nullable(),
    diagnostics: z.array(PluginDiagnosticSchema).max(500),
    file: PluginFileSchema.nullable(),
  })
  .meta({ id: 'PluginResultResponse' });
