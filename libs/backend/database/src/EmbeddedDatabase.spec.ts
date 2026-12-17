import { PrismaClient } from '@prisma/client';
import { createHash, randomUUID } from 'node:crypto';
import { mkdir, rm } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { EmbeddedDatabase } from './EmbeddedDatabase.js';

const migrationsDirectory = fileURLToPath(
  new URL('../../../../apps/database/prisma/migrations/', import.meta.url),
);

describe('EmbeddedDatabase', () => {
  let directory: string;
  const opened: Array<{ readonly engine: EmbeddedDatabase; readonly client: PrismaClient }> = [];

  beforeEach(async () => {
    directory = resolve('.codex-work', 'database-tests', randomUUID());
    await mkdir(directory, { recursive: true });
  });

  afterEach(async () => {
    try {
      for (const resource of opened.splice(0).reverse()) {
        await resource.client.$disconnect();
        await resource.engine.close();
      }
    } finally {
      await rm(directory, { recursive: true, force: true });
    }
  });

  async function openDatabase(): Promise<{
    readonly engine: EmbeddedDatabase;
    readonly client: PrismaClient;
  }> {
    const engine = await EmbeddedDatabase.open({
      dataDirectory: join(directory, 'data'),
      migrationsDirectory,
    });
    const client = new PrismaClient({ adapter: engine.adapter });
    const resource = { engine, client };
    opened.push(resource);
    await client.$connect();
    return resource;
  }

  it('preserves revision snapshots and exact imported bytes across an engine reopen', async () => {
    const first = await openDatabase();
    const bytes = new Uint8Array([0, 255, 32, 128]);
    const sha256 = createHash('sha256').update(bytes).digest('hex');
    const snapshot = { fixture: 'database persistence', nested: { modes: ['light', 'dark'] } };
    const project = await first.client.project.create({
      data: {
        name: 'Persistence fixture',
        namespace: 'fixture',
        revisions: { create: { number: 1, message: 'Initial fixture', snapshot } },
        originalImports: {
          create: {
            name: 'tokens.json',
            mediaType: 'application/json',
            profile: 'fixture',
            sha256,
            bytes,
          },
        },
        assets: {
          create: { name: 'asset.bin', mediaType: 'application/octet-stream', sha256, bytes },
        },
      },
    });
    await first.client.$disconnect();
    await first.engine.close();

    const second = await openDatabase();
    const restored = await second.client.project.findUniqueOrThrow({
      where: { id: project.id },
      include: { revisions: true, originalImports: true, assets: true },
    });

    expect(restored.currentRevision).toBe(1);
    expect(restored.revisions.map((revision) => revision.snapshot)).toEqual([snapshot]);
    expect(restored.originalImports[0]?.bytes).toEqual(bytes);
    expect(restored.assets[0]?.bytes).toEqual(bytes);
    expect(restored.originalImports[0]?.sha256).toBe(sha256);
  });

  it('rolls back a failed head advance and enforces revision uniqueness and project ownership', async () => {
    const { client } = await openDatabase();
    const project = await client.project.create({
      data: {
        name: 'Transaction fixture',
        namespace: 'fixture',
        revisions: {
          create: { number: 1, message: 'Initial fixture', snapshot: { fixture: true } },
        },
      },
    });

    await expect(
      client.$transaction(async (transaction) => {
        await transaction.project.update({
          where: { id: project.id },
          data: { currentRevision: 2 },
        });
        await transaction.revision.create({
          data: {
            projectId: project.id,
            number: 2,
            message: 'Rolled back',
            snapshot: { fixture: 'rolled back' },
          },
        });
        throw new Error('Intentional transaction rollback');
      }),
    ).rejects.toThrow('Intentional transaction rollback');

    expect(
      (await client.project.findUniqueOrThrow({ where: { id: project.id } })).currentRevision,
    ).toBe(1);
    expect(await client.revision.count({ where: { projectId: project.id } })).toBe(1);
    await expect(
      client.revision.create({
        data: { projectId: project.id, number: 1, message: 'Duplicate', snapshot: {} },
      }),
    ).rejects.toMatchObject({ code: 'P2002' });
    await expect(
      client.asset.create({
        data: {
          projectId: randomUUID(),
          name: 'orphan',
          mediaType: 'application/octet-stream',
          sha256: '0'.repeat(64),
          bytes: new Uint8Array(),
        },
      }),
    ).rejects.toMatchObject({ code: 'P2003' });
    expect(await client.project.count()).toBe(1);
  });

  it('refuses a second owner of an open data directory', async () => {
    await openDatabase();

    await expect(
      EmbeddedDatabase.open({
        dataDirectory: join(directory, 'data'),
        migrationsDirectory,
      }),
    ).rejects.toMatchObject({ code: 'DATABASE_IN_USE' });
  });
});
