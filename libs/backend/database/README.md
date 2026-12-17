# Local database runtime

`EmbeddedDatabase.open({ dataDirectory, migrationsDirectory })` opens the one
persistent PGlite engine, verifies its migration ledger and returns its public
PrismaPg adapter. Pass that adapter to `DatabaseModule.forRoot({ adapter })`.
The composing configuration service must supply `DB_AUTO_CONNECTION=false`:
the consumed Archipel version otherwise skips connection and disconnection.

The module constructs one public Archipel `DatabaseService` and aliases
`PrismaService` to it. Its repositories and query factories remain Archipel-owned.
The two generated Prisma projections come from `apps/database`; no generated
client is copied into the frontend.

Shutdown order is Nest/Prisma first, then `embedded.close()`. The resource retains
an exclusive sibling claim for its data directory. A second process, unknown or
stale claim fails without takeover or reset. Clean shutdown releases only the
matching claim; failed cleanup retains evidence for explicit recovery. The shared
runtime owns application/browser/desktop attachment and user-visible recovery.

The adapter is characterized for PGlite 0.5.15, pg 8.23.1 and PrismaPg 7.10.1,
including pg's decoder-object compatibility adjustment and a one-client pool.
These sources do not establish packaged OS execution or engine-major upgrades.

The co-located specs exercise owned local engines and task-owned files below
`.codex-work`; they never connect to an external PostgreSQL database.
