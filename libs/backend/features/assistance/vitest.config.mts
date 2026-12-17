import { defineConfig } from 'vitest/config';
import workspaceConfig from '../../../../vitest.config.mts';

export default defineConfig({
  ...workspaceConfig,
  test: {
    ...workspaceConfig.test,
    name: 'backend-assistance',
    include: ['libs/backend/features/assistance/src/**/*.spec.ts'],
  },
});
