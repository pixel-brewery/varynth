import { fileURLToPath } from 'node:url';
import { defineConfig } from 'prisma/config';

/** Generation reads the schema only; the application owns embedded migrations. */
export default defineConfig({
  schema: fileURLToPath(new URL('./prisma', import.meta.url)),
  migrations: {
    path: fileURLToPath(new URL('./prisma/migrations', import.meta.url)),
  },
  datasource: { url: process.env['DATABASE_URL'] ?? '' },
});
