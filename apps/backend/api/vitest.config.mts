import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';
import workspaceConfig from '../../../vitest.config.mts';

export default defineConfig({
  ...workspaceConfig,
  root: fileURLToPath(new URL('../../..', import.meta.url)),
  test: {
    ...workspaceConfig.test,
    name: 'varynth-api',
    environment: 'node',
    include: [
      'apps/backend/api/src/**/*.spec.ts',
      'libs/backend/core/src/**/*.spec.ts',
      'libs/backend/runtime/src/**/*.spec.ts',
    ],
    fileParallelism: false,
    maxWorkers: 1,
    testTimeout: 45_000,
    hookTimeout: 45_000,
  },
});
