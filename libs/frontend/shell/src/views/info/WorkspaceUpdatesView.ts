// #region Imports
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { BadgeComponent } from '@pixel-brewery/mosaik-elements-angular/components/badge';
import { ButtonComponent } from '@pixel-brewery/mosaik-elements-angular/components/button';
import {
  CardActionsComponent,
  CardComponent,
  CardContentComponent,
  CardHeaderComponent,
} from '@pixel-brewery/mosaik-elements-angular/components/card';
import { MessageComponent } from '@pixel-brewery/mosaik-elements-angular/components/message';
import {
  SegmentComponent,
  SegmentItemComponent,
} from '@pixel-brewery/mosaik-elements-angular/components/segment';
import { provideViewPresenter, View } from '@pixel-brewery/presenter-angular';
import { WorkspaceUpdatesPresenter } from '../../presenters/info/WorkspaceUpdatesPresenter';
// #endregion

@Component({
  selector: 'varynth-workspace-updates',
  imports: [
    BadgeComponent,
    ButtonComponent,
    CardComponent,
    CardHeaderComponent,
    CardContentComponent,
    CardActionsComponent,
    MessageComponent,
    SegmentComponent,
    SegmentItemComponent,
  ],
  providers: [provideViewPresenter(WorkspaceUpdatesPresenter)],
  templateUrl: './WorkspaceUpdatesView.html',
  styleUrl: './WorkspaceUpdatesView.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class WorkspaceUpdatesView extends View<WorkspaceUpdatesPresenter> {}
