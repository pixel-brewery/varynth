import 'reflect-metadata';
import { Test, type TestingModule } from '@nestjs/testing';
import { ConfigService } from '@pixel-brewery/archipel-platform-configuration';
import { transactionalQuery } from '@pixel-brewery/archipel-platform-database';
import { DatabaseModule, DatabaseService, EmbeddedDatabase } from '@varynth/backend-database';
import { randomUUID } from 'node:crypto';
import { mkdir, readFile, rm } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ProjectsModule } from '../ProjectsModule.js';
import { ProjectEventsService } from '../events/ProjectEventsService.js';
import type { IProjectInvalidation } from '../events/IProjectInvalidation.js';
import { ProjectQueryFactory } from '../queries/ProjectQueryFactory.js';
import { ProjectsService } from './ProjectsService.js';

const migrationsDirectory = fileURLToPath(
  new URL('../../../../../../../apps/database/prisma/migrations/', import.meta.url),
);
const tokenFiles = (value = 8) => [
  {
    path: 'tokens.json',
    base64: Buffer.from(
      JSON.stringify({
        spacing: { $type: 'number', $value: value },
        alias: { $type: 'number', $value: '{spacing}' },
      }),
    ).toString('base64'),
  },
  {
    path: 'brand.png',
    mediaType: 'image/png',
    base64: Buffer.from([0, 255, 128, 32]).toString('base64'),
  },
];

describe('ProjectsService', () => {
  let directory: string;
  let engine: EmbeddedDatabase;
  let application: TestingModule;
  let service: ProjectsService;
  let database: DatabaseService;
  let events: IProjectInvalidation[];

  async function openApplication(): Promise<void> {
    engine = await EmbeddedDatabase.open({
      dataDirectory: join(directory, 'data'),
      migrationsDirectory,
    });
    application = await Test.createTestingModule({
      imports: [DatabaseModule.forRoot({ adapter: engine.adapter }), ProjectsModule],
    })
      .useMocker((token) => (token === ConfigService ? { tryGet: () => false } : undefined))
      .compile();
    await application.init();
    service = application.get(ProjectsService);
    database = application.get(DatabaseService);
    events = [];
    application
      .get(ProjectEventsService)
      .events$.subscribe((event: IProjectInvalidation) => events.push(event));
  }

  async function closeApplication(): Promise<void> {
    try {
      if (application) {
        vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
        try {
          await application.close();
        } finally {
          vi.clearAllTimers();
          vi.useRealTimers();
        }
      }
    } finally {
      await engine?.close();
    }
  }

  beforeEach(async () => {
    directory = resolve('.codex-work', 'project-tests', randomUUID());
    await mkdir(directory, { recursive: true });
    await openApplication();
  });

  afterEach(async () => {
    try {
      await closeApplication();
    } finally {
      await rm(directory, { recursive: true, force: true });
      vi.restoreAllMocks();
    }
  });

  it('creates real revision one, separates projects and preserves archive/no-op policy', async () => {
    const first = await service.create('First', 'first');
    const second = await service.create('Second', 'second');
    expect((await service.revision(first.id, 1)).document).toEqual(first.document);
    expect(await service.list({ filter: 'active', q: 'second', limit: 100 })).toMatchObject([
      { id: second.id },
    ]);

    const unchanged = await service.updateMetadata(first.id, 1, { name: 'First' });
    expect(unchanged.currentRevision).toBe(1);
    expect(events).toHaveLength(2);
    const archived = await service.updateMetadata(first.id, 1, { archived: true });
    expect(archived.currentRevision).toBe(2);
    expect(await service.list({ filter: 'archived', limit: 100 })).toMatchObject([
      { id: first.id },
    ]);
    await expect(service.updateMetadata(first.id, 2, { name: 'Rejected' })).rejects.toMatchObject({
      code: 'PROJECT_ARCHIVED',
      status: 409,
    });
    const restored = await service.updateMetadata(first.id, 2, { archived: false });

    expect(restored.archivedAt).toBeNull();
    expect(restored.currentRevision).toBe(3);
    expect((await service.get(second.id)).currentRevision).toBe(1);
    expect(events).toHaveLength(4);
  });

  it('allows one concurrent CAS winner and rolls back losing blobs, history and events', async () => {
    const project = await service.create('Concurrent', 'concurrent');
    const outcomes = await Promise.allSettled([
      service.importProject(project.id, 1, 'dtcg', tokenFiles(8)),
      service.importProject(project.id, 1, 'dtcg', tokenFiles(16)),
    ]);

    expect(outcomes.filter((outcome) => outcome.status === 'fulfilled')).toHaveLength(1);
    const failure = outcomes.find((outcome) => outcome.status === 'rejected');
    expect(failure).toMatchObject({
      status: 'rejected',
      reason: { code: 'REVISION_CONFLICT', status: 409 },
    });
    expect((await service.get(project.id)).currentRevision).toBe(2);
    expect(await database.revision.count({ where: { projectId: project.id } })).toBe(2);
    expect(await database.originalImport.count({ where: { projectId: project.id } })).toBe(1);
    expect(await database.asset.count({ where: { projectId: project.id } })).toBe(1);
    expect(events).toHaveLength(2);
  });

  it('rejects permanent deletion of active, stale, restored and missing projects without removing data or emitting events', async () => {
    const project = await service.create('Archive gate', 'archive-gate');
    const createdEvents = events.length;
    await expect(service.deleteProject(project.id, 1)).rejects.toMatchObject({
      code: 'PROJECT_NOT_ARCHIVED',
      status: 409,
    });
    expect(events).toHaveLength(createdEvents);
    const imported = await service.importProject(project.id, 1, 'dtcg', tokenFiles());
    const archived = await service.updateMetadata(project.id, imported.currentRevision, {
      archived: true,
    });
    const archivedEvents = events.length;
    await expect(service.deleteProject(project.id, imported.currentRevision)).rejects.toMatchObject(
      { code: 'REVISION_CONFLICT', status: 409 },
    );
    expect(events).toHaveLength(archivedEvents);
    const restored = await service.updateMetadata(project.id, archived.currentRevision, {
      archived: false,
    });
    const restoredEvents = events.length;

    await expect(service.deleteProject(project.id, archived.currentRevision)).rejects.toMatchObject(
      { code: 'REVISION_CONFLICT', status: 409 },
    );
    await expect(service.deleteProject(project.id, restored.currentRevision)).rejects.toMatchObject(
      { code: 'PROJECT_NOT_ARCHIVED', status: 409 },
    );
    await expect(service.deleteProject(randomUUID(), 1)).rejects.toMatchObject({
      code: 'PROJECT_NOT_FOUND',
      status: 404,
    });

    expect(events).toHaveLength(restoredEvents);
    expect(await service.get(project.id)).toMatchObject({
      currentRevision: restored.currentRevision,
      archivedAt: null,
    });
    expect(await database.revision.count({ where: { projectId: project.id } })).toBe(
      restored.currentRevision,
    );
    expect(await database.originalImport.count({ where: { projectId: project.id } })).toBe(1);
    expect(await database.asset.count({ where: { projectId: project.id } })).toBe(1);
  });

  it('permanently removes all owned history and files while independent copies and other projects survive reopening', async () => {
    const source = await service.create('Delete source', 'delete-source');
    const firstImport = await service.importProject(source.id, 1, 'dtcg', tokenFiles(8));
    const current = await service.importProject(
      source.id,
      firstImport.currentRevision,
      'dtcg',
      tokenFiles(16),
    );
    const copy = await service.duplicate(source.id, current.currentRevision);
    const other = await service.create('Preserved project', 'preserved-project');
    const otherImport = await service.importProject(other.id, 1, 'dtcg', tokenFiles(24));
    const archived = await service.updateMetadata(source.id, current.currentRevision, {
      archived: true,
    });
    expect(await database.originalImport.count({ where: { projectId: source.id } })).toBe(2);
    expect(await database.asset.count({ where: { projectId: source.id } })).toBe(2);
    const beforeEvents = events.length;

    const deleted = await service.deleteProject(source.id, archived.currentRevision);

    expect(deleted).toMatchObject({ id: source.id, currentRevision: archived.currentRevision });
    expect(events.slice(beforeEvents)).toEqual([
      {
        type: 'projects.invalidated',
        projectId: source.id,
        revision: archived.currentRevision,
        reason: 'deleted',
      },
    ]);
    expect(await database.project.findUnique({ where: { id: source.id } })).toBeNull();
    expect(await database.revision.count({ where: { projectId: source.id } })).toBe(0);
    expect(await database.originalImport.count({ where: { projectId: source.id } })).toBe(0);
    expect(await database.asset.count({ where: { projectId: source.id } })).toBe(0);
    await expect(service.get(source.id)).rejects.toMatchObject({ code: 'PROJECT_NOT_FOUND' });
    await expect(service.deleteProject(source.id, archived.currentRevision)).rejects.toMatchObject({
      code: 'PROJECT_NOT_FOUND',
    });
    expect(events).toHaveLength(beforeEvents + 1);

    await closeApplication();
    await openApplication();

    expect(await database.project.findUnique({ where: { id: source.id } })).toBeNull();
    expect(await database.revision.count({ where: { projectId: source.id } })).toBe(0);
    expect(await database.originalImport.count({ where: { projectId: source.id } })).toBe(0);
    expect(await database.asset.count({ where: { projectId: source.id } })).toBe(0);
    expect((await service.get(copy.id)).document).toEqual(copy.document);
    expect((await service.get(other.id)).document).toEqual(otherImport.document);
    expect((await service.exportProject(copy.id)).bytes.byteLength).toBeGreaterThan(0);
    expect((await service.exportProject(other.id)).bytes.byteLength).toBeGreaterThan(0);
    expect(await database.project.count()).toBe(2);
    expect(await database.originalImport.count()).toBe(2);
    expect(await database.asset.count()).toBe(2);
    expect(events).toEqual([]);
  });

  it('serializes competing restore and permanent deletion so only one state transition commits', async () => {
    const project = await service.create('Restore race', 'restore-race');
    const imported = await service.importProject(project.id, 1, 'dtcg', tokenFiles());
    const archived = await service.updateMetadata(project.id, imported.currentRevision, {
      archived: true,
    });
    const beforeEvents = events.length;

    const outcomes = await Promise.allSettled([
      service.updateMetadata(project.id, archived.currentRevision, { archived: false }),
      service.deleteProject(project.id, archived.currentRevision),
    ]);

    expect(outcomes.filter((result) => result.status === 'fulfilled')).toHaveLength(1);
    expect(outcomes.filter((result) => result.status === 'rejected')).toHaveLength(1);
    const committedEvents = events.slice(beforeEvents);
    expect(committedEvents).toHaveLength(1);
    const remaining = await database.project.findUnique({ where: { id: project.id } });
    if (remaining) {
      expect(remaining).toMatchObject({
        archivedAt: null,
        currentRevision: archived.currentRevision + 1,
      });
      expect(committedEvents[0]?.reason).toBe('metadata');
      expect(await database.revision.count({ where: { projectId: project.id } })).toBe(
        remaining.currentRevision,
      );
      expect(await database.originalImport.count({ where: { projectId: project.id } })).toBe(1);
      expect(await database.asset.count({ where: { projectId: project.id } })).toBe(1);
    } else {
      expect(committedEvents[0]?.reason).toBe('deleted');
      expect(await database.revision.count({ where: { projectId: project.id } })).toBe(0);
      expect(await database.originalImport.count({ where: { projectId: project.id } })).toBe(0);
      expect(await database.asset.count({ where: { projectId: project.id } })).toBe(0);
    }
  });

  it('rolls back completed cleanup and emits no deletion event if the enclosing transaction fails', async () => {
    const project = await service.create('Atomic deletion', 'atomic-deletion');
    const imported = await service.importProject(project.id, 1, 'dtcg', tokenFiles());
    const archived = await service.updateMetadata(project.id, imported.currentRevision, {
      archived: true,
    });
    const beforeEvents = events.length;
    const deletion = ProjectQueryFactory.delete(project.id, archived.currentRevision);
    vi.spyOn(ProjectQueryFactory, 'delete').mockReturnValueOnce(
      transactionalQuery('projects.delete.controlled-failure', async (transaction) => {
        await deletion.run(transaction);
        throw new Error('Controlled failure before transaction commit.');
      }),
    );

    await expect(service.deleteProject(project.id, archived.currentRevision)).rejects.toThrow(
      'Controlled failure before transaction commit.',
    );

    expect((await service.get(project.id)).currentRevision).toBe(archived.currentRevision);
    expect(await database.revision.count({ where: { projectId: project.id } })).toBe(
      archived.currentRevision,
    );
    expect(await database.originalImport.count({ where: { projectId: project.id } })).toBe(1);
    expect(await database.asset.count({ where: { projectId: project.id } })).toBe(1);
    expect((await service.exportProject(project.id)).bytes.byteLength).toBeGreaterThan(0);
    expect(events).toHaveLength(beforeEvents);
  });

  it('rejects cross-project and forged content references without advancing either head', async () => {
    const first = await service.create('Owner', 'owner');
    const second = await service.create('Other', 'other');
    const imported = await service.importProject(first.id, 1, 'dtcg', tokenFiles());
    const forged = structuredClone(imported.document);
    forged.assetRefs[0]!.sha256 = '0'.repeat(64);

    await expect(
      service.commitRevision(second.id, 1, imported.document, 'Cross-project attempt'),
    ).rejects.toMatchObject({ code: 'INVALID_BLOB_REFERENCE' });
    await expect(service.commitRevision(first.id, 2, forged, 'Forged hash')).rejects.toMatchObject({
      code: 'INVALID_BLOB_REFERENCE',
    });

    expect((await service.get(first.id)).currentRevision).toBe(2);
    expect((await service.get(second.id)).currentRevision).toBe(1);
    expect(await database.revision.count()).toBe(3);
    expect(events).toHaveLength(3);
  });

  it('copies independent bytes and restores an exact historical ZIP after subsequent edits', async () => {
    const source = await service.create('Portable', 'portable');
    const imported = await service.importProject(source.id, 1, 'dtcg', tokenFiles(8));
    const copy = await service.duplicate(source.id, 2);
    const historical = await service.exportProject(source.id, 2);
    const originalRef = imported.document.assetRefs[0]!;
    const copiedRef = copy.document.assetRefs[0]!;
    expect(copiedRef.id).not.toBe(originalRef.id);
    expect(copiedRef.sha256).toBe(originalRef.sha256);
    expect(
      (await database.asset.findUniqueOrThrow({ where: { id: copiedRef.id } })).projectId,
    ).toBe(copy.id);
    const setId = imported.document.tokenSets[0]!.id;
    await service.updateToken(source.id, 2, { setId, path: 'spacing', value: 16 });
    const reopened = await service.exportProject(source.id, 2);
    const restored = await service.create('Restored', 'restored');
    const importedCopy = await service.importProject(restored.id, 1, 'varynth', [
      { path: historical.filename, base64: Buffer.from(reopened.bytes).toString('base64') },
    ]);

    expect(importedCopy.document.tokenSets).toEqual(imported.document.tokenSets);
    expect(importedCopy.document.resolver).toEqual(imported.document.resolver);
    expect(importedCopy.document.assetRefs[0]!.id).not.toBe(originalRef.id);
    expect(
      (await service.resolve(source.id, 'default', 2)).tokens.find(
        (token) => token.path === 'alias',
      )?.value,
    ).toBe(8);
    expect(
      (await service.resolve(source.id, 'default')).tokens.find((token) => token.path === 'alias')
        ?.value,
    ).toBe(16);
    expect((await service.get(copy.id)).currentRevision).toBe(1);
  });

  it('edits an imported Orbit token using its resolved authoring set while preserving other contexts and CAS', async () => {
    const project = await service.create('Orbit pipeline', 'orbit-pipeline');
    const bytes = await readFile(
      new URL(
        '../../../../../../../apps/web/portal/public/examples/orbit.varynth.zip',
        import.meta.url,
      ),
    );
    const imported = await service.importProject(project.id, 1, 'varynth', [
      { path: 'orbit.varynth.zip', mediaType: 'application/zip', base64: bytes.toString('base64') },
    ]);
    const light = await service.resolve(project.id, 'light');
    const dark = await service.resolve(project.id, 'dark');
    const token = light.tokens.find((entry) => entry.path === 'color.brand.primary')!;
    expect(light.diagnostics.filter((entry) => entry.severity === 'error')).toEqual([]);
    expect(token).toMatchObject({
      setId: 'base',
      sourcePath: 'tokens/base.tokens.json',
      rawValue: '{color.blue.600}',
    });
    expect(token.references).toEqual(['color.blue.600']);
    expect(dark.tokens.find((entry) => entry.path === token.path)).toMatchObject({
      setId: 'dark',
      rawValue: '{color.blue.500}',
    });

    const updated = await service.updateToken(project.id, imported.currentRevision, {
      setId: token.setId,
      path: token.path,
      value: '{color.blue.700}',
    });
    expect(updated.currentRevision).toBe(3);
    const updatedLight = await service.resolve(project.id, 'light');
    const updatedDark = await service.resolve(project.id, 'dark');
    expect(updatedLight.tokens.find((entry) => entry.path === token.path)).toMatchObject({
      setId: 'base',
      rawValue: '{color.blue.700}',
      value: updatedLight.tokens.find((entry) => entry.path === 'color.blue.700')!.value,
    });
    expect(updatedDark.tokens.find((entry) => entry.path === token.path)).toEqual(
      dark.tokens.find((entry) => entry.path === token.path),
    );
    const before = events.length;
    await expect(
      service.updateToken(project.id, imported.currentRevision, {
        setId: token.setId,
        path: token.path,
        value: '{color.blue.600}',
      }),
    ).rejects.toMatchObject({ code: 'REVISION_CONFLICT', status: 409 });
    expect(events).toHaveLength(before);
    expect((await service.get(project.id)).currentRevision).toBe(3);
  });

  it('reads only exact-revision owned artifacts and does not repair a corrupt preserved file', async () => {
    const first = await service.create('Artifact owner', 'artifact-owner');
    const other = await service.create('Other project', 'other-project');
    const files = tokenFiles();
    files[1] = {
      path: 'brand.png',
      mediaType: 'image/png',
      base64:
        'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
    };
    const imported = await service.importProject(first.id, 1, 'dtcg', files);
    const asset = imported.document.assetRefs[0]!;
    const original = imported.document.sourceRefs[0]!;
    const beforeEvents = events.length;

    expect((await service.artifact(first.id, 2, 'asset', asset.id, 'preview')).image).toEqual({
      mediaType: 'image/png',
      width: 1,
      height: 1,
    });
    expect(
      Buffer.from(
        (await service.artifact(first.id, 2, 'original', original.id, 'download')).bytes,
      ).toString('base64'),
    ).toBe(files[0]!.base64);
    await expect(
      service.artifact(other.id, 1, 'asset', asset.id, 'download'),
    ).rejects.toMatchObject({ code: 'ARTIFACT_NOT_REFERENCED' });
    await expect(
      service.artifact(first.id, 1, 'asset', asset.id, 'download'),
    ).rejects.toMatchObject({ code: 'ARTIFACT_NOT_REFERENCED' });
    await database.asset.update({
      where: { id: asset.id },
      data: { bytes: Uint8Array.from([1, 2, 3]) },
    });
    await expect(
      service.artifact(first.id, 2, 'asset', asset.id, 'download'),
    ).rejects.toMatchObject({ code: 'ARTIFACT_INTEGRITY' });
    expect(
      Array.from((await database.asset.findUniqueOrThrow({ where: { id: asset.id } })).bytes),
    ).toEqual([1, 2, 3]);
    expect((await service.get(first.id)).currentRevision).toBe(2);
    expect(events).toHaveLength(beforeEvents);
  });

  it('keeps an SVG original downloadable but never accepts it as a PNG preview', async () => {
    const project = await service.create('Raster boundary', 'raster-boundary');
    const content =
      '<svg xmlns="http://www.w3.org/2000/svg"><script>throw new Error()</script></svg>';
    const imported = await service.importProject(project.id, 1, 'dtcg', [
      tokenFiles()[0]!,
      {
        path: 'unsafe.svg',
        mediaType: 'image/png',
        base64: Buffer.from(content).toString('base64'),
      },
    ]);
    const asset = imported.document.assetRefs[0]!;

    await expect(
      service.artifact(project.id, 2, 'asset', asset.id, 'preview'),
    ).rejects.toMatchObject({ code: 'UNSUPPORTED_PREVIEW' });
    expect(
      Buffer.from(
        (await service.artifact(project.id, 2, 'asset', asset.id, 'download')).bytes,
      ).toString(),
    ).toBe(content);
  });
});
