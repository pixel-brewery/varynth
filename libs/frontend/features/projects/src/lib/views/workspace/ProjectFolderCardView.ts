// #region Imports
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { BadgeComponent } from '@pixel-brewery/mosaik-elements-angular/components/badge';
import { BusyStateComponent } from '@pixel-brewery/mosaik-elements-angular/components/busy';
import { ButtonComponent } from '@pixel-brewery/mosaik-elements-angular/components/button';
import {
  CardComponent,
  CardContentComponent,
} from '@pixel-brewery/mosaik-elements-angular/components/card';
import { MessageComponent } from '@pixel-brewery/mosaik-elements-angular/components/message';
import { provideViewPresenter, View } from '@pixel-brewery/presenter-angular';
import { ProjectFolderCardPresenter } from '../../presenters/workspace/ProjectFolderCardPresenter';
// #endregion

@Component({
  selector: 'varynth-project-folder-card',
  imports: [
    BadgeComponent,
    BusyStateComponent,
    ButtonComponent,
    CardComponent,
    CardContentComponent,
    MessageComponent,
  ],
  providers: [provideViewPresenter(ProjectFolderCardPresenter)],
  templateUrl: './ProjectFolderCardView.html',
  styleUrl: './ProjectFolderCardView.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProjectFolderCardView extends View<ProjectFolderCardPresenter> {}
