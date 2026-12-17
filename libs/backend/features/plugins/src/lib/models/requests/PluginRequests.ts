import { z } from 'zod';
import { PluginPermissionsSchema } from '../../domain/PluginPackage.js';

// Uploaded files and worker output are untrusted JSON until the domain package/document
// owner parses them. Validated responses publish the concrete authoritative schemas.
export const PreviewPluginRequestSchema = z
  .strictObject({ package: z.unknown() })
  .meta({ id: 'PreviewPluginRequest' });
export type PreviewPluginRequest = z.output<typeof PreviewPluginRequestSchema>;
export const InstallPluginRequestSchema = z
  .strictObject({
    package: z.unknown(),
    confirmedFingerprint: z.string().regex(/^[a-f0-9]{64}$/),
    confirmedPermissions: PluginPermissionsSchema,
  })
  .meta({ id: 'InstallPluginRequest' });
export type InstallPluginRequest = z.output<typeof InstallPluginRequestSchema>;
export const PluginIdRequestSchema = z.strictObject({ id: z.uuid() });
export type PluginIdRequest = z.output<typeof PluginIdRequestSchema>;
export const PluginStateRequestSchema = z
  .strictObject({ action: z.enum(['enable', 'disable', 'remove', 'restore']) })
  .meta({ id: 'PluginStateRequest' });
export type PluginStateRequest = z.output<typeof PluginStateRequestSchema>;
export const PreviewPluginResultRequestSchema = z
  .strictObject({
    projectId: z.uuid(),
    expectedRevision: z.number().int().positive(),
    fingerprint: z.string().regex(/^[a-f0-9]{64}$/),
    result: z.unknown(),
    input: z
      .strictObject({
        name: z
          .string()
          .min(1)
          .max(160)
          // eslint-disable-next-line no-control-regex -- Control bytes are rejected from external input.
          .regex(/^[^/\\\x00-\x1f]+$/),
        text: z.string().max(2 * 1024 * 1024),
      })
      .optional(),
  })
  .meta({ id: 'PreviewPluginResultRequest' });
export type PreviewPluginResultRequest = z.output<typeof PreviewPluginResultRequestSchema>;
