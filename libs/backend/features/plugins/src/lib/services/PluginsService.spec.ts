import 'reflect-metadata';
import { Test, type TestingModule } from '@nestjs/testing';
import { ConfigModule } from '@pixel-brewery/archipel-platform-configuration';
import { LocalRuntimeConfigStrategy } from '@varynth/backend-core';
import { DatabaseModule, DatabaseService, EmbeddedDatabase } from '@varynth/backend-database';
import { ProjectsService } from '@varynth/backend-projects';
import { randomUUID } from 'node:crypto';
import { mkdir, rm } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PluginsModule } from '../PluginsModule.js';
import { PluginEventsService } from '../events/PluginEventsService.js';
import { PluginsService } from './PluginsService.js';

describe('PluginsService', () => {
  let directory: string;
  let engine: EmbeddedDatabase;
  let module: TestingModule;
  let plugins: PluginsService;
  let projects: ProjectsService;
  let database: DatabaseService;
  const events: unknown[] = [];

  async function open(): Promise<void> {
    engine = await EmbeddedDatabase.open({
      dataDirectory: join(directory, 'database'),
      migrationsDirectory: resolve('apps/database/prisma/migrations'),
    });
    module = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({ strategyFactory: () => new LocalRuntimeConfigStrategy() }),
        DatabaseModule.forRoot({ adapter: engine.adapter }),
        PluginsModule,
      ],
    }).compile();
    await module.init();
    plugins = module.get(PluginsService);
    projects = module.get(ProjectsService);
    database = module.get(DatabaseService);
    module.get(PluginEventsService).events$.subscribe((event) => events.push(event));
  }
  beforeAll(async () => {
    directory = resolve('.codex-work/plugin-tests', randomUUID());
    await mkdir(directory, { recursive: true, mode: 0o700 });
    await open();
  });
  afterAll(async () => {
    try {
      await module?.close();
      await engine?.close();
    } finally {
      await rm(directory, { recursive: true, force: true });
    }
  });

  function packet() {
    return {
      schemaVersion: 1,
      manifest: {
        id: `test.plugin.p${randomUUID()}`,
        version: '1.0.0',
        name: 'Controlled local package',
        description: '',
        apiVersion: 1,
        kind: 'transform',
        permissions: ['project:read', 'proposal:write'],
      },
      source:
        'globalThis.__varynth_installed_code = true; export default document => ({ document });',
    };
  }
  async function install() {
    const value = packet();
    const preview = plugins.preview(value);
    return plugins.install(value, preview.fingerprint, preview.package.manifest.permissions);
  }

  it('requires exact consent, persists immutable source across reopen and restores packages disabled', async () => {
    const value = packet();
    const inspected = plugins.preview(value);
    const before = await database.localPlugin.count();
    await expect(
      plugins.install(value, '0'.repeat(64), inspected.package.manifest.permissions),
    ).rejects.toMatchObject({ code: 'PLUGIN_CONSENT_CHANGED' });
    await expect(
      plugins.install(value, inspected.fingerprint, ['project:read', 'network']),
    ).rejects.toMatchObject({ code: 'PLUGIN_CONSENT_CHANGED' });
    expect(await database.localPlugin.count()).toBe(before);
    const installed = await plugins.install(
      value,
      inspected.fingerprint,
      inspected.package.manifest.permissions,
    );
    expect(installed.enabled).toBe(false);
    await expect(plugins.source(installed.id)).rejects.toMatchObject({ code: 'PLUGIN_DISABLED' });
    await plugins.state(installed.id, 'enable');
    await module.close();
    await engine.close();
    await open();
    const reopened = await plugins.source(installed.id);
    expect(reopened.source).toBe(value.source);
    expect(reopened.fingerprint).toBe(inspected.fingerprint);
    expect(Reflect.get(globalThis, '__varynth_installed_code')).toBeUndefined();
    await plugins.state(installed.id, 'remove');
    const restored = await plugins.state(installed.id, 'restore');
    expect(restored.removedAt).toBeNull();
    expect(restored.enabled).toBe(false);
    const changed = { ...value, source: `${value.source}\n// changed` };
    const next = plugins.preview(changed);
    await expect(
      plugins.install(changed, next.fingerprint, next.package.manifest.permissions),
    ).rejects.toMatchObject({ code: 'PLUGIN_VERSION_IMMUTABLE' });
    expect((await plugins.get(installed.id)).source).toBe(value.source);
  });

  it('rejects invalid, stale and foreign-reference results without a project commit and returns valid proposals transiently', async () => {
    const installed = await install();
    await plugins.state(installed.id, 'enable');
    const project = await projects.create('Plugin preview fixture', `plugin-${randomUUID()}`);
    const revisions = await database.revision.count();
    const eventCount = events.length;
    const request = {
      projectId: project.id,
      expectedRevision: 1,
      fingerprint: installed.fingerprint,
      result: { document: project.document, message: 'Controlled proposal' },
    };
    await expect(
      plugins.previewResult(installed.id, {
        ...request,
        result: { document: { arbitrary: true } },
      }),
    ).rejects.toMatchObject({ code: 'INVALID_PLUGIN_PROPOSAL' });
    await expect(
      plugins.previewResult(installed.id, { ...request, expectedRevision: 99 }),
    ).rejects.toMatchObject({ code: 'PROJECT_CONTEXT_CHANGED' });
    const foreign = structuredClone(project.document);
    foreign.assetRefs.push({
      id: randomUUID(),
      path: 'foreign.svg',
      sha256: '0'.repeat(64),
      mediaType: 'image/svg+xml',
    });
    await expect(
      plugins.previewResult(installed.id, { ...request, result: { document: foreign } }),
    ).rejects.toMatchObject({ code: 'PLUGIN_BLOB_REFERENCE' });
    const proposed = structuredClone(project.document);
    proposed.documents.push({ id: 'note', title: 'Plugin note', markdown: 'A transient result.' });
    const result = await plugins.previewResult(installed.id, {
      ...request,
      result: { document: proposed },
    });
    expect(result.proposal?.document.documents).toHaveLength(1);
    expect((await projects.get(project.id)).document.documents).toHaveLength(0);
    expect(await database.revision.count()).toBe(revisions);
    expect(events.length).toBe(eventCount);
  });

  it('validates importer, exporter and check roles without another project mutation path', async () => {
    const project = await projects.create('Role fixture', `roles-${randomUUID()}`);
    const revisions = await database.revision.count();
    async function role(kind: 'importer' | 'exporter' | 'check', permissions: string[]) {
      const original = packet();
      const value = { ...original, manifest: { ...original.manifest, kind, permissions } };
      const preview = plugins.preview(value);
      const installed = await plugins.install(value, preview.fingerprint, permissions);
      await plugins.state(installed.id, 'enable');
      return {
        id: installed.id,
        request: { projectId: project.id, expectedRevision: 1, fingerprint: installed.fingerprint },
      };
    }
    const importer = await role('importer', ['input:read', 'proposal:write']);
    const text = JSON.stringify(project.document, null, 2);
    const imported = await plugins.previewResult(importer.id, {
      ...importer.request,
      input: { name: 'snapshot.json', text },
      result: { document: project.document },
    });
    expect(imported.kind).toBe('importer');
    expect(JSON.stringify(imported.proposal?.document.extensions)).toContain('sourceText');
    expect(JSON.stringify(imported.proposal?.document.extensions)).toContain('snapshot.json');
    await expect(
      plugins.previewResult(importer.id, {
        ...importer.request,
        result: { document: project.document },
      }),
    ).rejects.toMatchObject({ code: 'PLUGIN_INPUT_LIMIT' });
    const exporter = await role('exporter', ['project:read', 'file:write']);
    const exported = await plugins.previewResult(exporter.id, {
      ...exporter.request,
      result: { file: { name: 'tokens.json', mediaType: 'application/json', content: text } },
    });
    expect(exported.file?.content).toBe(text);
    expect(exported.proposal).toBeNull();
    await expect(
      plugins.previewResult(exporter.id, {
        ...exporter.request,
        result: { file: { name: '../escape.json', mediaType: 'application/json', content: text } },
      }),
    ).rejects.toMatchObject({ code: 'INVALID_PLUGIN_RESULT' });
    const checker = await role('check', ['project:read', 'diagnostics:write']);
    const checked = await plugins.previewResult(checker.id, {
      ...checker.request,
      result: {
        diagnostics: [
          {
            severity: 'warning',
            code: 'EMPTY_DOCS',
            message: 'No documentation.',
            path: 'documents',
          },
        ],
      },
    });
    expect(checked.diagnostics).toHaveLength(1);
    expect(checked.proposal).toBeNull();
    await expect(
      plugins.previewResult(checker.id, {
        ...checker.request,
        result: { document: project.document },
      }),
    ).rejects.toMatchObject({ code: 'INVALID_PLUGIN_RESULT' });
    expect(await database.revision.count()).toBe(revisions);
    expect((await projects.get(project.id)).document).toEqual(project.document);
  });

  it('publishes only committed state changes and keeps removed packages within the hard 64-record capacity', async () => {
    const installed = await install();
    const before = events.length;
    await plugins.state(installed.id, 'enable');
    expect(events.length).toBe(before + 1);
    await plugins.state(installed.id, 'enable');
    expect(events.length).toBe(before + 1);
    await plugins.state(installed.id, 'remove');
    while ((await database.localPlugin.count()) < 64) await install();
    expect(await database.localPlugin.count()).toBe(64);
    await expect(install()).rejects.toMatchObject({ code: 'PLUGIN_CAPACITY' });
    expect(await database.localPlugin.count()).toBe(64);
    expect((await plugins.get(installed.id)).removedAt).not.toBeNull();
  });
});
