// #region Imports
import { createConfigKey } from '@pixel-brewery/archipel-platform-configuration';
// #endregion

/**
 * Absolute packaged migration override.
 *
 * @public
 */
export const MIGRATIONS_DIRECTORY = createConfigKey<string>('VARYNTH_MIGRATIONS_DIR');
