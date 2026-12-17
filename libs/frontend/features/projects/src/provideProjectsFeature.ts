import type { Provider } from '@angular/core';
import { provideProjectsApiClient } from './api/services/ProjectsApiClient';
import { ProjectFiles } from './lib/browser/ProjectFiles';
import { ProjectDraftStore } from './lib/state/ProjectDraftStore';
import { ProjectWorkspaceStore } from './lib/state/ProjectWorkspaceStore';

/** Composes generated transport and window-local feature state at the app root. */
export function provideProjectsFeature(apiRoot: string): Provider[] {
  return [
    ...provideProjectsApiClient(apiRoot),
    ProjectFiles,
    ProjectDraftStore,
    ProjectWorkspaceStore,
  ];
}
