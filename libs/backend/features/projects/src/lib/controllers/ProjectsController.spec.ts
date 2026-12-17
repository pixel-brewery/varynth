import 'reflect-metadata';
import type { INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { Test } from '@nestjs/testing';
import { PlatformApplicationBuilder, useApi } from '@pixel-brewery/archipel-platform-bootstrap';
import { ConfigService } from '@pixel-brewery/archipel-platform-configuration';
import { DatabaseModule, DatabaseService, EmbeddedDatabase } from '@varynth/backend-database';
import { randomUUID } from 'node:crypto';
import { mkdir, rm } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ProjectsModule } from '../ProjectsModule.js';
import { DeleteProjectResponseSchema } from '../models/responses/DeleteProjectResponse.js';
import { ProjectResponseSchema } from '../models/responses/ProjectResponse.js';

const migrationsDirectory = fileURLToPath(
  new URL('../../../../../../../apps/database/prisma/migrations/', import.meta.url),
);

describe('ProjectsController', () => {
  let directory: string;
  let engine: EmbeddedDatabase;
  let application: INestApplication;
  let baseUrl: string;

  beforeEach(async () => {
    directory = resolve('.codex-work', 'project-api-tests', randomUUID());
    await mkdir(directory, { recursive: true });
    engine = await EmbeddedDatabase.open({
      dataDirectory: join(directory, 'data'),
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
      vi.restoreAllMocks();
    }
  });

  it('validates strict inputs, serializes the actual envelope and maps safe revision conflicts', async () => {
    const create = await fetch(`${baseUrl}/api/projects`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'HTTP project', namespace: 'http-project' }),
    });
    expect(create.status).toBe(201);
    const body = (await create.json()) as {
      success: boolean;
      status: number;
      timestamp: string;
      data: unknown;
    };
    expect(body).toMatchObject({ success: true, status: 201 });
    const project = ProjectResponseSchema.parse(body.data);
    expect(project.currentRevision).toBe(1);
    expect(project.createdAt).toBeTypeOf('string');
    expect(body.timestamp).toBeTypeOf('string');

    const invalid = await fetch(`${baseUrl}/api/projects`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Unknown', namespace: 'unknown', unrecognized: true }),
    });
    expect(invalid.status).toBe(422);
    expect((await fetch(`${baseUrl}/api/projects?limit=101`)).status).toBe(422);
    expect((await fetch(`${baseUrl}/api/projects/invalid`)).status).toBe(422);
    const update = await fetch(`${baseUrl}/api/projects/${project.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ expectedRevision: 1, name: 'Changed' }),
    });
    expect(update.status).toBe(200);
    const stale = await fetch(`${baseUrl}/api/projects/${project.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ expectedRevision: 1, name: 'Stale' }),
    });
    expect(stale.status).toBe(409);
    expect(stale.headers.get('content-type')).toContain('application/problem+json');
    expect(await stale.json()).toMatchObject({ status: 409, code: 'REVISION_CONFLICT' });
    expect(await application.get(DatabaseService).project.count()).toBe(1);
  });

  it('requires a positive revision and an archived head before permanent deletion', async () => {
    const created = await fetch(`${baseUrl}/api/projects`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Deletion policy', namespace: 'deletion-policy' }),
    });
    const project = ProjectResponseSchema.parse(((await created.json()) as { data: unknown }).data);
    for (const query of [
      '',
      '?expectedRevision=0',
      '?expectedRevision=-1',
      '?expectedRevision=1.5',
      '?expectedRevision=invalid',
      '?expectedRevision=1&unexpected=true',
    ]) {
      const response = await fetch(`${baseUrl}/api/projects/${project.id}${query}`, {
        method: 'DELETE',
      });
      expect(response.status).toBe(422);
      await response.body?.cancel();
    }
    const active = await fetch(`${baseUrl}/api/projects/${project.id}?expectedRevision=1`, {
      method: 'DELETE',
    });
    expect(active.status).toBe(409);
    expect(await active.json()).toMatchObject({ code: 'PROJECT_NOT_ARCHIVED', status: 409 });
    const archived = await fetch(`${baseUrl}/api/projects/${project.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ expectedRevision: 1, archived: true }),
    });
    expect(
      ProjectResponseSchema.parse(((await archived.json()) as { data: unknown }).data)
        .currentRevision,
    ).toBe(2);
    const stale = await fetch(`${baseUrl}/api/projects/${project.id}?expectedRevision=1`, {
      method: 'DELETE',
    });
    expect(stale.status).toBe(409);
    expect(await stale.json()).toMatchObject({ code: 'REVISION_CONFLICT', status: 409 });
    const restored = await fetch(`${baseUrl}/api/projects/${project.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ expectedRevision: 2, archived: false }),
    });
    expect(
      ProjectResponseSchema.parse(((await restored.json()) as { data: unknown }).data)
        .currentRevision,
    ).toBe(3);
    const staleRestored = await fetch(`${baseUrl}/api/projects/${project.id}?expectedRevision=2`, {
      method: 'DELETE',
    });
    expect(staleRestored.status).toBe(409);
    expect(await staleRestored.json()).toMatchObject({ code: 'REVISION_CONFLICT', status: 409 });
    const activeRestored = await fetch(`${baseUrl}/api/projects/${project.id}?expectedRevision=3`, {
      method: 'DELETE',
    });
    expect(activeRestored.status).toBe(409);
    expect(await activeRestored.json()).toMatchObject({
      code: 'PROJECT_NOT_ARCHIVED',
      status: 409,
    });
    const missing = await fetch(`${baseUrl}/api/projects/${randomUUID()}?expectedRevision=1`, {
      method: 'DELETE',
    });
    expect(missing.status).toBe(404);
    expect(await missing.json()).toMatchObject({ code: 'PROJECT_NOT_FOUND', status: 404 });
    expect(await application.get(DatabaseService).project.count()).toBe(1);
    expect(
      await application.get(DatabaseService).revision.count({ where: { projectId: project.id } }),
    ).toBe(3);
  });

  it('serializes permanent deletion and removes only that project and its owned records', async () => {
    const created = await fetch(`${baseUrl}/api/projects`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Deletion source', namespace: 'deletion-source' }),
    });
    const source = ProjectResponseSchema.parse(((await created.json()) as { data: unknown }).data);
    const importedResponse = await fetch(`${baseUrl}/api/projects/${source.id}/import`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        expectedRevision: 1,
        format: 'dtcg',
        files: [
          {
            path: 'tokens.json',
            base64: Buffer.from(
              JSON.stringify({ spacing: { $type: 'number', $value: 8 } }),
            ).toString('base64'),
          },
          {
            path: 'asset.png',
            mediaType: 'image/png',
            base64: Buffer.from([0, 255, 128, 32]).toString('base64'),
          },
        ],
      }),
    });
    const imported = ProjectResponseSchema.parse(
      ((await importedResponse.json()) as { data: unknown }).data,
    );
    const duplicateResponse = await fetch(`${baseUrl}/api/projects/${source.id}/duplicate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ expectedRevision: imported.currentRevision }),
    });
    const duplicate = ProjectResponseSchema.parse(
      ((await duplicateResponse.json()) as { data: unknown }).data,
    );
    const otherResponse = await fetch(`${baseUrl}/api/projects`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Unrelated project', namespace: 'unrelated-project' }),
    });
    const other = ProjectResponseSchema.parse(
      ((await otherResponse.json()) as { data: unknown }).data,
    );
    const archivedResponse = await fetch(`${baseUrl}/api/projects/${source.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ expectedRevision: imported.currentRevision, archived: true }),
    });
    const archived = ProjectResponseSchema.parse(
      ((await archivedResponse.json()) as { data: unknown }).data,
    );

    const response = await fetch(
      `${baseUrl}/api/projects/${source.id}?expectedRevision=${archived.currentRevision}`,
      { method: 'DELETE' },
    );

    expect(response.status).toBe(200);
    const envelope = (await response.json()) as {
      success: boolean;
      status: number;
      timestamp: string;
      data: unknown;
    };
    expect(envelope).toMatchObject({ success: true, status: 200 });
    expect(envelope.timestamp).toBeTypeOf('string');
    expect(DeleteProjectResponseSchema.parse(envelope.data)).toEqual({
      id: source.id,
      deleted: true,
    });
    const database = application.get(DatabaseService);
    expect(await database.project.findUnique({ where: { id: source.id } })).toBeNull();
    expect(await database.revision.count({ where: { projectId: source.id } })).toBe(0);
    expect(await database.originalImport.count({ where: { projectId: source.id } })).toBe(0);
    expect(await database.asset.count({ where: { projectId: source.id } })).toBe(0);
    const missing = await fetch(`${baseUrl}/api/projects/${source.id}`);
    expect(missing.status).toBe(404);
    await missing.body?.cancel();
    const preservedCopy = await fetch(`${baseUrl}/api/projects/${duplicate.id}`);
    expect(
      ProjectResponseSchema.parse(((await preservedCopy.json()) as { data: unknown }).data)
        .document,
    ).toEqual(duplicate.document);
    const preservedOther = await fetch(`${baseUrl}/api/projects/${other.id}`);
    expect(
      ProjectResponseSchema.parse(((await preservedOther.json()) as { data: unknown }).data)
        .currentRevision,
    ).toBe(1);
    expect(await database.project.count()).toBe(2);
    expect(await database.originalImport.count({ where: { projectId: duplicate.id } })).toBe(1);
    expect(await database.asset.count({ where: { projectId: duplicate.id } })).toBe(1);
  });

  it('publishes payload OpenAPI contracts while runtime uses the full schema envelope', () => {
    const document = SwaggerModule.createDocument(
      application,
      new DocumentBuilder().setTitle('Project contracts').setVersion('1').build(),
    );

    expect(document.paths['/api/projects']?.post?.operationId).toBe('createProject');
    expect(document.paths['/api/projects']?.post?.responses['201']).toMatchObject({
      content: { 'application/json': { schema: { $ref: '#/components/schemas/ProjectResponse' } } },
    });
    expect(document.components?.schemas?.['CreateProjectRequest']).toMatchObject({
      additionalProperties: false,
      required: ['name', 'namespace'],
    });
    expect(document.components?.schemas?.['ProjectResponse']).toMatchObject({
      properties: { document: { $ref: '#/components/schemas/DesignDocument' } },
    });
    expect(document.paths['/api/projects/{id}/export']?.get?.responses['200']).toMatchObject({
      content: { 'application/zip': { schema: { type: 'string', format: 'binary' } } },
    });
    const deletion = document.paths['/api/projects/{id}']?.delete;
    expect(deletion?.operationId).toBe('deleteProject');
    expect(deletion?.responses['200']).toMatchObject({
      content: {
        'application/json': { schema: { $ref: '#/components/schemas/DeleteProjectResponse' } },
      },
    });
    expect(document.components?.schemas?.['DeleteProjectResponse']).toMatchObject({
      additionalProperties: false,
      required: ['id', 'deleted'],
    });
  });
});
