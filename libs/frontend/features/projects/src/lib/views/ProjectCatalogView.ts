// #region Imports
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { ButtonComponent } from '@pixel-brewery/mosaik-elements-angular/components/button';
import { DividerComponent } from '@pixel-brewery/mosaik-elements-angular/components/divider';
import { MessageComponent } from '@pixel-brewery/mosaik-elements-angular/components/message';
import { provideViewPresenter, View } from '@pixel-brewery/presenter-angular';
import { ProjectCatalogPresenter } from '../presenters/ProjectCatalogPresenter';
import { ProjectCatalogSession } from '../state/ProjectCatalogSession';
import { ProjectCatalogToolbarView } from './catalog/ProjectCatalogToolbarView';
import { ProjectCreateView } from './catalog/ProjectCreateView';
import { ProjectGridView } from './catalog/ProjectGridView';
// #endregion

@Component({
  selector: 'varynth-project-catalog',
  imports: [
    ButtonComponent,
    DividerComponent,
    MessageComponent,
    ProjectCreateView,
    ProjectCatalogToolbarView,
    ProjectGridView,
  ],
  providers: [ProjectCatalogSession, provideViewPresenter(ProjectCatalogPresenter)],
  templateUrl: './ProjectCatalogView.html',
  styleUrl: './ProjectCatalogView.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProjectCatalogView extends View<ProjectCatalogPresenter> {}
