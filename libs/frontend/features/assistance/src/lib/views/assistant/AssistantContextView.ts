// #region Imports
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { BadgeComponent } from '@pixel-brewery/mosaik-elements-angular/components/badge';
import { ButtonComponent } from '@pixel-brewery/mosaik-elements-angular/components/button';
import {
  CardComponent,
  CardContentComponent,
} from '@pixel-brewery/mosaik-elements-angular/components/card';
import { DividerComponent } from '@pixel-brewery/mosaik-elements-angular/components/divider';
import { EmptyStateComponent } from '@pixel-brewery/mosaik-elements-angular/components/empty';
import { IconComponent } from '@pixel-brewery/mosaik-elements-angular/components/icon';
import { MessageComponent } from '@pixel-brewery/mosaik-elements-angular/components/message';
import {
  SelectComponent,
  SelectItemComponent,
} from '@pixel-brewery/mosaik-elements-angular/components/select';
import { TextBoxComponent } from '@pixel-brewery/mosaik-elements-angular/components/text-box';
import { FormFieldDirective } from '@pixel-brewery/mosaik-elements-angular/runtime';
import { provideViewPresenter, View } from '@pixel-brewery/presenter-angular';
import { AssistantContextPresenter } from '../../presenters/assistant/AssistantContextPresenter';
// #endregion

@Component({
  selector: 'varynth-assistant-context',
  imports: [
    BadgeComponent,
    ButtonComponent,
    CardComponent,
    CardContentComponent,
    DividerComponent,
    EmptyStateComponent,
    IconComponent,
    MessageComponent,
    SelectComponent,
    SelectItemComponent,
    TextBoxComponent,
    FormFieldDirective,
  ],
  providers: [provideViewPresenter(AssistantContextPresenter)],
  templateUrl: './AssistantContextView.html',
  styleUrl: './AssistantContextView.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AssistantContextView extends View<AssistantContextPresenter> {}
