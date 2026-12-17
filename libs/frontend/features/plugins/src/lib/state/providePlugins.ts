// #region Imports
import type { Provider } from '@angular/core';
import { PluginCatalog } from './PluginCatalog';
import { PluginPackageInspection } from './PluginPackageInspection';
import { PluginRun } from './PluginRun';
// #endregion

/** Scopes the plugin catalog, package inspection and execution state to one Plugins page. */
export function providePlugins(): Provider[] {
  return [PluginCatalog, PluginPackageInspection, PluginRun];
}
