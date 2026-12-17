import { Inject, Injectable } from '@nestjs/common';
import { createHash } from 'node:crypto';
import {
  ProjectsService,
  parseDesignDocument,
  validateDesignDocument,
  type DesignDocument,
} from '@varynth/backend-projects';
import type { LocalPlugin } from '@prisma/client';
import type { ILocalPlugin, IPluginInspection } from '../domain/ILocalPlugin.js';
import { inspectPackage } from '../domain/PluginPackage.js';
import { PluginError } from '../domain/PluginError.js';
import type { PreviewPluginResultRequest } from '../models/requests/PluginRequests.js';
import {
  PluginProposalResultSchema,
  PluginCheckResultSchema,
  PluginExportResultSchema,
  type IPluginResult,
} from '../domain/PluginResult.js';
import { PluginsRepository } from '../repositories/PluginsRepository.js';
import { PluginQueryFactory } from '../queries/PluginQueryFactory.js';
import { PluginEventsService } from '../events/PluginEventsService.js';

/** Code stays immutable data. All proposal validation is read-only and uses the project domain owner. */
@Injectable()
export class PluginsService {
  public constructor(
    @Inject(PluginsRepository) private readonly _repository: PluginsRepository,
    @Inject(ProjectsService) private readonly _projects: ProjectsService,
    @Inject(PluginEventsService) private readonly _events: PluginEventsService,
  ) {}

  public preview(value: unknown): IPluginInspection {
    return inspectPackage(value);
  }
  public async list(): Promise<ILocalPlugin[]> {
    return (await this._repository.execute(PluginQueryFactory.list())).map((row) =>
      this.domain(row),
    );
  }
  public async get(id: string): Promise<ILocalPlugin> {
    const row = await this._repository.execute(PluginQueryFactory.get(id));
    if (!row) throw new PluginError('PLUGIN_NOT_FOUND', 'The local plugin was not found.', 404);
    return this.domain(row);
  }
  public async source(id: string): Promise<ILocalPlugin> {
    const plugin = await this.get(id);
    this.assertEnabled(plugin);
    return plugin;
  }
  public async install(
    value: unknown,
    fingerprint: string,
    permissions: readonly string[],
  ): Promise<ILocalPlugin> {
    const inspected = this.preview(value);
    if (
      inspected.fingerprint !== fingerprint ||
      permissions.length !== 2 ||
      new Set(permissions).size !== 2 ||
      !inspected.package.manifest.permissions.every((permission) =>
        permissions.includes(permission),
      )
    )
      throw new PluginError(
        'PLUGIN_CONSENT_CHANGED',
        'Review and confirm this exact package fingerprint and permission set again.',
        409,
      );
    const result = await this._repository.executeTransactional(
      PluginQueryFactory.install(inspected),
    );
    const plugin = this.domain(result.plugin);
    if (result.changed)
      this._events.publish({
        type: 'plugins.invalidated',
        pluginId: plugin.id,
        reason: 'installed',
      });
    return plugin;
  }
  public async state(
    id: string,
    action: 'enable' | 'disable' | 'remove' | 'restore',
  ): Promise<ILocalPlugin> {
    await this.get(id);
    const result = await this._repository.executeTransactional(
      PluginQueryFactory.state(id, action),
    );
    const plugin = this.domain(result.plugin);
    if (result.changed)
      this._events.publish({ type: 'plugins.invalidated', pluginId: plugin.id, reason: 'state' });
    return plugin;
  }
  /** All four roles share read-only admission; only the project feature owns the later save. */
  public async previewResult(
    id: string,
    request: PreviewPluginResultRequest,
  ): Promise<IPluginResult> {
    const plugin = await this.source(id);
    if (plugin.fingerprint !== request.fingerprint)
      throw new PluginError(
        'PLUGIN_CONTENT_CHANGED',
        'The result does not match the reviewed package.',
        409,
      );
    const current = await this._projects.get(request.projectId);
    if (current.archivedAt || current.currentRevision !== request.expectedRevision)
      throw new PluginError(
        'PROJECT_CONTEXT_CHANGED',
        'Reload an active project before reviewing this result.',
        409,
      );
    if (Buffer.byteLength(JSON.stringify(request.result) ?? '', 'utf8') > 8 * 1024 * 1024)
      throw new PluginError('PLUGIN_OUTPUT_LIMIT', 'The plugin result exceeds 8 MiB.');
    const kind = plugin.manifest.kind;
    if (kind === 'check') {
      const result = PluginCheckResultSchema.safeParse(request.result);
      if (!result.success)
        throw new PluginError(
          'INVALID_PLUGIN_RESULT',
          'The checker result is not a bounded diagnostics list.',
        );
      return { kind, proposal: null, diagnostics: result.data.diagnostics, file: null };
    }
    if (kind === 'exporter') {
      const result = PluginExportResultSchema.safeParse(request.result);
      if (!result.success || Buffer.byteLength(result.data.file.content, 'utf8') > 8 * 1024 * 1024)
        throw new PluginError(
          'INVALID_PLUGIN_RESULT',
          'The exporter result is not a supported bounded text file.',
        );
      return { kind, proposal: null, diagnostics: [], file: result.data.file };
    }
    const result = PluginProposalResultSchema.safeParse(request.result);
    if (!result.success)
      throw new PluginError(
        'INVALID_PLUGIN_PROPOSAL',
        'This role must return a document proposal.',
      );
    let document: DesignDocument;
    try {
      document = parseDesignDocument(result.data.document);
    } catch {
      throw new PluginError(
        'INVALID_PLUGIN_PROPOSAL',
        'The plugin result is not a valid design document.',
      );
    }
    if (kind === 'importer') {
      const input = request.input;
      if (!input || Buffer.byteLength(input.text, 'utf8') > 2 * 1024 * 1024)
        throw new PluginError(
          'PLUGIN_INPUT_LIMIT',
          'Choose one UTF-8 JSON input of at most 2 MiB.',
        );
      try {
        JSON.parse(input.text.replace(/^\uFEFF/, ''));
      } catch {
        throw new PluginError('PLUGIN_INPUT_INVALID', 'The selected import input is not JSON.');
      }
      const sha256 = createHash('sha256').update(input.text, 'utf8').digest('hex');
      document.extensions = {
        ...current.document.extensions,
        ...document.extensions,
        [`varynth.pluginImport.${sha256}`]: {
          pluginId: plugin.manifest.id,
          version: plugin.manifest.version,
          fingerprint: plugin.fingerprint,
          name: input.name,
          mediaType: 'application/json',
          sha256,
          sourceText: input.text,
        },
      };
    }
    const message = result.data.message ?? `Local ${kind} proposal.`;
    if (Buffer.byteLength(JSON.stringify({ document, message }), 'utf8') > 8 * 1024 * 1024)
      throw new PluginError(
        'PLUGIN_OUTPUT_LIMIT',
        'The proposal and preserved import source exceed 8 MiB.',
      );
    for (const field of ['assetRefs', 'sourceRefs'] as const) {
      const references = new Set(current.document[field].map((entry) => JSON.stringify(entry)));
      if (document[field].some((entry) => !references.has(JSON.stringify(entry))))
        throw new PluginError(
          'PLUGIN_BLOB_REFERENCE',
          'A plugin cannot introduce unknown or foreign file references.',
        );
    }
    const diagnostics = await validateDesignDocument(document);
    if (diagnostics.some((entry) => entry.severity === 'error'))
      throw new PluginError(
        'INVALID_PLUGIN_PROPOSAL',
        'The plugin result contains invalid tokens, contexts or references.',
      );
    return {
      kind,
      proposal: { projectId: current.id, baseRevision: current.currentRevision, document, message },
      diagnostics: [],
      file: null,
    };
  }
  private assertEnabled(plugin: ILocalPlugin): void {
    if (!plugin.enabled || plugin.removedAt)
      throw new PluginError(
        'PLUGIN_DISABLED',
        'Enable a restored local package explicitly before running it.',
        409,
      );
  }
  private domain(row: LocalPlugin): ILocalPlugin {
    const inspected = inspectPackage({
      schemaVersion: 1,
      manifest: row.manifest,
      source: row.source,
    });
    if (inspected.fingerprint !== row.fingerprint)
      throw new PluginError(
        'PLUGIN_INTEGRITY',
        'The stored local package failed its immutable fingerprint check.',
        409,
      );
    return {
      schemaVersion: inspected.package.schemaVersion,
      id: row.id,
      manifest: inspected.package.manifest,
      source: row.source,
      fingerprint: row.fingerprint,
      enabled: row.enabled,
      removedAt: row.removedAt,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    };
  }
}
