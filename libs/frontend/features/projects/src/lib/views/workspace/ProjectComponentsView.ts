// #region Imports
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { BadgeComponent } from '@pixel-brewery/mosaik-elements-angular/components/badge';
import { EmptyStateComponent } from '@pixel-brewery/mosaik-elements-angular/components/empty';
import {
  MenuComponent,
  MenuItemComponent,
} from '@pixel-brewery/mosaik-elements-angular/components/menu';
import { provideViewPresenter, View } from '@pixel-brewery/presenter-angular';
import { ProjectComponentsPresenter } from '../../presenters/workspace/ProjectComponentsPresenter';
import { ComponentDetailView } from './ComponentDetailView';
// #endregion

@Component({
  selector: 'varynth-project-components',
  imports: [
    BadgeComponent,
    EmptyStateComponent,
    MenuComponent,
    MenuItemComponent,
    ComponentDetailView,
  ],
  providers: [provideViewPresenter(ProjectComponentsPresenter)],
  templateUrl: './ProjectComponentsView.html',
  styleUrl: './ProjectComponentsView.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProjectComponentsView extends View<ProjectComponentsPresenter> {}
