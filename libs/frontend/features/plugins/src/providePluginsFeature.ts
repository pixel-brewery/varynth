import type { Provider } from '@angular/core';
import { providePluginsApiClient } from './api/services/PluginsApiClient';
import { BrowserPluginRunner } from './lib/browser/BrowserPluginRunner';
import { PluginExecutionPort } from './lib/browser/PluginExecutionPort';
import { PluginFiles } from './lib/browser/PluginFiles';

export function providePluginsFeature(apiRoot: string): Provider[] {
  return [
    ...providePluginsApiClient(apiRoot),
    PluginFiles,
    { provide: PluginExecutionPort, useClass: BrowserPluginRunner },
  ];
}
