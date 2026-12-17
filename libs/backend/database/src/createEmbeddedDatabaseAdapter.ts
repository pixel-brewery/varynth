// #region Imports
import type { PGlite } from '@electric-sql/pglite';
import { createPgConfig } from '@electric-sql/pglite/node-postgres';
import { PrismaPg } from '@prisma/adapter-pg';
// #endregion

/**
 * Connects Prisma to the host-owned engine without a database socket.
 *
 * @param database - Open PGlite engine; the host retains its lifecycle.
 * @returns A pool that serializes all work on one protocol connection.
 * @public
 */
export function createEmbeddedDatabaseAdapter(database: PGlite): PrismaPg {
  const configuration = createPgConfig(database);
  const parse = configuration.connection.parse.bind(configuration.connection);

  // pg 8.23.1 / PrismaPg 7.10.1 supply a decoder object as query.types.
  // PGlite 0.5.15's protocol serializer accepts only OID arrays here; pg's
  // Query retains the decoder. This is the characterized Weasel composition.
  configuration.connection.parse = (message: { text: string; name?: string; types?: unknown }) =>
    parse({ ...message, types: Array.isArray(message.types) ? message.types : undefined });

  return new PrismaPg({
    ...configuration,
    max: 1,
    idleTimeoutMillis: 0,
    maxLifetimeSeconds: 0,
    connectionTimeoutMillis: 10_000,
    allowExitOnIdle: true,
  });
}
