import 'reflect-metadata';
import { Module } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { ConfigModule } from '@pixel-brewery/archipel-platform-configuration';
import { LocalRuntimeConfigStrategy } from '@varynth/backend-core';
import { DatabaseModule, EmbeddedDatabase } from '@varynth/backend-database';
import { spawn, spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { lstat, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ILocalApplicationOptions } from './ILocalApplicationOptions.js';
import type { ILocalRuntimeOptions } from './ILocalRuntimeOptions.js';
import type { ILocalRuntimeHandle } from './ILocalRuntimeHandle.js';
import { startLocalRuntime } from './startLocalRuntime.js';

@Module({})
class RuntimeFixtureModule {}

describe('startLocalRuntime', () => {
  let directory: string;
  const handles: ILocalRuntimeHandle[] = [];

  beforeEach(async () => {
    directory = resolve('.codex-work', 'runtime-tests', randomUUID());
    await mkdir(directory, { recursive: true, mode: 0o700 });
  });

  afterEach(async () => {
    try {
      for (const handle of handles.splice(0).reverse()) await handle.stop();
    } finally {
      vi.restoreAllMocks();
      await rm(directory, { recursive: true, force: true });
    }
  });

  async function createApplication(options: ILocalApplicationOptions) {
    const application = await NestFactory.create(
      {
        module: RuntimeFixtureModule,
        imports: [
          ConfigModule.forRoot({ strategyFactory: () => new LocalRuntimeConfigStrategy() }),
          DatabaseModule.forRoot({ adapter: options.adapter }),
        ],
      },
      { logger: false, abortOnError: false, forceCloseConnections: true },
    );
    application.use(options.access.middleware);
    await application.init();
    return application;
  }

  function options(): ILocalRuntimeOptions {
    return {
      dataDirectory: directory,
      migrationsDirectory: resolve('apps/database/prisma/migrations'),
      rendererDirectory: resolve('.codex-work/missing-renderer'),
      port: 0,
      createApplication,
    };
  }

  it('reuses the authenticated runtime without constructing a second application or database and cleans up only its owned files', async () => {
    const open = vi.spyOn(EmbeddedDatabase, 'open');
    const compose = vi.fn(createApplication);
    const owner = await startLocalRuntime({ ...options(), createApplication: compose });
    handles.push(owner);
    const descriptorPath = join(directory, 'runtime.json');
    if (process.platform !== 'win32')
      expect((await lstat(descriptorPath)).mode & 0o777).toBe(0o600);
    const second = await startLocalRuntime({ ...options(), createApplication: compose });
    handles.push(second);
    expect(second.reused).toBe(true);
    expect(second.origin).toBe(owner.origin);
    expect(open).toHaveBeenCalledTimes(1);
    expect(compose).toHaveBeenCalledTimes(1);
    await second.stop();
    const launch = await fetch(await second.requestLaunchUrl(), { redirect: 'manual' });
    expect(launch.status).toBe(303);
    await launch.body?.cancel();
    await owner.stop();
    await expect(lstat(descriptorPath)).rejects.toMatchObject({ code: 'ENOENT' });
    await expect(lstat(join(directory, '.runtime.lock'))).rejects.toMatchObject({ code: 'ENOENT' });
    await expect(lstat(join(directory, '.database.varynth-database.lock'))).rejects.toMatchObject({
      code: 'ENOENT',
    });
  });

  it('preserves an unreachable private descriptor and never silently takes over its data directory', async () => {
    const descriptor = JSON.stringify({
      application: 'varynth',
      version: 1,
      instanceId: randomUUID(),
      pid: process.pid,
      origin: 'http://127.0.0.1:1',
      controlToken: 'a'.repeat(43),
    });
    await writeFile(join(directory, 'runtime.json'), descriptor, { mode: 0o600 });
    const open = vi.spyOn(EmbeddedDatabase, 'open');
    await expect(startLocalRuntime(options())).rejects.toMatchObject({
      code: 'RUNTIME_OWNER_UNAVAILABLE',
    });
    expect(open).not.toHaveBeenCalled();
    expect(await readFile(join(directory, 'runtime.json'), 'utf8')).toBe(descriptor);
  });

  /** A process identifier that existed on this host and has since exited. */
  function exitedProcessId(): number {
    const { pid } = spawnSync(process.execPath, ['-e', ''], { stdio: 'ignore' });
    if (!pid) throw new Error('The fixture process did not start.');
    return pid;
  }

  async function writeAbandonedClaims(pid: number, descriptor = true): Promise<void> {
    const instanceId = randomUUID();
    await writeFile(
      join(directory, '.database.varynth-database.lock'),
      JSON.stringify({ version: 1, pid, owner: randomUUID() }),
      { mode: 0o600 },
    );
    await writeFile(
      join(directory, '.runtime.lock'),
      JSON.stringify({ application: 'varynth', version: 1, pid, instanceId }),
      { mode: 0o600 },
    );
    if (descriptor)
      await writeFile(
        join(directory, 'runtime.json'),
        JSON.stringify({
          version: 1,
          application: 'varynth',
          instanceId,
          pid,
          origin: 'http://127.0.0.1:1',
          controlToken: 'a'.repeat(43),
        }),
        { mode: 0o600 },
      );
  }

  it('recovers the claims of a runtime whose process exited without cleanup and keeps its database', async () => {
    const first = await startLocalRuntime(options());
    await first.stop();
    const pid = exitedProcessId();
    await writeAbandonedClaims(pid);
    const owner = await startLocalRuntime(options());
    handles.push(owner);
    expect(owner.reused).toBe(false);
    const descriptor = JSON.parse(await readFile(join(directory, 'runtime.json'), 'utf8'));
    expect(descriptor).toMatchObject({ pid: process.pid, instanceId: owner.instanceId });
    expect((await lstat(join(directory, 'database', 'PG_VERSION'))).isFile()).toBe(true);
  });

  it('recovers a startup claim left by a process that exited before publishing its descriptor', async () => {
    await writeAbandonedClaims(exitedProcessId(), false);
    const owner = await startLocalRuntime(options());
    handles.push(owner);
    expect(owner.reused).toBe(false);
  });

  it('preserves every claim while a recorded owner process is still running', async () => {
    const child = spawn(process.execPath, ['-e', 'setTimeout(() => undefined, 60_000)'], {
      stdio: 'ignore',
    });
    try {
      if (!child.pid) throw new Error('The fixture process did not start.');
      await writeAbandonedClaims(child.pid);
      const descriptor = await readFile(join(directory, 'runtime.json'), 'utf8');
      const open = vi.spyOn(EmbeddedDatabase, 'open');
      await expect(startLocalRuntime(options())).rejects.toMatchObject({
        code: 'RUNTIME_OWNER_UNAVAILABLE',
      });
      expect(open).not.toHaveBeenCalled();
      expect(await readFile(join(directory, 'runtime.json'), 'utf8')).toBe(descriptor);
      expect((await lstat(join(directory, '.runtime.lock'))).isFile()).toBe(true);
      expect((await lstat(join(directory, '.database.varynth-database.lock'))).isFile()).toBe(true);
    } finally {
      child.kill('SIGKILL');
    }
  });

  it('preserves an unrecognized claim even when the descriptor owner has exited', async () => {
    await writeAbandonedClaims(exitedProcessId());
    await writeFile(join(directory, '.runtime.lock'), 'unknown', { mode: 0o600 });
    await expect(startLocalRuntime(options())).rejects.toMatchObject({
      code: 'RUNTIME_OWNER_UNAVAILABLE',
    });
    expect(await readFile(join(directory, '.runtime.lock'), 'utf8')).toBe('unknown');
    expect((await lstat(join(directory, 'runtime.json'))).isFile()).toBe(true);
    expect((await lstat(join(directory, '.database.varynth-database.lock'))).isFile()).toBe(true);
  });

  it('closes the database and releases its claim when API composition fails before publication', async () => {
    await expect(
      startLocalRuntime({
        ...options(),
        createApplication: async () => {
          throw new Error('Controlled composition failure');
        },
      }),
    ).rejects.toThrow('Controlled composition failure');
    const owner = await startLocalRuntime(options());
    handles.push(owner);
    expect(owner.reused).toBe(false);
  });

  it('settles both shutdown promises on failure and preserves claims instead of closing storage under an unconfirmed client', async () => {
    const realOpen = EmbeddedDatabase.open.bind(EmbeddedDatabase);
    let engine: EmbeddedDatabase | undefined;
    vi.spyOn(EmbeddedDatabase, 'open').mockImplementation(async (configuration) => {
      engine = await realOpen(configuration);
      return engine;
    });
    const application = await startLocalRuntime({
      ...options(),
      createApplication: async (configuration) => {
        const instance = await createApplication(configuration);
        const realClose = instance.close.bind(instance);
        vi.spyOn(instance, 'close').mockImplementationOnce(async () => {
          await realClose();
          throw new Error('Controlled lifecycle failure after transport close');
        });
        return instance;
      },
    });
    try {
      await expect(application.stop()).rejects.toMatchObject({ code: 'RUNTIME_SHUTDOWN_FAILED' });
      await expect(application.stopped).rejects.toMatchObject({ code: 'RUNTIME_SHUTDOWN_FAILED' });
      expect((await lstat(join(directory, 'runtime.json'))).isFile()).toBe(true);
      expect((await lstat(join(directory, '.runtime.lock'))).isFile()).toBe(true);
      expect((await lstat(join(directory, '.database.varynth-database.lock'))).isFile()).toBe(true);
    } finally {
      // The controlled close above really disconnected Nest; only this fixture owner may recover it.
      await engine?.close();
    }
  });
});
