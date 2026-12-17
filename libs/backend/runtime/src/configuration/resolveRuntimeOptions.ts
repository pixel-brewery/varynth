// #region Imports
import {
  ConfigService,
  EnvironmentConfigStrategy,
} from '@pixel-brewery/archipel-platform-configuration';
import { homedir } from 'node:os';
import { isAbsolute, join } from 'node:path';
import { LocalRuntimeError } from '../LocalRuntimeError.js';
import type { ILocalRuntimeOptions } from '../ILocalRuntimeOptions.js';
import { createBackendApplication } from '../createBackendApplication.js';
import type { IRuntimeHostPaths } from './IRuntimeHostPaths.js';
import { DATA_DIRECTORY } from './DATA_DIRECTORY.js';
import { MIGRATIONS_DIRECTORY } from './MIGRATIONS_DIRECTORY.js';
import { PORT } from './PORT.js';
import { RENDERER_DIRECTORY } from './RENDERER_DIRECTORY.js';
// #endregion

/**
 * Resolves startup environment once while keeping package placement with the executable host.
 *
 * @param hostPaths - Absolute packaged defaults supplied by the launcher entry.
 * @returns Valid local-runtime options using the reusable application factory.
 * @public
 */
export function resolveRuntimeOptions(hostPaths: IRuntimeHostPaths): ILocalRuntimeOptions {
  const configuration = new ConfigService(new EnvironmentConfigStrategy(), {});
  configuration.initialize();
  const configured =
    configuration.tryGet<unknown>(DATA_DIRECTORY.key, undefined) ??
    defaultDataDirectory(configuration);
  const rawPort = configuration.tryGet<unknown>(PORT.key, undefined) ?? '4180';
  if (typeof configured !== 'string' || !isAbsolute(configured))
    throw new LocalRuntimeError(
      'RUNTIME_PATH_INVALID',
      'VARYNTH_DATA_DIR must be an absolute private directory.',
    );
  if (typeof rawPort !== 'string' || !/^\d+$/.test(rawPort) || Number(rawPort) > 65535)
    throw new LocalRuntimeError(
      'RUNTIME_PORT_INVALID',
      'VARYNTH_PORT must be an integer from zero to 65535.',
    );
  return {
    dataDirectory: configured,
    port: Number(rawPort),
    migrationsDirectory: hostDirectory(
      configuration,
      MIGRATIONS_DIRECTORY.key,
      hostPaths.migrationsDirectory,
    ),
    rendererDirectory: hostDirectory(
      configuration,
      RENDERER_DIRECTORY.key,
      hostPaths.rendererDirectory,
    ),
    createApplication: createBackendApplication,
  };
}

function defaultDataDirectory(configuration: ConfigService): string {
  if (process.platform === 'darwin')
    return join(homedir(), 'Library', 'Application Support', 'Varynth');
  if (process.platform === 'win32') {
    return join(
      optionalPlatformDirectory(configuration, 'LOCALAPPDATA', join(homedir(), 'AppData', 'Local')),
      'Varynth',
    );
  }
  return join(
    optionalPlatformDirectory(configuration, 'XDG_DATA_HOME', join(homedir(), '.local', 'share')),
    'varynth',
  );
}

function optionalPlatformDirectory(
  configuration: ConfigService,
  key: string,
  fallback: string,
): string {
  const value = configuration.tryGet<unknown>(key, undefined);
  return typeof value === 'string' && isAbsolute(value) ? value : fallback;
}

function hostDirectory(configuration: ConfigService, key: string, fallback: string): string {
  const value = configuration.tryGet<unknown>(key, undefined) ?? fallback;
  if (typeof value !== 'string' || !isAbsolute(value))
    throw new LocalRuntimeError(
      'RUNTIME_PATH_INVALID',
      `${key} must be an absolute host-owned directory.`,
    );
  return value;
}
