// #region Imports
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { ButtonComponent } from '@pixel-brewery/mosaik-elements-angular/components/button';
import { MessageComponent } from '@pixel-brewery/mosaik-elements-angular/components/message';
import { provideViewPresenter, View } from '@pixel-brewery/presenter-angular';
import { ProjectArchivedNoticePresenter } from '../../presenters/workspace/ProjectArchivedNoticePresenter';
// #endregion

@Component({
  selector: 'varynth-project-archived-notice',
  imports: [ButtonComponent, MessageComponent],
  providers: [provideViewPresenter(ProjectArchivedNoticePresenter)],
  templateUrl: './ProjectArchivedNoticeView.html',
  styleUrl: './ProjectArchivedNoticeView.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProjectArchivedNoticeView extends View<ProjectArchivedNoticePresenter> {}
