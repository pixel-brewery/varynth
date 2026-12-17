import type { Provider } from '@angular/core';
import { provideAssistanceApiClient } from './api/services/AssistanceApiClient';
import { AssistanceConnectionsStore } from './lib/state/AssistanceConnectionsStore';
import { AssistantDraftStore } from './lib/state/AssistantDraftStore';

/** Composition root supplies the same authenticated local API origin as the project feature. */
export function provideAssistanceFeature(apiRoot: string): Provider[] {
  return [...provideAssistanceApiClient(apiRoot), AssistanceConnectionsStore, AssistantDraftStore];
}
