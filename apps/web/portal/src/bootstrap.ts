import { inject, provideAppInitializer } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import { provideHttpClient, withFetch } from '@angular/common/http';
import { provideRouter, type Routes } from '@angular/router';
import { provideBrowser, withFileDownload } from '@pixel-brewery/ngpel-core/browser';
import { ThemePreferences } from '@varynth/frontend-core';
import { provideBadgeComponent } from '@pixel-brewery/mosaik-elements-angular/components/badge';
import { provideDialogs } from '@pixel-brewery/mosaik-elements-angular/cdk/overlays';
import { ShellView, WorkspaceInfoView } from '@varynth/frontend-shell';
import { provideProjectsFeature, projectRoutes } from '@varynth/frontend-projects';
import { provideAssistanceFeature, assistanceRoutes } from '@varynth/frontend-assistance';
import { providePluginsFeature, pluginRoutes } from '@varynth/frontend-plugins';
import { AppView } from './AppView';
const routes: Routes = [
  {
    path: '',
    component: ShellView,
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'projects' },
      ...projectRoutes,
      ...assistanceRoutes,
      ...pluginRoutes,
      ...(['settings', 'account', 'foundations'] as const).map((page) => ({
        path: page,
        data: { page },
        component: WorkspaceInfoView,
      })),
      { path: '**', redirectTo: 'projects' },
    ],
  },
];
export function bootstrap(): Promise<unknown> {
  const apiRoot = new URL(document.baseURI).origin;
  return bootstrapApplication(AppView, {
    providers: [
      provideHttpClient(withFetch()),
      provideRouter(routes),
      provideBrowser(withFileDownload()),
      provideBadgeComponent({ appearance: 'soft', variant: 'neutral', size: 'small' }),
      provideDialogs(),
      ...provideProjectsFeature(apiRoot),
      ...provideAssistanceFeature(apiRoot),
      ...providePluginsFeature(apiRoot),
      provideAppInitializer(() => inject(ThemePreferences).initialize()),
    ],
  });
}
