// #region Imports
import { LocalHostAccess } from '@varynth/backend-core';
import { EmbeddedDatabase } from '@varynth/backend-database';
import { randomBytes, randomUUID } from 'node:crypto';
import { lstat, mkdir, open, readFile, realpath, rm } from 'node:fs/promises';
import type { AddressInfo } from 'node:net';
import { isAbsolute, join } from 'node:path';
import type { INestApplication } from '@nestjs/common';
import { z } from 'zod';
import type { ILocalRuntimeOptions } from './ILocalRuntimeOptions.js';
import type { ILocalRuntimeHandle } from './ILocalRuntimeHandle.js';
import { LocalRuntimeError } from './LocalRuntimeError.js';
import { ApplicationStartupCleanupError } from './ApplicationStartupCleanupError.js';
import { closeWithinDeadline } from './closeWithinDeadline.js';
import { recoverAbandonedClaims } from './recoverAbandonedClaims.js';
import {
  readRuntimeDescriptor,
  removeRuntimeDescriptor,
  writeRuntimeDescriptor,
  type IRuntimeDescriptor,
} from './RuntimeDescriptor.js';
// #endregion

const StatusSchema = z.strictObject({
  application: z.literal('varynth'),
  version: z.literal(1),
  instanceId: z.uuid(),
  ready: z.literal(true),
});
const LaunchSchema = z.strictObject({ launchUrl: z.string().max(256) });

/**
 * Reuses an authenticated live owner before considering a new database or listener. Claims whose
 * recorded processes have all exited are recovered; any other existing claim is preserved.
 *
 * @param options - Absolute private paths and the reusable backend factory.
 * @returns An owned runtime or an authenticated attachment that cannot stop its owner.
 * @throws A safe host error; unconfirmed cleanup preserves dependent resources and claims.
 * @public
 */
export async function startLocalRuntime(
  options: ILocalRuntimeOptions,
): Promise<ILocalRuntimeHandle> {
  validateOptions(options);
  await mkdir(options.dataDirectory, { recursive: true, mode: 0o700 });
  const metadata = await lstat(options.dataDirectory);
  if (
    !metadata.isDirectory() ||
    metadata.isSymbolicLink() ||
    (process.platform !== 'win32' &&
      ((metadata.mode & 0o077) !== 0 || metadata.uid !== process.getuid?.()))
  ) {
    throw new LocalRuntimeError(
      'RUNTIME_DIRECTORY_UNSAFE',
      'The data directory must be a private, host-owned regular directory.',
    );
  }
  const directory = await realpath(options.dataDirectory);
  const descriptorPath = join(directory, 'runtime.json');
  const existing = await readRuntimeDescriptor(descriptorPath);
  if (existing) {
    try {
      return await attach(existing, directory);
    } catch (error) {
      // An unreachable owner is replaced only after its process demonstrably exited.
      if (!(await recoverAbandonedClaims(directory))) throw error;
    }
  }

  const instanceId = randomUUID();
  const claimPath = join(directory, '.runtime.lock');
  let releaseClaim: () => Promise<void>;
  try {
    releaseClaim = await acquireStartupClaim(claimPath, instanceId);
  } catch (error) {
    // A process that died during startup leaves a claim without a descriptor.
    if (!isCode(error, 'RUNTIME_IN_USE') || !(await recoverAbandonedClaims(directory))) throw error;
    releaseClaim = await acquireStartupClaim(claimPath, instanceId);
  }
  let database: EmbeddedDatabase | undefined;
  let application: INestApplication | undefined;
  let published = false;
  // The control token stays inside this closure/descriptor, never in project contracts or logs.
  const controlToken = randomBytes(32).toString('base64url');
  const hostAccess = new LocalHostAccess(instanceId, controlToken);
  try {
    // Recheck after the process-wide claim, even though ordinary owners publish it before release.
    if (await readRuntimeDescriptor(descriptorPath))
      throw new LocalRuntimeError(
        'RUNTIME_ALREADY_STARTED',
        'Another runtime published its descriptor. Retry attaching.',
      );
    database = await EmbeddedDatabase.open({
      dataDirectory: join(directory, 'database'),
      migrationsDirectory: options.migrationsDirectory,
    });
    application = await options.createApplication({
      dataDirectory: directory,
      adapter: database.adapter,
      access: hostAccess,
      rendererDirectory: options.rendererDirectory,
    });
    await application.listen(options.port ?? 4180, '127.0.0.1');
    const address: AddressInfo | string | null = application.getHttpServer().address();
    if (!address || typeof address === 'string')
      throw new LocalRuntimeError(
        'RUNTIME_BIND_FAILED',
        'The runtime did not bind a loopback TCP listener.',
      );
    const origin = new URL(`http://127.0.0.1:${address.port}`).origin;
    hostAccess.bind(origin);
    await writeRuntimeDescriptor(descriptorPath, {
      version: 1,
      application: 'varynth',
      instanceId,
      pid: process.pid,
      origin,
      controlToken,
    });
    published = true;
    const ownedApplication = application;
    const ownedDatabase = database;
    let stopPromise: Promise<void> | undefined;
    let resolveStopped!: () => void;
    let rejectStopped!: (error: unknown) => void;
    const stopped = new Promise<void>((resolve, reject) => {
      resolveStopped = resolve;
      rejectStopped = reject;
    });
    // Hosts may observe stop() only. Keep the terminal signal usable without an unhandled rejection.
    void stopped.catch(() => undefined);
    return {
      origin,
      dataDirectory: directory,
      instanceId,
      reused: false,
      stopped,
      requestLaunchUrl: async () => hostAccess.requestLaunchUrl(),
      stop: () =>
        (stopPromise ??= (async () => {
          hostAccess.close();
          try {
            await closeWithinDeadline(() => ownedApplication.close(), 'HTTP application');
            await closeWithinDeadline(() => ownedDatabase.close(), 'embedded database');
            await removeRuntimeDescriptor(descriptorPath, instanceId);
            await releaseClaim();
            resolveStopped();
          } catch (cause) {
            // An unconfirmed Prisma shutdown cannot safely be followed by engine disposal.
            // Keep both admission claims and let the host report/recover the failed owner.
            const error = new LocalRuntimeError(
              'RUNTIME_SHUTDOWN_FAILED',
              'Runtime shutdown could not be confirmed. Remaining resources and claims were preserved.',
              cause,
            );
            rejectStopped(error);
            throw error;
          }
        })()),
    };
  } catch (cause) {
    hostAccess.close();
    if (cause instanceof ApplicationStartupCleanupError) {
      // The factory retained a partial app; its Prisma/resources may still use this engine.
      // Failed cleanup is not retried implicitly, and neither ownership claim is released.
      throw new LocalRuntimeError(
        'RUNTIME_CLEANUP_FAILED',
        'Startup failed and application cleanup could not be confirmed. The engine and claims were preserved.',
        cause,
      );
    }
    try {
      if (application) {
        const closingApplication = application;
        await closeWithinDeadline(() => closingApplication.close(), 'HTTP application');
      }
      if (database) {
        const closingDatabase = database;
        await closeWithinDeadline(() => closingDatabase.close(), 'embedded database');
      }
      if (published) await removeRuntimeDescriptor(descriptorPath, instanceId);
      await releaseClaim();
    } catch (cleanupFailure) {
      throw new LocalRuntimeError(
        'RUNTIME_CLEANUP_FAILED',
        'Startup failed and resource cleanup could not be confirmed. Claims were preserved.',
        new AggregateError([cause, cleanupFailure]),
      );
    }
    throw cause;
  }
}

async function attach(
  descriptor: IRuntimeDescriptor,
  directory: string,
): Promise<ILocalRuntimeHandle> {
  try {
    const status = StatusSchema.parse(await requestControl(descriptor, '/__host/status', 'GET'));
    if (status.instanceId !== descriptor.instanceId) throw new Error('Runtime identity mismatch.');
  } catch (cause) {
    throw new LocalRuntimeError(
      'RUNTIME_OWNER_UNAVAILABLE',
      'The recorded runtime could not be authenticated. Its descriptor and database were preserved; no stale takeover was attempted.',
      cause,
    );
  }
  return {
    origin: descriptor.origin,
    dataDirectory: directory,
    instanceId: descriptor.instanceId,
    reused: true,
    stopped: Promise.resolve(),
    stop: async () => undefined,
    requestLaunchUrl: async () => {
      const { launchUrl } = LaunchSchema.parse(
        await requestControl(descriptor, '/__host/launches', 'POST'),
      );
      const url = new URL(launchUrl);
      if (
        url.origin !== descriptor.origin ||
        url.pathname !== '/__host/launch' ||
        !/^[A-Za-z0-9_-]{43}$/.test(url.searchParams.get('token') ?? '') ||
        url.hash
      ) {
        throw new LocalRuntimeError(
          'RUNTIME_LAUNCH_INVALID',
          'The local runtime returned an invalid launch link.',
        );
      }
      return launchUrl;
    },
  };
}

async function requestControl(
  descriptor: IRuntimeDescriptor,
  path: string,
  method: 'GET' | 'POST',
): Promise<unknown> {
  const response = await fetch(`${descriptor.origin}${path}`, {
    method,
    headers: { 'X-Varynth-Host': descriptor.controlToken },
    redirect: 'error',
    signal: AbortSignal.timeout(3000),
  });
  if (!response.ok) {
    await response.body?.cancel();
    throw new Error('Local host request failed.');
  }
  const reader = response.body?.getReader();
  if (!reader) throw new Error('Local host response is empty.');
  const parts: Uint8Array[] = [];
  let size = 0;
  try {
    for (;;) {
      const chunk = await reader.read();
      if (chunk.done) break;
      size += chunk.value.byteLength;
      if (size > 4096) throw new Error('Local host response exceeds its limit.');
      parts.push(chunk.value);
    }
  } finally {
    await reader.cancel();
  }
  return JSON.parse(Buffer.concat(parts).toString('utf8'));
}

async function acquireStartupClaim(path: string, instanceId: string): Promise<() => Promise<void>> {
  const value = JSON.stringify({
    application: 'varynth',
    version: 1,
    pid: process.pid,
    instanceId,
  });
  let handle: Awaited<ReturnType<typeof open>>;
  try {
    handle = await open(path, 'wx', 0o600);
  } catch (cause) {
    throw new LocalRuntimeError(
      'RUNTIME_IN_USE',
      'A runtime startup claim already exists. No second engine was opened and no claim was removed.',
      cause,
    );
  }
  try {
    await handle.writeFile(value);
    await handle.sync();
  } finally {
    await handle.close();
  }
  return async () => {
    const metadata = await lstat(path);
    if (
      !metadata.isFile() ||
      metadata.isSymbolicLink() ||
      (await readFile(path, 'utf8')) !== value
    ) {
      throw new LocalRuntimeError(
        'RUNTIME_CLAIM_CHANGED',
        'The runtime startup claim changed; its state was preserved.',
      );
    }
    await rm(path);
  };
}

function validateOptions(options: ILocalRuntimeOptions): void {
  if (
    ![options.dataDirectory, options.migrationsDirectory, options.rendererDirectory].every(
      isAbsolute,
    )
  ) {
    throw new LocalRuntimeError(
      'RUNTIME_PATH_INVALID',
      'Runtime, renderer and migration directories must be absolute.',
    );
  }
  if (
    options.port !== undefined &&
    (!Number.isInteger(options.port) || options.port < 0 || options.port > 65535)
  ) {
    throw new LocalRuntimeError(
      'RUNTIME_PORT_INVALID',
      'The local port must be an integer from zero to 65535.',
    );
  }
}

function isCode(error: unknown, code: string): boolean {
  return error instanceof LocalRuntimeError && error.code === code;
}
