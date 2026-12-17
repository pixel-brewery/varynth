// #region Imports
import { createConfigKey } from '@pixel-brewery/archipel-platform-configuration';
// #endregion

/**
 * Absolute private local data directory.
 *
 * @public
 */
export const DATA_DIRECTORY = createConfigKey<string>('VARYNTH_DATA_DIR');
