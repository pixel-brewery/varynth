# Database schema

This owner contains the canonical PostgreSQL Prisma models and ordered SQL
migrations. The local application executes them against its embedded PGlite
engine; it requires no PostgreSQL service or application account.

`yarn nx run varynth-database:generate` produces both the ESM model/type
projection in `libs/backend/database/src/.generated` and the default
`@prisma/client` projection consumed by Archipel. Generated files are not source.
Generation and validation do not connect to a database. This project intentionally
provides no reset, development migration, seed or external deployment command.

Projects begin at revision 1. The project feature must create the initial revision
with the project, then insert each immutable revision and compare-and-swap its
head in one transaction. Snapshots are JSON; the feature owns the versioned DTCG
document and resolver contract. Original imports and assets retain their bytes and
server-computed SHA-256. Reference checks and immutability belong to application
policy; foreign keys retain project ownership and prevent accidental deletion.

Never rewrite an applied migration. Add a reviewed suffix migration instead.
Embedded startup compares the full stored prefix and checksums before applying
new suffixes. Newer, modified or unrecognized histories fail while retaining data.
