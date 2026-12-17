import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';
import workspaceConfig from '../../vitest.config.mts';

export default defineConfig({
  ...workspaceConfig,
  root: fileURLToPath(new URL('../..', import.meta.url)),
  test: {
    ...workspaceConfig.test,
    name: 'figma-transfer-contract',
    environment: 'node',
    include: ['apps/figma-plugin/src/**/*.spec.ts'],
  },
});
