import 'reflect-metadata';
import { Test, type TestingModule } from '@nestjs/testing';
import { ConfigService } from '@pixel-brewery/archipel-platform-configuration';
import { DatabaseService, PrismaService } from '@pixel-brewery/archipel-platform-database';
import { randomUUID } from 'node:crypto';
import { mkdir, rm } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DatabaseModule } from './DatabaseModule.js';
import { EmbeddedDatabase } from './EmbeddedDatabase.js';

const migrationsDirectory = fileURLToPath(
  new URL('../../../../apps/database/prisma/migrations/', import.meta.url),
);

describe('DatabaseModule', () => {
  let directory: string;
  let engine: EmbeddedDatabase | undefined;
  let application: TestingModule | undefined;

  beforeEach(async () => {
    directory = resolve('.codex-work', 'database-tests', randomUUID());
    await mkdir(directory, { recursive: true });
  });

  afterEach(async () => {
    try {
      if (application) {
        // Archipel leaves its five-second Promise.race timeout after disconnect.
        vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
        try {
          await application.close();
        } finally {
          vi.clearAllTimers();
          vi.useRealTimers();
        }
      }
    } finally {
      application = undefined;
      await engine?.close();
      engine = undefined;
      await rm(directory, { recursive: true, force: true });
      vi.restoreAllMocks();
    }
  });

  it('aliases both public service tokens to one real Prisma connection', async () => {
    engine = await EmbeddedDatabase.open({
      dataDirectory: join(directory, 'data'),
      migrationsDirectory,
    });
    application = await Test.createTestingModule({
      imports: [DatabaseModule.forRoot({ adapter: engine.adapter })],
    })
      .useMocker((token) => (token === ConfigService ? { tryGet: () => false } : undefined))
      .compile();
    const database = application.get(DatabaseService);
    const connect = vi.spyOn(database, '$connect');

    await application.init();

    expect(application.get(PrismaService)).toBe(database);
    expect(connect).toHaveBeenCalledTimes(1);
    expect(
      await database.$queryRawUnsafe<Array<{ ready: number }>>('SELECT 1::int AS ready'),
    ).toEqual([{ ready: 1 }]);
  });

  it('rejects configuration that would bypass the client lifecycle', async () => {
    engine = await EmbeddedDatabase.open({
      dataDirectory: join(directory, 'data'),
      migrationsDirectory,
    });

    await expect(
      Test.createTestingModule({
        imports: [DatabaseModule.forRoot({ adapter: engine.adapter })],
      })
        .useMocker((token) => (token === ConfigService ? { tryGet: () => true } : undefined))
        .compile(),
    ).rejects.toThrow('DB_AUTO_CONNECTION must be false');
  });
});
