// #region Imports
import { createConfigKey } from '@pixel-brewery/archipel-platform-configuration';
// #endregion

/**
 * Loopback listener port; zero selects an available port.
 *
 * @public
 */
export const PORT = createConfigKey<string>('VARYNTH_PORT');
