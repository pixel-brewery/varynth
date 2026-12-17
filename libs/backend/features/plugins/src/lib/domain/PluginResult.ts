import { z } from 'zod';
import type { IPluginProposal } from './ILocalPlugin.js';
import type { PluginKind } from './PluginPackage.js';

export const PluginProposalResultSchema = z.strictObject({
  document: z.unknown(),
  message: z.string().trim().min(1).max(200).optional(),
});
export const PluginDiagnosticSchema = z
  .strictObject({
    severity: z.enum(['info', 'warning', 'error']),
    code: z.string().min(1).max(80),
    message: z.string().min(1).max(2000),
    path: z.string().max(512).optional(),
  })
  .meta({ id: 'PluginDiagnostic' });
export const PluginCheckResultSchema = z.strictObject({
  diagnostics: z.array(PluginDiagnosticSchema).max(500),
});
export const PluginFileSchema = z
  .strictObject({
    name: z
      .string()
      .min(1)
      .max(160)
      // eslint-disable-next-line no-control-regex -- Control bytes are rejected from external input.
      .regex(/^[^/\\\x00-\x1f]+$/)
      .refine((name) => name !== '.' && name !== '..'),
    mediaType: z.enum(['application/json', 'text/plain', 'text/css', 'text/markdown']),
    content: z.string().max(8 * 1024 * 1024),
  })
  .meta({ id: 'PluginExportFile' });
export const PluginExportResultSchema = z.strictObject({ file: PluginFileSchema });
export type PluginDiagnostic = z.output<typeof PluginDiagnosticSchema>;
export type PluginExportFile = z.output<typeof PluginFileSchema>;
export interface IPluginResult {
  readonly kind: PluginKind;
  readonly proposal: IPluginProposal | null;
  readonly diagnostics: PluginDiagnostic[];
  readonly file: PluginExportFile | null;
}
