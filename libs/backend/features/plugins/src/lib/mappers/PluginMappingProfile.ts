import {
  MappingProfileBase,
  createMappingKey,
  type IMappingBuilder,
} from '@pixel-brewery/archipel-platform-mapping';
import type { ILocalPlugin, IPluginInspection } from '../domain/ILocalPlugin.js';
import type { z } from 'zod';
import type {
  PluginSummaryResponse,
  PluginListResponseSchema,
  PluginPreviewResponseSchema,
  PluginSourceResponseSchema,
  PluginResultResponseSchema,
} from '../models/responses/PluginResponses.js';
import type { IPluginResult } from '../domain/PluginResult.js';

export const PLUGIN_MAPPING = createMappingKey<ILocalPlugin, PluginSummaryResponse>(
  'plugins.plugin',
);
export const PLUGINS_MAPPING = createMappingKey<
  ILocalPlugin[],
  z.output<typeof PluginListResponseSchema>
>('plugins.list');
export const PLUGIN_PREVIEW_MAPPING = createMappingKey<
  IPluginInspection,
  z.output<typeof PluginPreviewResponseSchema>
>('plugins.preview');
export const PLUGIN_SOURCE_MAPPING = createMappingKey<
  ILocalPlugin,
  z.output<typeof PluginSourceResponseSchema>
>('plugins.source');
export const PLUGIN_RESULT_MAPPING = createMappingKey<
  IPluginResult,
  z.output<typeof PluginResultResponseSchema>
>('plugins.result');

export class PluginMappingProfile extends MappingProfileBase {
  public configure(builder: IMappingBuilder): void {
    builder.createKeyedMap(PLUGIN_MAPPING, (plugin) => this.summary(plugin));
    builder.createKeyedMap(PLUGINS_MAPPING, (plugins) => ({
      items: plugins.map((plugin) => this.summary(plugin)),
    }));
    builder.createKeyedMap(PLUGIN_PREVIEW_MAPPING, (inspection) => ({
      manifest: inspection.package.manifest,
      fingerprint: inspection.fingerprint,
      sourceBytes: Buffer.byteLength(inspection.package.source, 'utf8'),
    }));
    builder.createKeyedMap(PLUGIN_SOURCE_MAPPING, (plugin) => ({
      package: {
        schemaVersion: plugin.schemaVersion,
        manifest: plugin.manifest,
        source: plugin.source,
      },
      fingerprint: plugin.fingerprint,
    }));
    builder.createKeyedMap(PLUGIN_RESULT_MAPPING, (result) => ({ ...result }));
  }
  private summary(plugin: ILocalPlugin): PluginSummaryResponse {
    return {
      id: plugin.id,
      manifest: plugin.manifest,
      fingerprint: plugin.fingerprint,
      enabled: plugin.enabled,
      removedAt: plugin.removedAt?.toISOString() ?? null,
      createdAt: plugin.createdAt.toISOString(),
      updatedAt: plugin.updatedAt.toISOString(),
    };
  }
}
