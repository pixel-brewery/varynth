// #region Imports
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { ProgressRingComponent } from '@pixel-brewery/mosaik-elements-angular/components/progress-ring';
import {
  SegmentComponent,
  SegmentItemComponent,
} from '@pixel-brewery/mosaik-elements-angular/components/segment';
import { provideViewPresenter, View } from '@pixel-brewery/presenter-angular';
import { ProjectContextSwitchPresenter } from '../../presenters/workspace/ProjectContextSwitchPresenter';
// #endregion

@Component({
  selector: 'varynth-project-context-switch',
  imports: [SegmentComponent, SegmentItemComponent, ProgressRingComponent],
  providers: [provideViewPresenter(ProjectContextSwitchPresenter)],
  templateUrl: './ProjectContextSwitchView.html',
  styleUrl: './ProjectContextSwitchView.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProjectContextSwitchView extends View<ProjectContextSwitchPresenter> {}
