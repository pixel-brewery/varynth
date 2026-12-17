// #region Imports
import type { IConfigRegistryEntry } from '@pixel-brewery/archipel-platform-configuration';
import { DATA_DIRECTORY } from './DATA_DIRECTORY.js';
import { PORT } from './PORT.js';
import { MIGRATIONS_DIRECTORY } from './MIGRATIONS_DIRECTORY.js';
import { RENDERER_DIRECTORY } from './RENDERER_DIRECTORY.js';
// #endregion

/**
 * Public startup configuration inventory; storage and packaged defaults are host-resolved.
 *
 * @public
 */
export const LOCAL_RUNTIME_CONFIG_ENTRIES: ReadonlyArray<Omit<IConfigRegistryEntry, 'module'>> = [
  {
    key: DATA_DIRECTORY,
    required: false,
    description:
      'Absolute private local Varynth data directory; defaults to platform application data.',
  },
  {
    key: PORT,
    required: false,
    defaultValue: '4180',
    description: 'IPv4 loopback HTTP port; zero selects a free test port.',
  },
  {
    key: MIGRATIONS_DIRECTORY,
    required: false,
    description: 'Absolute host override for packaged application migrations.',
  },
  {
    key: RENDERER_DIRECTORY,
    required: false,
    description: 'Absolute host override for the built Angular renderer.',
  },
];
