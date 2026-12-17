import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';
import workspaceConfig from '../../vitest.config.mts';
export default defineConfig({
  ...workspaceConfig,
  root: fileURLToPath(new URL('../..', import.meta.url)),
  test: {
    ...workspaceConfig.test,
    name: 'varynth-desktop',
    environment: 'node',
    include: ['apps/desktop/src/**/*.spec.ts'],
    testTimeout: 30_000,
  },
});
