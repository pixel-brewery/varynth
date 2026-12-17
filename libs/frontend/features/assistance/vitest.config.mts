import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';
import workspaceConfig from '../../../../vitest.config.mts';

export default defineConfig({
  ...workspaceConfig,
  root: fileURLToPath(new URL('../../../..', import.meta.url)),
  test: {
    ...workspaceConfig.test,
    name: 'frontend-assistance',
    environment: 'node',
    include: ['libs/frontend/features/assistance/src/**/*.spec.ts'],
  },
});
