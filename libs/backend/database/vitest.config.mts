import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';
import workspaceConfig from '../../../vitest.config.mts';

export default defineConfig({
  ...workspaceConfig,
  root: fileURLToPath(new URL('../../..', import.meta.url)),
  test: {
    ...workspaceConfig.test,
    name: 'backend-database',
    environment: 'node',
    include: ['libs/backend/database/src/**/*.spec.ts'],
    fileParallelism: false,
    maxWorkers: 1,
    testTimeout: 45_000,
    hookTimeout: 45_000,
  },
});
