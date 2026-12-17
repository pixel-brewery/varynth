// #region Imports
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { ButtonComponent } from '@pixel-brewery/mosaik-elements-angular/components/button';
import { provideViewPresenter, View } from '@pixel-brewery/presenter-angular';
import { ProjectSectionHeaderPresenter } from '../../presenters/workspace/ProjectSectionHeaderPresenter';
import { ProjectContextSwitchView } from './ProjectContextSwitchView';
// #endregion

@Component({
  selector: 'varynth-project-section-header',
  imports: [ButtonComponent, ProjectContextSwitchView],
  providers: [provideViewPresenter(ProjectSectionHeaderPresenter)],
  templateUrl: './ProjectSectionHeaderView.html',
  styleUrl: './ProjectSectionHeaderView.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProjectSectionHeaderView extends View<ProjectSectionHeaderPresenter> {}
