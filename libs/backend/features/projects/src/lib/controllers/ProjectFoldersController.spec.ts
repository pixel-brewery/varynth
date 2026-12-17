import 'reflect-metadata';
import type { INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { Test } from '@nestjs/testing';
import { PlatformApplicationBuilder, useApi } from '@pixel-brewery/archipel-platform-bootstrap';
import { ConfigService } from '@pixel-brewery/archipel-platform-configuration';
import { DatabaseModule, EmbeddedDatabase } from '@varynth/backend-database';
import { randomUUID } from 'node:crypto';
import { access, mkdir, readFile, rm } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ProjectsModule } from '../ProjectsModule.js';
import { ProjectFolderResponseSchema } from '../models/responses/ProjectFolderResponse.js';
import { ProjectFoldersService } from '../services/ProjectFoldersService.js';
import { ProjectsService } from '../services/ProjectsService.js';

const migrationsDirectory = fileURLToPath(
  new URL('../../../../../../../apps/database/prisma/migrations/', import.meta.url),
);

describe('ProjectFoldersController', () => {
  let directory: string;
  let parent: string;
  let engine: EmbeddedDatabase;
  let application: INestApplication;
  let baseUrl: string;

  beforeEach(async () => {
    directory = resolve('.codex-work', 'project-folder-api-tests', randomUUID());
    parent = join(directory, 'repository');
    await mkdir(parent, { recursive: true });
    engine = await EmbeddedDatabase.open({
      dataDirectory: join(directory, 'database'),
      migrationsDirectory,
    });
    const module = await Test.createTestingModule({
      imports: [DatabaseModule.forRoot({ adapter: engine.adapter }), ProjectsModule],
    })
      .useMocker((token) => (token === ConfigService ? { tryGet: () => false } : undefined))
      .compile();
    application = module.createNestApplication({ logger: false });
    await new PlatformApplicationBuilder(application)
      .use(useApi({ prefix: 'api', validation: true, standardSchema: true }))
      .run();
    await application.listen(0, '127.0.0.1');
    baseUrl = await application.getUrl();
  });
  afterEach(async () => {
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
      await rm(directory, { recursive: true, force: true });
    }
  });

  it('validates sync inputs and exposes no ordinary-session path binding operation', async () => {
    const project = await application.get(ProjectsService).create('HTTP folder', 'http-folder');
    const response = await fetch(`${baseUrl}/api/projects/${project.id}/folder`);
    expect(response.status).toBe(200);
    expect(
      ProjectFolderResponseSchema.parse(((await response.json()) as { data: unknown }).data),
    ).toMatchObject({ state: 'unbound', path: null, currentRevision: 1 });
    for (const body of [
      {},
      { expectedRevision: 0 },
      { expectedRevision: 1, parentDirectory: parent },
    ]) {
      const rejected = await fetch(`${baseUrl}/api/projects/${project.id}/folder/sync`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      expect(rejected.status).toBe(422);
      await rejected.body?.cancel();
    }
    const arbitraryPath = await fetch(`${baseUrl}/api/projects/${project.id}/folder`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ parentDirectory: parent, expectedRevision: 1 }),
    });
    expect(arbitraryPath.status).toBe(404);
    await arbitraryPath.body?.cancel();
    const unbound = await fetch(`${baseUrl}/api/projects/${project.id}/folder/sync`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ expectedRevision: 1 }),
    });
    expect(unbound.status).toBe(409);
    expect(await unbound.json()).toMatchObject({ code: 'FOLDER_UNBOUND' });
    await expect(access(join(parent, 'design-system'))).rejects.toThrow();
  });

  it('returns an actual 200 envelope for a granted sync and detaches without deleting files', async () => {
    const project = await application
      .get(ProjectsService)
      .create('Granted folder', 'granted-folder');
    await application.get(ProjectFoldersService).bind(project.id, parent, 1);
    const manifestPath = join(parent, 'design-system/varynth.project.json');
    const manifest = await readFile(manifestPath);
    const stale = await fetch(`${baseUrl}/api/projects/${project.id}/folder/sync`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ expectedRevision: 2 }),
    });
    expect(stale.status).toBe(409);
    expect(await stale.json()).toMatchObject({ code: 'REVISION_CONFLICT' });

    const response = await fetch(`${baseUrl}/api/projects/${project.id}/folder/sync`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ expectedRevision: 1 }),
    });

    expect(response.status).toBe(200);
    const envelope = (await response.json()) as { status: number; success: boolean; data: unknown };
    expect(envelope).toMatchObject({ success: true, status: 200 });
    expect(ProjectFolderResponseSchema.parse(envelope.data)).toMatchObject({
      state: 'synced',
      syncedRevision: 1,
      currentRevision: 1,
      path: join(parent, 'design-system'),
    });
    const detached = await fetch(`${baseUrl}/api/projects/${project.id}/folder`, {
      method: 'DELETE',
    });
    expect(detached.status).toBe(200);
    expect(
      ProjectFolderResponseSchema.parse(((await detached.json()) as { data: unknown }).data),
    ).toMatchObject({ state: 'unbound', path: null });
    expect(await readFile(manifestPath)).toEqual(manifest);
  });

  it('publishes the folder payload and strict sync body schemas without a path-binding route', () => {
    const document = SwaggerModule.createDocument(
      application,
      new DocumentBuilder().setTitle('Folder contracts').setVersion('1').build(),
    );
    expect(document.paths['/api/projects/{id}/folder']?.get?.operationId).toBe('getProjectFolder');
    expect(document.paths['/api/projects/{id}/folder']?.delete?.operationId).toBe(
      'detachProjectFolder',
    );
    expect(document.paths['/api/projects/{id}/folder']?.put).toBeUndefined();
    expect(document.paths['/api/projects/{id}/folder/sync']?.post?.responses['200']).toMatchObject({
      content: {
        'application/json': { schema: { $ref: '#/components/schemas/ProjectFolderResponse' } },
      },
    });
    expect(document.components?.schemas?.['SyncProjectFolderRequest']).toMatchObject({
      additionalProperties: false,
      required: ['expectedRevision'],
    });
    expect(document.components?.schemas?.['ProjectFolderResponse']).toMatchObject({
      additionalProperties: false,
      required: ['projectId', 'state', 'path', 'currentRevision', 'syncedRevision', 'error'],
    });
  });
});
