// #region Imports
import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { BadgeComponent } from '@pixel-brewery/mosaik-elements-angular/components/badge';
import { BusyStateComponent } from '@pixel-brewery/mosaik-elements-angular/components/busy';
import { ButtonComponent } from '@pixel-brewery/mosaik-elements-angular/components/button';
import {
  CardActionsComponent,
  CardComponent,
  CardContentComponent,
  CardHeaderComponent,
} from '@pixel-brewery/mosaik-elements-angular/components/card';
import { EmptyStateComponent } from '@pixel-brewery/mosaik-elements-angular/components/empty';
import { ErrorStateComponent } from '@pixel-brewery/mosaik-elements-angular/components/error-state';
import { PressButtonComponent } from '@pixel-brewery/mosaik-elements-angular/components/press-button';
import { provideViewPresenter, View } from '@pixel-brewery/presenter-angular';
import { ProjectGridPresenter } from '../../presenters/catalog/ProjectGridPresenter';
// #endregion

@Component({
  selector: 'varynth-project-grid',
  imports: [
    BadgeComponent,
    BusyStateComponent,
    ButtonComponent,
    CardComponent,
    CardHeaderComponent,
    CardContentComponent,
    CardActionsComponent,
    EmptyStateComponent,
    ErrorStateComponent,
    PressButtonComponent,
    DatePipe,
  ],
  providers: [provideViewPresenter(ProjectGridPresenter)],
  templateUrl: './ProjectGridView.html',
  styleUrl: './ProjectGridView.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProjectGridView extends View<ProjectGridPresenter> {}
