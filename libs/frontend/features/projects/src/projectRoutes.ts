import type { Routes } from '@angular/router';
import { ProjectCatalogView } from './lib/views/ProjectCatalogView';
import { ProjectWorkspaceView } from './lib/views/ProjectWorkspaceView';

export const projectRoutes: Routes = [
  { path: 'projects', component: ProjectCatalogView },
  { path: 'projects/new', component: ProjectCatalogView, data: { create: true } },
  { path: 'projects/:id', pathMatch: 'full', redirectTo: 'projects/:id/overview' },
  { path: 'projects/:id/:section', component: ProjectWorkspaceView },
];
