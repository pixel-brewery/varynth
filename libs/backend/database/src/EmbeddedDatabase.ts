// #region Imports
import { PGlite } from '@electric-sql/pglite';
import type { PrismaPg } from '@prisma/adapter-pg';
import { randomUUID } from 'node:crypto';
import { lstat, mkdir, open, readFile, realpath, rm } from 'node:fs/promises';
import { basename, dirname, isAbsolute, join } from 'node:path';
import { applyEmbeddedMigrations } from './applyEmbeddedMigrations.js';
import { createEmbeddedDatabaseAdapter } from './createEmbeddedDatabaseAdapter.js';
import { EmbeddedDatabaseError } from './EmbeddedDatabaseError.js';
import type { IEmbeddedDatabaseOptions } from './IEmbeddedDatabaseOptions.js';
// #endregion

/**
 * Owns one persistent engine, its migration admission and exclusive file claim.
 *
 * @public
 */
export class EmbeddedDatabase {
  // #region Fields
  private _closePromise: Promise<void> | undefined;
  // #endregion

  // #region Ctor
  private constructor(
    private readonly _database: PGlite,
    private readonly _adapter: PrismaPg,
    private readonly _release: () => Promise<void>,
  ) {}
  // #endregion

  // #region Properties
  /**
   * The adapter the application's one Archipel client consumes.
   *
   * @public
   * @readonly
   */
  public get adapter(): PrismaPg {
    if (this._closePromise)
      throw new EmbeddedDatabaseError(
        'DATABASE_CLOSED',
        'The local database is closing or closed.',
      );
    return this._adapter;
  }
  // #endregion

  // #region Methods
  /**
   * Opens persistent storage without adopting or resetting unknown databases.
   *
   * @param options - Absolute host-owned storage and migration paths.
   * @returns An initialized engine ready for the application's Prisma client.
   * @public
   */
  public static async open(options: IEmbeddedDatabaseOptions): Promise<EmbeddedDatabase> {
    if (!isAbsolute(options.dataDirectory) || !isAbsolute(options.migrationsDirectory)) {
      throw new EmbeddedDatabaseError(
        'DATABASE_PATH_INVALID',
        'Database and migration directories must be absolute.',
      );
    }
    await mkdir(options.dataDirectory, { recursive: true, mode: 0o700 });
    const metadata = await lstat(options.dataDirectory);
    if (!metadata.isDirectory() || metadata.isSymbolicLink()) {
      throw new EmbeddedDatabaseError(
        'DATABASE_PATH_INVALID',
        'The database must use a regular host-owned directory.',
      );
    }
    const directory = await realpath(options.dataDirectory);
    const release = await acquireClaim(directory);
    let database: PGlite | undefined;
    try {
      database = await PGlite.create(directory, { relaxedDurability: false });
      await applyEmbeddedMigrations(database, options.migrationsDirectory);
      return new EmbeddedDatabase(database, createEmbeddedDatabaseAdapter(database), release);
    } catch (cause) {
      try {
        await database?.close();
        await release();
      } catch (cleanupFailure) {
        throw new EmbeddedDatabaseError(
          'DATABASE_CLEANUP_FAILED',
          'Database startup failed and cleanup could not be confirmed.',
          new AggregateError([cause, cleanupFailure]),
        );
      }
      throw cause;
    }
  }

  /**
   * Closes the engine after the owning Nest application has disconnected Prisma.
   *
   * @returns One shared shutdown completion; failures retain the claim.
   * @public
   */
  public close(): Promise<void> {
    this._closePromise ??= (async () => {
      await this._database.close();
      await this._release();
    })();
    return this._closePromise;
  }
  // #endregion
}

/**
 * The exclusive claim file beside a database directory; its owner record names `version`, `pid` and `owner`.
 *
 * @param dataDirectory - The absolute database directory the claim protects.
 * @returns The sibling claim path.
 * @public
 */
export function databaseClaimPath(dataDirectory: string): string {
  return join(dirname(dataDirectory), `.${basename(dataDirectory)}.varynth-database.lock`);
}

async function acquireClaim(directory: string): Promise<() => Promise<void>> {
  const claimPath = databaseClaimPath(directory);
  const claim = JSON.stringify({ version: 1, pid: process.pid, owner: randomUUID() });
  let handle: Awaited<ReturnType<typeof open>>;
  try {
    handle = await open(claimPath, 'wx', 0o600);
  } catch (cause) {
    if (hasCode(cause, 'EEXIST')) {
      throw new EmbeddedDatabaseError(
        'DATABASE_IN_USE',
        'The data directory has an existing database claim. No data was changed.',
        cause,
      );
    }
    throw cause;
  }
  try {
    await handle.writeFile(claim);
  } catch (cause) {
    await handle.close();
    await rm(claimPath);
    throw cause;
  }
  await handle.close();
  return async () => {
    const current = await lstat(claimPath);
    if (
      !current.isFile() ||
      current.isSymbolicLink() ||
      (await readFile(claimPath, 'utf8')) !== claim
    ) {
      throw new EmbeddedDatabaseError(
        'DATABASE_CLAIM_CHANGED',
        'The database claim changed; its state was preserved.',
      );
    }
    await rm(claimPath);
  };
}

function hasCode(error: unknown, code: string): boolean {
  return error !== null && typeof error === 'object' && 'code' in error && error.code === code;
}
