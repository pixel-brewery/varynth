// #region Imports
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { provideViewPresenter, View } from '@pixel-brewery/presenter-angular';
import { ThirdPartyNoticesView } from './views/info/ThirdPartyNoticesView';
import { WorkspaceAccountView } from './views/info/WorkspaceAccountView';
import { WorkspaceFoundationsView } from './views/info/WorkspaceFoundationsView';
import { WorkspaceSettingsView } from './views/info/WorkspaceSettingsView';
import { WorkspaceInfoViewPresenter } from './WorkspaceInfoViewPresenter';
// #endregion

@Component({
  selector: 'varynth-workspace-info',
  imports: [
    WorkspaceFoundationsView,
    WorkspaceSettingsView,
    WorkspaceAccountView,
    ThirdPartyNoticesView,
  ],
  providers: [provideViewPresenter(WorkspaceInfoViewPresenter)],
  templateUrl: './WorkspaceInfoView.html',
  styleUrl: './WorkspaceInfoView.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class WorkspaceInfoView extends View<WorkspaceInfoViewPresenter> {}
