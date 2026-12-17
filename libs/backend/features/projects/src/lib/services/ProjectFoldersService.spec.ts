import 'reflect-metadata';
import { Test, type TestingModule } from '@nestjs/testing';
import { ConfigService } from '@pixel-brewery/archipel-platform-configuration';
import { transactionalQuery } from '@pixel-brewery/archipel-platform-database';
import { DatabaseModule, DatabaseService, EmbeddedDatabase } from '@varynth/backend-database';
import { randomUUID } from 'node:crypto';
import { access, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { zipSync } from 'fflate';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { previewImport } from '../../importers/DesignImporter.js';
import { ProjectsModule } from '../ProjectsModule.js';
import { ProjectFolderQueryFactory } from '../queries/ProjectFolderQueryFactory.js';
import { ProjectFoldersService } from './ProjectFoldersService.js';
import { ProjectsService } from './ProjectsService.js';

const migrationsDirectory = fileURLToPath(
  new URL('../../../../../../../apps/database/prisma/migrations/', import.meta.url),
);
const tokenFiles = [
  {
    path: 'tokens.json',
    base64: Buffer.from(JSON.stringify({ spacing: { $type: 'number', $value: 8 } })).toString(
      'base64',
    ),
  },
  {
    path: 'asset.png',
    mediaType: 'image/png',
    base64: Buffer.from([0, 255, 32]).toString('base64'),
  },
];

async function tree(directory: string, prefix = ''): Promise<Record<string, Uint8Array>> {
  const files: Record<string, Uint8Array> = {};
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const path = prefix + entry.name;
    if (entry.isDirectory())
      Object.assign(files, await tree(join(directory, entry.name), path + '/'));
    else files[path] = await readFile(join(directory, entry.name));
  }
  return files;
}

describe('ProjectFoldersService', () => {
  let directory: string;
  let parent: string;
  let engine: EmbeddedDatabase;
  let application: TestingModule;
  let projects: ProjectsService;
  let folders: ProjectFoldersService;
  let database: DatabaseService;

  async function openApplication(): Promise<void> {
    engine = await EmbeddedDatabase.open({
      dataDirectory: join(directory, 'database'),
      migrationsDirectory,
    });
    application = await Test.createTestingModule({
      imports: [DatabaseModule.forRoot({ adapter: engine.adapter }), ProjectsModule],
    })
      .useMocker((token) => (token === ConfigService ? { tryGet: () => false } : undefined))
      .compile();
    await application.init();
    projects = application.get(ProjectsService);
    folders = application.get(ProjectFoldersService);
    database = application.get(DatabaseService);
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

  async function project() {
    const created = await projects.create('Folder fixture', 'folder-fixture');
    return projects.importProject(created.id, 1, 'dtcg', tokenFiles);
  }

  beforeEach(async () => {
    directory = resolve('.codex-work', 'project-folder-tests', randomUUID());
    parent = join(directory, 'repository');
    await mkdir(parent, { recursive: true });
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

  it('keeps status read-only, rejects stale binding and exports actual files with a native ZIP round-trip', async () => {
    const saved = await project();
    const root = join(parent, 'design-system');
    await writeFile(join(parent, 'sentinel.txt'), 'Unrelated repository file.');
    expect(await folders.status(saved.id)).toMatchObject({
      state: 'unbound',
      path: null,
      syncedRevision: null,
      currentRevision: 2,
    });
    await expect(access(root)).rejects.toThrow();
    await expect(folders.bind(saved.id, parent, 1)).rejects.toMatchObject({
      code: 'REVISION_CONFLICT',
    });
    await expect(access(root)).rejects.toThrow();

    expect(await folders.bind(saved.id, parent, 2)).toMatchObject({
      state: 'synced',
      path: root,
      syncedRevision: 2,
      currentRevision: 2,
      error: null,
    });

    expect(JSON.parse(await readFile(join(root, 'tokens.json'), 'utf8'))).toEqual(
      saved.document.tokenSets[0]!.document,
    );
    const manifest = JSON.parse(await readFile(join(root, 'varynth.project.json'), 'utf8'));
    expect(manifest.document).toEqual(saved.document);
    expect(JSON.stringify(manifest)).not.toContain(parent);
    expect(await readFile(join(parent, 'sentinel.txt'), 'utf8')).toBe('Unrelated repository file.');
    const restored = await previewImport({
      format: 'varynth',
      files: [{ path: 'folder.zip', bytes: zipSync(await tree(root)) }],
    });
    expect(restored.document.tokenSets).toEqual(saved.document.tokenSets);
    expect(restored.document.resolver).toEqual(saved.document.resolver);
    expect(restored.assets[0]!.bytes).toEqual(Uint8Array.from([0, 255, 32]));
    expect((await projects.get(saved.id)).currentRevision).toBe(2);
  });

  it('automatically materializes committed revisions and preserves a conflict without rolling back the database', async () => {
    const saved = await project();
    const bound = await folders.bind(saved.id, parent, 2);
    const original = await readFile(join(bound.path!, 'tokens.json'));
    const originalManifest = await readFile(join(bound.path!, 'varynth.project.json'));
    await writeFile(join(bound.path!, 'tokens.json'), 'External repository edit');

    await projects.updateToken(saved.id, 2, {
      setId: saved.document.tokenSets[0]!.id,
      path: 'spacing',
      value: 16,
    });

    await expect.poll(async () => (await folders.status(saved.id)).state).toBe('conflict');
    expect(await folders.status(saved.id)).toMatchObject({
      currentRevision: 3,
      syncedRevision: 2,
      error: { code: 'FOLDER_CONFLICT' },
    });
    expect(await readFile(join(bound.path!, 'tokens.json'), 'utf8')).toBe(
      'External repository edit',
    );
    expect(await readFile(join(bound.path!, 'varynth.project.json'))).toEqual(originalManifest);
    await expect(folders.sync(saved.id, 2)).rejects.toMatchObject({ code: 'REVISION_CONFLICT' });
    await expect(folders.sync(saved.id, 3)).rejects.toMatchObject({ code: 'FOLDER_CONFLICT' });
    await writeFile(join(bound.path!, 'tokens.json'), original);

    expect(await folders.sync(saved.id, 3)).toMatchObject({
      state: 'synced',
      currentRevision: 3,
      syncedRevision: 3,
      error: null,
    });
    expect(
      JSON.parse(await readFile(join(bound.path!, 'tokens.json'), 'utf8')).spacing.$value,
    ).toBe(16);
    const next = await projects.updateToken(saved.id, 3, {
      setId: saved.document.tokenSets[0]!.id,
      path: 'spacing',
      value: 24,
    });
    await expect
      .poll(async () => (await folders.status(saved.id)).syncedRevision)
      .toBe(next.currentRevision);
    expect(
      JSON.parse(await readFile(join(bound.path!, 'tokens.json'), 'utf8')).spacing.$value,
    ).toBe(24);
  });

  it('recovers a committed but not yet projected head after backend restart', async () => {
    const saved = await project();
    await folders.bind(saved.id, parent, 2);
    await folders.onModuleDestroy();
    await projects.updateToken(saved.id, 2, {
      setId: saved.document.tokenSets[0]!.id,
      path: 'spacing',
      value: 32,
    });
    expect(await folders.status(saved.id)).toMatchObject({
      state: 'pending',
      currentRevision: 3,
      syncedRevision: 2,
    });
    await closeApplication();

    await openApplication();

    await expect.poll(async () => (await folders.status(saved.id)).syncedRevision).toBe(3);
    expect(
      JSON.parse(await readFile(join(parent, 'design-system/tokens.json'), 'utf8')).spacing.$value,
    ).toBe(32);
    expect((await projects.get(saved.id)).currentRevision).toBe(3);
  });

  it('recovers a journaled file commit when metadata completion failed before restart', async () => {
    const saved = await project();
    await folders.bind(saved.id, parent, 2);
    await folders.sync(saved.id, 2);
    vi.spyOn(ProjectFolderQueryFactory, 'complete').mockReturnValueOnce(
      transactionalQuery('fixture.folder.completion-failure', async () => {
        throw new Error('Controlled metadata completion failure.');
      }),
    );

    await expect(folders.sync(saved.id, 2)).rejects.toMatchObject({ code: 'FOLDER_UNAVAILABLE' });

    expect(await folders.status(saved.id)).toMatchObject({
      state: 'error',
      syncedRevision: 2,
      currentRevision: 2,
    });
    expect(
      (await database.projectFolder.findUniqueOrThrow({ where: { projectId: saved.id } }))
        .managedFiles,
    ).toHaveProperty('pending.revision', 2);
    await closeApplication();
    vi.restoreAllMocks();
    await openApplication();

    await expect.poll(async () => (await folders.status(saved.id)).state).toBe('synced');
    expect(
      (await database.projectFolder.findUniqueOrThrow({ where: { projectId: saved.id } }))
        .managedFiles,
    ).not.toHaveProperty('pending');
    expect((await projects.get(saved.id)).currentRevision).toBe(2);
  });

  it('keeps copies unbound and preserves folder files on detach and permanent project deletion', async () => {
    const saved = await project();
    await folders.bind(saved.id, parent, 2);
    const copy = await projects.duplicate(saved.id, 2);
    expect(await folders.status(copy.id)).toMatchObject({ state: 'unbound', path: null });
    const manifestPath = join(parent, 'design-system/varynth.project.json');
    const before = await readFile(manifestPath);

    expect(await folders.detach(saved.id)).toMatchObject({ state: 'unbound', path: null });
    expect(await readFile(manifestPath)).toEqual(before);
    await expect(folders.sync(saved.id, 2)).rejects.toMatchObject({ code: 'FOLDER_UNBOUND' });
    await folders.bind(saved.id, parent, 2);
    const archived = await projects.updateMetadata(saved.id, 2, { archived: true });
    expect(await folders.sync(saved.id, archived.currentRevision)).toMatchObject({
      state: 'synced',
      syncedRevision: archived.currentRevision,
    });
    await projects.deleteProject(saved.id, archived.currentRevision);

    expect(await database.projectFolder.count({ where: { projectId: saved.id } })).toBe(0);
    expect(await readFile(manifestPath)).toEqual(before);
    expect((await projects.get(copy.id)).currentRevision).toBe(1);
  });

  it('does not adopt another project folder and denies new filesystem work after disposal', async () => {
    const saved = await project();
    const other = await projects.create('Other folder owner', 'other-folder-owner');
    await folders.bind(saved.id, parent, 2);
    await expect(folders.bind(other.id, parent, 1)).rejects.toMatchObject({
      code: 'FOLDER_CONFLICT',
    });
    expect(await folders.status(other.id)).toMatchObject({ state: 'unbound' });
    await folders.onModuleDestroy();

    await expect(folders.sync(saved.id, 2)).rejects.toMatchObject({ code: 'FOLDER_BUSY' });
    expect(await folders.status(saved.id)).toMatchObject({ state: 'synced', syncedRevision: 2 });
  });
});
