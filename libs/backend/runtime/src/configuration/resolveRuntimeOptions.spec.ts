import { resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resolveRuntimeOptions } from './resolveRuntimeOptions.js';
import { createBackendApplication } from '../createBackendApplication.js';

describe('runtime-owned startup configuration', () => {
  const hostPaths = {
    migrationsDirectory: resolve('.codex-work/configuration-fixture/migrations'),
    rendererDirectory: resolve('.codex-work/configuration-fixture/renderer'),
  };

  beforeEach(() => {
    vi.stubEnv('VARYNTH_DATA_DIR', resolve('.codex-work/configuration-fixture/data'));
    vi.stubEnv('VARYNTH_PORT', undefined);
    vi.stubEnv('VARYNTH_MIGRATIONS_DIR', undefined);
    vi.stubEnv('VARYNTH_RENDERER_DIR', undefined);
  });
  afterEach(() => vi.unstubAllEnvs());

  it('uses host-supplied packaged defaults and the actual reusable application factory', () => {
    expect(resolveRuntimeOptions(hostPaths)).toMatchObject({
      ...hostPaths,
      port: 4180,
      createApplication: createBackendApplication,
    });
  });

  it('honors explicit absolute overrides and allows an ephemeral verification listener', () => {
    const migrationsDirectory = resolve('.codex-work/override/migrations');
    const rendererDirectory = resolve('.codex-work/override/renderer');
    vi.stubEnv('VARYNTH_PORT', '0');
    vi.stubEnv('VARYNTH_MIGRATIONS_DIR', migrationsDirectory);
    vi.stubEnv('VARYNTH_RENDERER_DIR', rendererDirectory);
    expect(resolveRuntimeOptions(hostPaths)).toMatchObject({
      port: 0,
      migrationsDirectory,
      rendererDirectory,
    });
  });

  it.each(['65536', '-1', '1.5', 'invalid'])(
    'rejects invalid port %j before application construction',
    (port) => {
      vi.stubEnv('VARYNTH_PORT', port);
      expect(() => resolveRuntimeOptions(hostPaths)).toThrow(
        expect.objectContaining({ code: 'RUNTIME_PORT_INVALID' }),
      );
    },
  );

  it('rejects relative packaged defaults instead of resolving them against a checkout', () => {
    expect(() =>
      resolveRuntimeOptions({ ...hostPaths, migrationsDirectory: 'relative/migrations' }),
    ).toThrow(expect.objectContaining({ code: 'RUNTIME_PATH_INVALID' }));
  });
});
