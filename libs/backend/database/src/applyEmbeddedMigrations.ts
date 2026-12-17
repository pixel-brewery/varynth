// #region Imports
import type { PGlite } from '@electric-sql/pglite';
import { createHash } from 'node:crypto';
import { lstat, readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { EmbeddedDatabaseError } from './EmbeddedDatabaseError.js';
// #endregion

interface IMigration {
  readonly name: string;
  readonly sql: string;
  readonly sha256: string;
}

interface IStoredMigration {
  readonly position: number;
  readonly name: string;
  readonly sha256: string;
}

/**
 * Verifies an immutable migration prefix and applies transactional suffixes.
 *
 * @param database - Host-owned engine, before Prisma connects.
 * @param migrationsDirectory - Canonical migration directory.
 * @returns Completion after every accepted migration has committed.
 * @public
 */
export async function applyEmbeddedMigrations(
  database: PGlite,
  migrationsDirectory: string,
): Promise<void> {
  const migrations = await readMigrations(migrationsDirectory);
  const ledger = await database.query<{ name: string | null }>(
    "SELECT to_regclass('public._varynth_migrations')::text AS name",
  );

  if (ledger.rows[0]?.name === null) {
    const tables = await database.query(
      "SELECT tablename FROM pg_catalog.pg_tables WHERE schemaname = 'public'",
    );
    if (tables.rows.length > 0) {
      throw new EmbeddedDatabaseError(
        'DATABASE_UNOWNED',
        'Existing tables have no recognized Varynth migration history.',
      );
    }
    await database.exec(
      'CREATE TABLE "_varynth_migrations" ("position" INTEGER PRIMARY KEY, "name" TEXT UNIQUE NOT NULL, "sha256" VARCHAR(64) NOT NULL)',
    );
  }

  const stored = (
    await database.query<IStoredMigration>(
      'SELECT * FROM "_varynth_migrations" ORDER BY "position"',
    )
  ).rows;
  if (
    stored.length > migrations.length ||
    stored.some((entry, index) => {
      const expected = migrations[index];
      return (
        !expected ||
        entry.position !== index ||
        entry.name !== expected.name ||
        entry.sha256 !== expected.sha256
      );
    })
  ) {
    throw new EmbeddedDatabaseError(
      'MIGRATION_DRIFT',
      'The stored migration history does not match this application. Data was retained.',
    );
  }

  for (const [position, migration] of migrations.entries()) {
    if (position < stored.length) continue;
    try {
      await database.transaction(async (transaction) => {
        await transaction.exec(migration.sql);
        await transaction.query(
          'INSERT INTO "_varynth_migrations" ("position", "name", "sha256") VALUES ($1, $2, $3)',
          [position, migration.name, migration.sha256],
        );
      });
    } catch (cause) {
      throw new EmbeddedDatabaseError(
        'MIGRATION_FAILED',
        'A database migration failed and was rolled back.',
        cause,
      );
    }
  }
}

async function readMigrations(directory: string): Promise<readonly IMigration[]> {
  const entries = await readdir(directory, { withFileTypes: true });
  const names: string[] = [];
  for (const entry of entries) {
    if (entry.name === 'migration_lock.toml' && entry.isFile()) continue;
    if (!entry.isDirectory() || !/^\d{12,}_[a-z0-9_]+$/u.test(entry.name)) {
      throw new EmbeddedDatabaseError(
        'MIGRATIONS_INVALID',
        'The packaged migration inventory contains an unsupported entry.',
      );
    }
    names.push(entry.name);
  }
  names.sort();
  if (names.length === 0)
    throw new EmbeddedDatabaseError(
      'MIGRATIONS_INVALID',
      'The packaged migration inventory is empty.',
    );

  return Promise.all(
    names.map(async (name): Promise<IMigration> => {
      const path = join(directory, name, 'migration.sql');
      const metadata = await lstat(path);
      if (!metadata.isFile() || metadata.isSymbolicLink()) {
        throw new EmbeddedDatabaseError(
          'MIGRATIONS_INVALID',
          'A packaged migration must be a regular SQL file.',
        );
      }
      const bytes = await readFile(path);
      return {
        name,
        sql: bytes.toString('utf8'),
        sha256: createHash('sha256').update(bytes).digest('hex'),
      };
    }),
  );
}
