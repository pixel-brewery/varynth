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
import { TextBoxComponent } from '@pixel-brewery/mosaik-elements-angular/components/text-box';
import { FormFieldDirective } from '@pixel-brewery/mosaik-elements-angular/runtime';
import { provideViewPresenter, View } from '@pixel-brewery/presenter-angular';
import { WorkspaceSettingsPresenter } from '../../presenters/info/WorkspaceSettingsPresenter';
import { WorkspaceUpdatesView } from './WorkspaceUpdatesView';
// #endregion

@Component({
  selector: 'varynth-workspace-settings',
  imports: [
    BadgeComponent,
    ButtonComponent,
    CardComponent,
    CardHeaderComponent,
    CardContentComponent,
    CardActionsComponent,
    MessageComponent,
    TextBoxComponent,
    FormFieldDirective,
    WorkspaceUpdatesView,
  ],
  providers: [provideViewPresenter(WorkspaceSettingsPresenter)],
  templateUrl: './WorkspaceSettingsView.html',
  styleUrl: './WorkspaceSettingsView.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class WorkspaceSettingsView extends View<WorkspaceSettingsPresenter> {}
