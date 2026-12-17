import { randomUUID } from 'node:crypto';
import { mkdir, readFile, rm } from 'node:fs/promises';
import { resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BackendProcess } from './BackendProcess.js';
import { bindProjectFolder } from '@varynth/backend-runtime/host-client';

vi.mock('@varynth/backend-runtime/host-client', () => ({
  bindProjectFolder: vi.fn(async () => undefined),
}));

describe('BackendProcess', () => {
  let directory: string;
  let backend: BackendProcess | undefined;
  beforeEach(async () => {
    directory = resolve('.codex-work/desktop-tests', randomUUID());
    await mkdir(directory, { recursive: true, mode: 0o700 });
  });
  afterEach(async () => {
    try {
      await backend?.stop();
    } finally {
      await rm(directory, { recursive: true, force: true });
    }
  });

  it('starts a controlled child and requests graceful private IPC shutdown without exposing its launch capability', async () => {
    const unexpected = vi.fn();
    const marker = resolve(directory, 'shutdown');
    backend = new BackendProcess(
      resolve('apps/desktop/src/main/BackendProcess.fixture.mjs'),
      { ...process.env, VARYNTH_FIXTURE_SHUTDOWN: marker },
      unexpected,
    );
    const launch = await backend.start();
    expect(launch.origin).toBe('http://127.0.0.1:4180');
    expect(launch.reused).toBe(false);
    await backend.stop();
    expect(await readFile(marker, 'utf8')).toBe('graceful');
    expect(unexpected).not.toHaveBeenCalled();
  });

  it('accepts an attach-only bootstrap without sending a shutdown command to the reused runtime', async () => {
    const marker = resolve(directory, 'shutdown');
    backend = new BackendProcess(
      resolve('apps/desktop/src/main/BackendProcess.fixture.mjs'),
      { ...process.env, VARYNTH_FIXTURE_REUSED: 'true', VARYNTH_FIXTURE_SHUTDOWN: marker },
      vi.fn(),
    );
    expect((await backend.start()).reused).toBe(true);
    await backend.stop();
    await expect(readFile(marker)).rejects.toMatchObject({ code: 'ENOENT' });
  });

  it('redelivers a pre-listener stop after booting acknowledgement and permits initialization cleanup without readiness', async () => {
    const marker = resolve(directory, 'shutdown');
    const unexpected = vi.fn();
    backend = new BackendProcess(
      resolve('apps/desktop/src/main/BackendProcess.fixture.mjs'),
      { ...process.env, VARYNTH_FIXTURE_EARLY_CANCEL: 'true', VARYNTH_FIXTURE_SHUTDOWN: marker },
      unexpected,
    );
    const started = backend.start();
    await Promise.all([
      expect(started).rejects.toMatchObject({ code: 'BACKEND_START_CANCELLED' }),
      backend.stop(),
    ]);
    expect(await readFile(marker, 'utf8')).toBe('graceful-before-ready');
    expect(unexpected).not.toHaveBeenCalled();
  });

  it('reports a failed child cleanup instead of treating process exit as successful shutdown', async () => {
    backend = new BackendProcess(
      resolve('apps/desktop/src/main/BackendProcess.fixture.mjs'),
      {
        ...process.env,
        VARYNTH_FIXTURE_CLEANUP_FAILED: 'true',
        VARYNTH_FIXTURE_SHUTDOWN: resolve(directory, 'shutdown'),
      },
      vi.fn(),
    );
    await backend.start();
    try {
      await expect(backend.stop()).rejects.toThrow('without confirmed cleanup');
    } finally {
      backend = undefined;
    }
  });

  it('renews admission once while retaining the original owned backend for graceful shutdown', async () => {
    const marker = resolve(directory, 'shutdown');
    const environment: NodeJS.ProcessEnv = { ...process.env, VARYNTH_FIXTURE_SHUTDOWN: marker };
    const unexpected = vi.fn();
    backend = new BackendProcess(
      resolve('apps/desktop/src/main/BackendProcess.fixture.mjs'),
      environment,
      unexpected,
    );
    expect((await backend.start()).reused).toBe(false);
    environment['VARYNTH_FIXTURE_REUSED'] = 'true';

    const renewed = backend.renewAdmission();
    expect(backend.renewAdmission()).toBe(renewed);
    expect((await renewed).reused).toBe(true);
    await expect(readFile(marker)).rejects.toMatchObject({ code: 'ENOENT' });
    await backend.stop();

    expect(await readFile(marker, 'utf8')).toBe('graceful');
    expect(unexpected).not.toHaveBeenCalled();
    await expect(backend.renewAdmission()).rejects.toMatchObject({
      code: 'BACKEND_START_CANCELLED',
    });
  });

  it('cancels a renewing bootstrap through its own early IPC lifecycle when the app quits', async () => {
    const marker = resolve(directory, 'shutdown');
    const environment: NodeJS.ProcessEnv = {
      ...process.env,
      VARYNTH_FIXTURE_REUSED: 'true',
      VARYNTH_FIXTURE_SHUTDOWN: marker,
    };
    backend = new BackendProcess(
      resolve('apps/desktop/src/main/BackendProcess.fixture.mjs'),
      environment,
      vi.fn(),
    );
    await backend.start();
    environment['VARYNTH_FIXTURE_EARLY_CANCEL'] = 'true';

    const renewed = backend.renewAdmission();
    // Allow the renewal's awaited initial start to settle before requesting quit.
    await Promise.resolve();
    await Promise.all([
      expect(renewed).rejects.toMatchObject({ code: 'BACKEND_START_CANCELLED' }),
      backend.stop(),
    ]);

    expect(await readFile(marker, 'utf8')).toBe('graceful-before-ready');
  });

  it('uses the latest renewed private runtime identity for a native folder grant', async () => {
    const environment: NodeJS.ProcessEnv = {
      ...process.env,
      VARYNTH_FIXTURE_REUSED: 'true',
      VARYNTH_FIXTURE_DATA_DIR: resolve(directory, 'first'),
    };
    backend = new BackendProcess(
      resolve('apps/desktop/src/main/BackendProcess.fixture.mjs'),
      environment,
      vi.fn(),
    );
    await backend.start();
    environment['VARYNTH_FIXTURE_ORIGIN'] = 'http://127.0.0.1:4181';
    environment['VARYNTH_FIXTURE_DATA_DIR'] = resolve(directory, 'renewed');
    await backend.renewAdmission();
    const projectId = randomUUID();
    await backend.bindProjectFolder(projectId, 2, '/controlled/repository');
    expect(bindProjectFolder).toHaveBeenCalledExactlyOnceWith(
      'http://127.0.0.1:4181',
      resolve(directory, 'renewed'),
      projectId,
      2,
      '/controlled/repository',
    );
  });
});
