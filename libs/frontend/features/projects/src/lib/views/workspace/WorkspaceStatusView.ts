// #region Imports
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { MessageComponent } from '@pixel-brewery/mosaik-elements-angular/components/message';
import { provideViewPresenter, View } from '@pixel-brewery/presenter-angular';
import { WorkspaceStatusPresenter } from '../../presenters/workspace/WorkspaceStatusPresenter';
// #endregion

@Component({
  selector: 'varynth-workspace-status',
  imports: [MessageComponent],
  providers: [provideViewPresenter(WorkspaceStatusPresenter)],
  templateUrl: './WorkspaceStatusView.html',
  styleUrl: './WorkspaceStatusView.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class WorkspaceStatusView extends View<WorkspaceStatusPresenter> {}
