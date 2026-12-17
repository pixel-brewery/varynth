import { PGlite } from '@electric-sql/pglite';
import { randomUUID } from 'node:crypto';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { applyEmbeddedMigrations } from './applyEmbeddedMigrations.js';

describe('applyEmbeddedMigrations', () => {
  let directory: string;
  let database: PGlite;
  const first = {
    name: '202611050001_initial',
    sql: 'CREATE TABLE records (id INTEGER PRIMARY KEY, value TEXT NOT NULL)',
  };

  beforeEach(async () => {
    directory = resolve('.codex-work', 'database-tests', randomUUID(), 'migrations');
    await mkdir(directory, { recursive: true });
    database = await PGlite.create();
  });

  afterEach(async () => {
    try {
      await database.close();
    } finally {
      await rm(resolve(directory, '..'), { recursive: true, force: true });
    }
  });

  async function writeMigration(migration: {
    readonly name: string;
    readonly sql: string;
  }): Promise<void> {
    const target = join(directory, migration.name);
    await mkdir(target, { recursive: true });
    await writeFile(join(target, 'migration.sql'), migration.sql);
  }

  it('reuses the immutable prefix and applies an additive suffix once', async () => {
    await writeMigration(first);
    await applyEmbeddedMigrations(database, directory);
    await database.query('INSERT INTO records VALUES ($1, $2)', [1, 'retained']);
    await writeMigration({
      name: '202611050002_note',
      sql: 'ALTER TABLE records ADD COLUMN note TEXT',
    });

    await applyEmbeddedMigrations(database, directory);
    await applyEmbeddedMigrations(database, directory);

    expect((await database.query('SELECT id, value, note FROM records')).rows).toEqual([
      { id: 1, value: 'retained', note: null },
    ]);
    expect(
      (await database.query('SELECT name FROM "_varynth_migrations" ORDER BY position')).rows,
    ).toEqual([{ name: first.name }, { name: '202611050002_note' }]);
  });

  it('rejects a rewritten migration while retaining existing rows', async () => {
    await writeMigration(first);
    await applyEmbeddedMigrations(database, directory);
    await database.query('INSERT INTO records VALUES (1, $1)', ['retained']);
    await writeMigration({ ...first, sql: `${first.sql}; SELECT 1;` });

    await expect(applyEmbeddedMigrations(database, directory)).rejects.toMatchObject({
      code: 'MIGRATION_DRIFT',
    });

    expect((await database.query('SELECT value FROM records')).rows).toEqual([
      { value: 'retained' },
    ]);
  });

  it('refuses to open a history newer than the packaged migration inventory', async () => {
    const newer = { name: '202611050002_note', sql: 'ALTER TABLE records ADD COLUMN note TEXT' };
    await writeMigration(first);
    await writeMigration(newer);
    await applyEmbeddedMigrations(database, directory);
    await rm(join(directory, newer.name), { recursive: true });

    await expect(applyEmbeddedMigrations(database, directory)).rejects.toMatchObject({
      code: 'MIGRATION_DRIFT',
    });

    expect(
      (await database.query('SELECT count(*)::int AS count FROM "_varynth_migrations"')).rows[0]
        ?.count,
    ).toBe(2);
  });

  it('rolls back the complete failed migration and leaves its history unchanged', async () => {
    await writeMigration(first);
    await applyEmbeddedMigrations(database, directory);
    await writeMigration({
      name: '202611050002_broken',
      sql: 'CREATE TABLE incomplete (id INTEGER); SELECT missing_varynth_function()',
    });

    await expect(applyEmbeddedMigrations(database, directory)).rejects.toMatchObject({
      code: 'MIGRATION_FAILED',
    });

    expect(
      (await database.query("SELECT to_regclass('public.incomplete')::text AS name")).rows,
    ).toEqual([{ name: null }]);
    expect((await database.query('SELECT name FROM "_varynth_migrations"')).rows).toEqual([
      { name: first.name },
    ]);
  });

  it('does not adopt an unrelated database without a Varynth history', async () => {
    await writeMigration(first);
    await database.exec('CREATE TABLE unrelated (id INTEGER PRIMARY KEY)');

    await expect(applyEmbeddedMigrations(database, directory)).rejects.toMatchObject({
      code: 'DATABASE_UNOWNED',
    });

    expect(
      (await database.query("SELECT to_regclass('public._varynth_migrations')::text AS name")).rows,
    ).toEqual([{ name: null }]);
    expect(
      (await database.query("SELECT to_regclass('public.unrelated')::text AS name")).rows[0]?.name,
    ).toBe('unrelated');
  });
});
