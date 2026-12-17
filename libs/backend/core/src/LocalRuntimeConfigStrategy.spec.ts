import { ConfigService } from '@pixel-brewery/archipel-platform-configuration';
import { DB_AUTO_CONNECTION } from '@pixel-brewery/archipel-platform-database';
import { describe, expect, it, vi } from 'vitest';
import { LocalRuntimeConfigStrategy } from './LocalRuntimeConfigStrategy.js';

describe('LocalRuntimeConfigStrategy', () => {
  it('enables the real Archipel client lifecycle even when a string environment override requests otherwise', () => {
    vi.stubEnv(DB_AUTO_CONNECTION.key, 'true');
    try {
      const configuration = new ConfigService(new LocalRuntimeConfigStrategy(), {});
      configuration.initialize();
      expect(configuration.tryGet<boolean>(DB_AUTO_CONNECTION.key, true)).toBe(false);
      expect(configuration.get<boolean>(DB_AUTO_CONNECTION.key)).toBe(false);
    } finally {
      vi.unstubAllEnvs();
    }
  });
});
