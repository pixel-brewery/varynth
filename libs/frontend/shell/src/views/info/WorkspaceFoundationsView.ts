// #region Imports
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { BadgeComponent } from '@pixel-brewery/mosaik-elements-angular/components/badge';
import { ButtonComponent } from '@pixel-brewery/mosaik-elements-angular/components/button';
import {
  CardComponent,
  CardContentComponent,
  CardHeaderComponent,
} from '@pixel-brewery/mosaik-elements-angular/components/card';
import { CheckboxComponent } from '@pixel-brewery/mosaik-elements-angular/components/check-box';
import { ColorSwatchComponent } from '@pixel-brewery/mosaik-elements-angular/components/color-swatch';
import { DividerComponent } from '@pixel-brewery/mosaik-elements-angular/components/divider';
import { MessageComponent } from '@pixel-brewery/mosaik-elements-angular/components/message';
import { TextBoxComponent } from '@pixel-brewery/mosaik-elements-angular/components/text-box';
import { FormFieldDirective } from '@pixel-brewery/mosaik-elements-angular/runtime';
import { provideViewPresenter, View } from '@pixel-brewery/presenter-angular';
import { WorkspaceFoundationsPresenter } from '../../presenters/info/WorkspaceFoundationsPresenter';
// #endregion

@Component({
  selector: 'varynth-workspace-foundations',
  imports: [
    BadgeComponent,
    ButtonComponent,
    CardComponent,
    CardHeaderComponent,
    CardContentComponent,
    CheckboxComponent,
    ColorSwatchComponent,
    DividerComponent,
    MessageComponent,
    TextBoxComponent,
    FormFieldDirective,
  ],
  providers: [provideViewPresenter(WorkspaceFoundationsPresenter)],
  templateUrl: './WorkspaceFoundationsView.html',
  styleUrl: './WorkspaceFoundationsView.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class WorkspaceFoundationsView extends View<WorkspaceFoundationsPresenter> {}
