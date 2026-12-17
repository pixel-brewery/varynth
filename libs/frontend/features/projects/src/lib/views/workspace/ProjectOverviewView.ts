// #region Imports
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { DatePipe } from '@angular/common';
import { BadgeComponent } from '@pixel-brewery/mosaik-elements-angular/components/badge';
import { ButtonComponent } from '@pixel-brewery/mosaik-elements-angular/components/button';
import {
  CardActionsComponent,
  CardComponent,
  CardContentComponent,
} from '@pixel-brewery/mosaik-elements-angular/components/card';
import { IconComponent } from '@pixel-brewery/mosaik-elements-angular/components/icon';
import { ProgressRingComponent } from '@pixel-brewery/mosaik-elements-angular/components/progress-ring';
import { provideViewPresenter, View } from '@pixel-brewery/presenter-angular';
import { ProjectOverviewPresenter } from '../../presenters/workspace/ProjectOverviewPresenter';
import { ProjectContextSwitchView } from './ProjectContextSwitchView';
// #endregion

@Component({
  selector: 'varynth-project-overview',
  imports: [
    BadgeComponent,
    ButtonComponent,
    CardComponent,
    CardContentComponent,
    CardActionsComponent,
    IconComponent,
    ProgressRingComponent,
    DatePipe,
    ProjectContextSwitchView,
  ],
  providers: [provideViewPresenter(ProjectOverviewPresenter)],
  templateUrl: './ProjectOverviewView.html',
  styleUrl: './ProjectOverviewView.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProjectOverviewView extends View<ProjectOverviewPresenter> {}
