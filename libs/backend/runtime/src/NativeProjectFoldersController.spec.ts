import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import { access, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { bindProjectFolder } from './host-client/bindProjectFolder.js';
import { createBackendApplication } from './createBackendApplication.js';
import { startLocalRuntime } from './startLocalRuntime.js';
import type { ILocalRuntimeHandle } from './ILocalRuntimeHandle.js';
import { readRuntimeDescriptor } from './RuntimeDescriptor.js';

const projectWire = z.object({ data: z.object({ id: z.uuid(), currentRevision: z.number() }) });
const folderWire = z.object({
  data: z.object({
    state: z.string(),
    path: z.string().nullable(),
    syncedRevision: z.number().nullable(),
  }),
});

describe('NativeProjectFoldersController', () => {
  it('requires a native grant, persists the selected project copy, and retains it after the real runtime restarts', async () => {
    const directory = resolve('.codex-work', 'folder-api-tests', randomUUID());
    const dataDirectory = join(directory, 'private-data');
    const repository = join(directory, 'repository');
    await mkdir(repository, { recursive: true });
    await writeFile(join(repository, 'existing-source.txt'), 'Preserve unrelated repository data.');
    let runtime: ILocalRuntimeHandle | undefined;
    async function start() {
      runtime = await startLocalRuntime({
        dataDirectory,
        migrationsDirectory: resolve('apps/database/prisma/migrations'),
        rendererDirectory: resolve('.codex-work/missing-renderer'),
        port: 0,
        createApplication: createBackendApplication,
      });
      const launch = await fetch(await runtime.requestLaunchUrl(), { redirect: 'manual' });
      const cookie = launch.headers.get('set-cookie')!.split(';')[0]!;
      await launch.body?.cancel();
      return cookie;
    }
    try {
      let cookie = await start();
      const created = await fetch(`${runtime!.origin}/api/projects`, {
        method: 'POST',
        headers: { Cookie: cookie, Origin: runtime!.origin, 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: 'Folder API fixture', namespace: 'folder-api' }),
      });
      expect(created.status).toBe(201);
      const { data: project } = projectWire.parse(await created.json());
      const denied = await fetch(`${runtime!.origin}/api/native/project-folders/${project.id}`, {
        method: 'PUT',
        headers: { Cookie: cookie, Origin: runtime!.origin, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          parentDirectory: repository,
          expectedRevision: project.currentRevision,
        }),
      });
      expect(denied.status).toBe(403);
      await denied.body?.cancel();
      await expect(access(join(repository, 'design-system'))).rejects.toThrow();
      const descriptor = await readRuntimeDescriptor(join(dataDirectory, 'runtime.json'));
      for (const body of [
        { parentDirectory: '../outside', expectedRevision: 1 },
        { parentDirectory: repository, expectedRevision: 0 },
        { parentDirectory: repository, expectedRevision: 1, extra: true },
      ]) {
        const invalid = await fetch(`${runtime!.origin}/api/native/project-folders/${project.id}`, {
          method: 'PUT',
          headers: {
            'X-Varynth-Host': descriptor!.controlToken,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(body),
        });
        expect(invalid.status).toBe(422);
        await invalid.body?.cancel();
      }
      await expect(access(join(repository, 'design-system'))).rejects.toThrow();
      await bindProjectFolder(
        runtime!.origin,
        dataDirectory,
        project.id,
        project.currentRevision,
        repository,
      );
      const readStatus = async () =>
        folderWire.parse(
          await (
            await fetch(`${runtime!.origin}/api/projects/${project.id}/folder`, {
              headers: { Cookie: cookie },
            })
          ).json(),
        );
      expect((await readStatus()).data).toMatchObject({
        state: 'synced',
        path: join(repository, 'design-system'),
        syncedRevision: project.currentRevision,
      });
      const manifest = await readFile(
        join(repository, 'design-system', 'varynth.project.json'),
        'utf8',
      );
      expect(
        z
          .object({
            format: z.literal('varynth-project'),
            version: z.literal(1),
            document: z.object({}),
            files: z.array(z.unknown()),
          })
          .parse(JSON.parse(manifest)).format,
      ).toBe('varynth-project');
      expect(manifest).not.toContain(dataDirectory);
      expect(await readFile(join(repository, 'existing-source.txt'), 'utf8')).toBe(
        'Preserve unrelated repository data.',
      );
      await runtime!.stop();
      cookie = await start();
      expect((await readStatus()).data).toMatchObject({
        state: 'synced',
        syncedRevision: project.currentRevision,
      });
      expect(
        await readFile(join(repository, 'design-system', 'varynth.project.json'), 'utf8'),
      ).toBe(manifest);
    } finally {
      await runtime?.stop();
      await rm(directory, { recursive: true, force: true });
    }
  });
});
