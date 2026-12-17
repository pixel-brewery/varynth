import { createHash } from 'node:crypto';
import { z } from 'zod';
import { PluginError } from './PluginError.js';

export const PluginKindSchema = z.enum(['transform', 'importer', 'exporter', 'check']);
export type PluginKind = z.output<typeof PluginKindSchema>;
const permissionsByKind = {
  transform: ['project:read', 'proposal:write'],
  importer: ['input:read', 'proposal:write'],
  exporter: ['project:read', 'file:write'],
  check: ['project:read', 'diagnostics:write'],
} as const;
export const PluginPermissionsSchema = z
  .array(
    z.enum(['project:read', 'input:read', 'proposal:write', 'file:write', 'diagnostics:write']),
  )
  .length(2)
  .refine(
    (permissions) => new Set(permissions).size === 2,
    'Both permissions must be declared exactly once.',
  );
export const PluginManifestSchema = z
  .strictObject({
    id: z
      .string()
      .max(120)
      .regex(/^[a-z][a-z0-9-]*(?:\.[a-z][a-z0-9-]*)+$/),
    version: z
      .string()
      .max(64)
      .regex(/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-[0-9A-Za-z.-]+)?$/),
    name: z
      .string()
      .min(1)
      .max(120)
      .refine((value) => value.trim().length > 0),
    description: z.string().max(2000),
    apiVersion: z.literal(1),
    kind: PluginKindSchema,
    permissions: PluginPermissionsSchema,
  })
  .superRefine((manifest, context) => {
    if (
      !permissionsByKind[manifest.kind].every((permission) =>
        manifest.permissions.includes(permission),
      )
    )
      context.addIssue({
        code: 'custom',
        path: ['permissions'],
        message: 'The declared permissions do not match this plugin role.',
      });
  })
  .meta({ id: 'PluginManifest' });
export const PluginPackageSchema = z
  .strictObject({
    schemaVersion: z.literal(1),
    manifest: PluginManifestSchema,
    source: z
      .string()
      .min(1)
      .max(262_144)
      .refine(
        (value) => Buffer.byteLength(value, 'utf8') <= 262_144,
        'Plugin source exceeds 256 KiB.',
      ),
  })
  .meta({ id: 'PluginPackage' });
export type PluginPackage = z.output<typeof PluginPackageSchema>;
export type PluginManifest = z.output<typeof PluginManifestSchema>;

/** Canonical permission order gives one stable consent identity; source is never evaluated here. */
export function inspectPackage(value: unknown): { package: PluginPackage; fingerprint: string } {
  const result = PluginPackageSchema.safeParse(value);
  if (!result.success)
    throw new PluginError(
      'INVALID_PLUGIN_PACKAGE',
      'The local plugin package or its declared permissions are invalid.',
    );
  const parsed = result.data;
  const canonical: PluginPackage = {
    schemaVersion: 1,
    manifest: { ...parsed.manifest, permissions: [...parsed.manifest.permissions].sort() },
    source: parsed.source,
  };
  return {
    package: canonical,
    fingerprint: createHash('sha256').update(JSON.stringify(canonical), 'utf8').digest('hex'),
  };
}
