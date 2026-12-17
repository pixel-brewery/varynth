import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import { mkdir, rm, stat } from 'node:fs/promises';
import { resolve } from 'node:path';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { EmbeddedDatabase } from '@varynth/backend-database';
import { startLocalRuntime } from './startLocalRuntime.js';
import type { ILocalRuntimeHandle } from './ILocalRuntimeHandle.js';
import { z } from 'zod';
import { zipSync } from 'fflate';
import { createBackendApplication } from './createBackendApplication.js';
import { AppModule } from './AppModule.js';
import { ApplicationStartupCleanupError } from './ApplicationStartupCleanupError.js';

const ProjectWireSchema = z.object({
  success: z.literal(true),
  status: z.number(),
  data: z.object({ id: z.uuid(), name: z.string(), currentRevision: z.number() }),
});
const ListWireSchema = z.object({
  data: z.object({ items: z.array(z.object({ id: z.uuid(), name: z.string() })) }),
});
const DocumentSchema = z.object({
  openapi: z.string(),
  paths: z.record(z.string(), z.unknown()),
  components: z.object({ schemas: z.record(z.string(), z.unknown()) }),
});

describe('partial application startup ownership', () => {
  it('preserves the engine and claim when actual factory initialization and application cleanup both reject', async () => {
    const directory = resolve('.codex-work', 'api-startup-failure', randomUUID());
    await mkdir(directory, { recursive: true, mode: 0o700 });
    const startupFailure = new Error('Controlled initialization failure.');
    const cleanupFailure = new Error('Controlled application cleanup failure.');
    let partial: NestExpressApplication | undefined;
    let retainedEngine: EmbeddedDatabase | undefined;
    let cleanupAttempts = 0;
    const originalOpen = EmbeddedDatabase.open.bind(EmbeddedDatabase);
    const engineOpen = vi
      .spyOn(EmbeddedDatabase, 'open')
      .mockImplementationOnce(async (options) => {
        const engine = await originalOpen(options);
        retainedEngine = engine;
        vi.spyOn(engine, 'close');
        return engine;
      });
    try {
      let failure: unknown;
      try {
        await startLocalRuntime({
          dataDirectory: directory,
          migrationsDirectory: resolve('apps/database/prisma/migrations'),
          rendererDirectory: resolve('.codex-work/missing-renderer'),
          port: 0,
          createApplication: async (options) => {
            const application = await NestFactory.create<NestExpressApplication>(
              AppModule.forRoot(options),
              {
                logger: false,
                abortOnError: false,
              },
            );
            partial = application;
            vi.spyOn(application, 'init').mockRejectedValueOnce(startupFailure);
            vi.spyOn(application, 'close').mockImplementationOnce(async () => {
              cleanupAttempts += 1;
              throw cleanupFailure;
            });
            const create = vi.spyOn(NestFactory, 'create').mockResolvedValueOnce(application);
            try {
              return await createBackendApplication(options);
            } finally {
              create.mockRestore();
            }
          },
        });
      } catch (cause) {
        failure = cause;
      }
      expect(failure).toMatchObject({ code: 'RUNTIME_CLEANUP_FAILED' });
      expect(failure).toBeInstanceOf(Error);
      const retained = failure instanceof Error ? failure.cause : undefined;
      expect(retained).toBeInstanceOf(ApplicationStartupCleanupError);
      if (!(retained instanceof ApplicationStartupCleanupError))
        throw new Error('Partial app ownership was not retained.');
      expect(retained.application).toBe(partial);
      expect(retained.cause).toBeInstanceOf(AggregateError);
      expect(retained.cause instanceof AggregateError ? retained.cause.errors : []).toEqual([
        startupFailure,
        cleanupFailure,
      ]);
      expect(Object.keys(retained)).not.toContain('_application');
      expect(retainedEngine?.close).not.toHaveBeenCalled();
      expect(cleanupAttempts).toBe(1);
      expect((await stat(resolve(directory, '.runtime.lock'))).isFile()).toBe(true);
    } finally {
      engineOpen.mockRestore();
      vi.restoreAllMocks();
      if (partial) await partial.close();
      if (retainedEngine) await retainedEngine.close();
      await rm(directory, { recursive: true, force: true });
    }
  });
});

describe('createBackendApplication', () => {
  let directory: string;
  let runtime: ILocalRuntimeHandle;
  let cookie: string;

  beforeAll(async () => {
    directory = resolve('.codex-work', 'api-tests', randomUUID());
    await mkdir(directory, { recursive: true, mode: 0o700 });
    runtime = await startLocalRuntime({
      dataDirectory: directory,
      migrationsDirectory: resolve('apps/database/prisma/migrations'),
      rendererDirectory: resolve('.codex-work/missing-renderer'),
      port: 0,
      createApplication: createBackendApplication,
    });
    const launch = await fetch(await runtime.requestLaunchUrl(), { redirect: 'manual' });
    expect(launch.status).toBe(303);
    cookie = launch.headers.get('set-cookie')!.split(';')[0]!;
    await launch.body?.cancel();
  });

  afterAll(async () => {
    try {
      await runtime?.stop();
    } finally {
      await rm(directory, { recursive: true, force: true });
    }
  });

  async function request(path: string, method = 'GET', body?: unknown): Promise<Response> {
    return fetch(`${runtime.origin}${path}`, {
      method,
      headers: {
        Cookie: cookie,
        Origin: runtime.origin,
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
  }

  it('enforces real strict schema validation and preserves business state for rejected requests', async () => {
    const before = ListWireSchema.parse(await (await request('/api/projects')).json());
    const invalid = await request('/api/projects', 'POST', {
      name: 'Rejected fixture',
      namespace: 'rejected',
      unexpected: true,
    });
    expect(invalid.status).toBe(422);
    expect(invalid.headers.get('content-type')).toContain('application/problem+json');
    await invalid.body?.cancel();
    const denied = await fetch(`${runtime.origin}/api/projects`, {
      method: 'POST',
      headers: {
        Cookie: cookie,
        Origin: 'https://foreign.invalid',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ name: 'Foreign fixture', namespace: 'foreign' }),
    });
    expect(denied.status).toBe(403);
    await denied.body?.cancel();
    const after = ListWireSchema.parse(await (await request('/api/projects')).json());
    expect(after).toEqual(before);
    const created = await request('/api/projects', 'POST', {
      name: 'Validated fixture',
      namespace: `validated-${randomUUID()}`,
    });
    expect(created.status).toBe(201);
    const project = ProjectWireSchema.parse(await created.json());
    expect(project.data.name).toBe('Validated fixture');
    expect(project.data.currentRevision).toBe(1);
  });

  it('publishes generated feature schemas under local admission without publishing host capabilities', async () => {
    const denied = await fetch(`${runtime.origin}/api/projects.json`);
    expect(denied.status).toBe(403);
    await denied.body?.cancel();
    const response = await request('/api/projects.json');
    expect(response.status).toBe(200);
    const document = DocumentSchema.parse(await response.json());
    expect(document.paths['/api/projects']).toBeDefined();
    expect(document.components.schemas['CreateProjectRequest']).toBeDefined();
    expect(document.components.schemas['ProjectResponse']).toBeDefined();
    const operationSchema = z.object({
      requestBody: z
        .object({ content: z.object({ 'application/json': z.object({ schema: z.unknown() }) }) })
        .optional(),
      parameters: z.array(z.object({ name: z.string(), in: z.string() })).optional(),
    });
    const create = z.object({ post: operationSchema }).parse(document.paths['/api/projects']);
    expect(create.post.requestBody?.content['application/json'].schema).toBeDefined();
    const projectPath = z
      .object({ get: operationSchema })
      .parse(document.paths['/api/projects/{id}']);
    expect(projectPath.get.parameters).toContainEqual(
      expect.objectContaining({ name: 'id', in: 'path' }),
    );
    const catalog = z.object({ get: operationSchema }).parse(document.paths['/api/projects']);
    expect(catalog.get.parameters).toContainEqual(
      expect.objectContaining({ name: 'limit', in: 'query' }),
    );
    const contextPath = z
      .object({ get: operationSchema })
      .parse(document.paths['/api/projects/{id}/contexts/{contextId}']);
    expect(contextPath.get.parameters).toContainEqual(
      expect.objectContaining({ name: 'contextId', in: 'path' }),
    );
    expect(JSON.stringify(document)).not.toContain('controlToken');
    expect(Object.keys(document.paths).some((path) => path.startsWith('/__host/'))).toBe(false);
  });

  it('previews and commits a large ZIP through the real upload contract without changing state during preview', async () => {
    const bytes = zipSync(
      {
        'tokens.json': new TextEncoder().encode(
          JSON.stringify({ spacing: { $type: 'dimension', $value: { value: 8, unit: 'px' } } }),
        ),
        'sources/preserved.bin': new Uint8Array(512 * 1024).fill(173),
      },
      { level: 0 },
    );
    const input = {
      format: 'dtcg',
      files: [
        {
          path: 'large.zip',
          mediaType: 'application/zip',
          base64: Buffer.from(bytes).toString('base64'),
        },
      ],
    };
    const before = ListWireSchema.parse(await (await request('/api/projects')).json());
    const preview = await request('/api/projects/import/preview', 'POST', input);
    expect(preview.status).toBe(200);
    const result = z
      .object({
        data: z.object({
          document: z.object({ sourceRefs: z.array(z.unknown()) }),
          originals: z.array(z.object({ path: z.string() })),
        }),
      })
      .parse(await preview.json());
    expect(result.data.originals.map((file) => file.path)).toEqual([
      'large.zip',
      'tokens.json',
      'sources/preserved.bin',
    ]);
    expect(result.data.document.sourceRefs).toHaveLength(3);
    expect(ListWireSchema.parse(await (await request('/api/projects')).json())).toEqual(before);
    const created = ProjectWireSchema.parse(
      await (
        await request('/api/projects', 'POST', {
          name: 'Large import fixture',
          namespace: `large-${randomUUID()}`,
        })
      ).json(),
    );
    const committed = await request(`/api/projects/${created.data.id}/import`, 'POST', {
      ...input,
      expectedRevision: 1,
    });
    expect(committed.status).toBe(200);
    expect(ProjectWireSchema.parse(await committed.json()).data.currentRevision).toBe(2);
    const reloaded = await request(`/api/projects/${created.data.id}`);
    expect(
      z
        .object({
          data: z.object({
            currentRevision: z.literal(2),
            document: z.object({ sourceRefs: z.array(z.unknown()) }),
          }),
        })
        .parse(await reloaded.json()).data.document.sourceRefs,
    ).toHaveLength(3);
  });

  it('sends project invalidations after committed changes and closes the stream on logout', async () => {
    const launch = await fetch(await runtime.requestLaunchUrl(), { redirect: 'manual' });
    const ownCookie = launch.headers.get('set-cookie')!.split(';')[0]!;
    await launch.body?.cancel();
    const abort = new AbortController();
    const stream = await fetch(`${runtime.origin}/api/events`, {
      headers: { Cookie: ownCookie },
      signal: abort.signal,
    });
    expect(stream.headers.get('content-type')).toContain('text/event-stream');
    const reader = stream.body!.getReader();
    let buffered = '';
    async function readUntil(text: string): Promise<string> {
      const deadline = setTimeout(() => abort.abort(), 5000);
      try {
        for (;;) {
          const chunk = await reader.read();
          if (chunk.done) throw new Error('Event stream completed before the expected frame.');
          buffered += new TextDecoder().decode(chunk.value);
          if (buffered.includes(text)) return buffered;
        }
      } finally {
        clearTimeout(deadline);
      }
    }
    try {
      await readUntil('runtime:ready');
      const created = await request('/api/projects', 'POST', {
        name: 'Event fixture',
        namespace: `event-${randomUUID()}`,
      });
      const project = ProjectWireSchema.parse(await created.json());
      const frames = await readUntil('projects:invalidated');
      expect(frames).toContain(project.data.id);
      const current = ProjectWireSchema.parse(
        await (await request(`/api/projects/${project.data.id}`)).json(),
      );
      expect(current.data.currentRevision).toBe(1);
      const logout = await fetch(`${runtime.origin}/api/local-session/logout`, {
        method: 'POST',
        headers: { Cookie: ownCookie },
      });
      expect(logout.status).toBe(204);
      const deadline = setTimeout(() => abort.abort(), 5000);
      try {
        expect((await reader.read()).done).toBe(true);
      } finally {
        clearTimeout(deadline);
      }
    } finally {
      abort.abort();
      await reader.cancel().catch(() => undefined);
    }
  });

  it('returns an explicit unavailable renderer instead of the design prototype', async () => {
    const response = await request('/');
    expect(response.status).toBe(503);
    expect(await response.text()).toContain('renderer is unavailable');
  });
});
