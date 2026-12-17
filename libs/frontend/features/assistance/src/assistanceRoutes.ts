import type { Routes } from '@angular/router';

export const assistanceRoutes: Routes = [
  {
    path: 'connections',
    loadComponent: () =>
      import('./lib/views/ConnectionsView').then((module) => module.ConnectionsView),
  },
  {
    path: 'assistant',
    loadComponent: () => import('./lib/views/AssistantView').then((module) => module.AssistantView),
  },
];
