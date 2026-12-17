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
import { DividerComponent } from '@pixel-brewery/mosaik-elements-angular/components/divider';
import { IconComponent } from '@pixel-brewery/mosaik-elements-angular/components/icon';
import { provideViewPresenter, View } from '@pixel-brewery/presenter-angular';
import { WorkspaceAccountPresenter } from '../../presenters/info/WorkspaceAccountPresenter';
// #endregion

@Component({
  selector: 'varynth-workspace-account',
  imports: [
    BadgeComponent,
    ButtonComponent,
    CardComponent,
    CardHeaderComponent,
    CardContentComponent,
    CardActionsComponent,
    DividerComponent,
    IconComponent,
  ],
  providers: [provideViewPresenter(WorkspaceAccountPresenter)],
  templateUrl: './WorkspaceAccountView.html',
  styleUrl: './WorkspaceAccountView.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class WorkspaceAccountView extends View<WorkspaceAccountPresenter> {}
