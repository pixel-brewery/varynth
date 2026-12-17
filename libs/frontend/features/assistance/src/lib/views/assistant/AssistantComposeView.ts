// #region Imports
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { BadgeComponent } from '@pixel-brewery/mosaik-elements-angular/components/badge';
import { ButtonComponent } from '@pixel-brewery/mosaik-elements-angular/components/button';
import {
  CardComponent,
  CardContentComponent,
  CardFooterComponent,
} from '@pixel-brewery/mosaik-elements-angular/components/card';
import { ExpanderComponent } from '@pixel-brewery/mosaik-elements-angular/components/expander';
import { IconComponent } from '@pixel-brewery/mosaik-elements-angular/components/icon';
import { TextBoxComponent } from '@pixel-brewery/mosaik-elements-angular/components/text-box';
import { FormFieldDirective } from '@pixel-brewery/mosaik-elements-angular/runtime';
import { provideViewPresenter, View } from '@pixel-brewery/presenter-angular';
import { AssistantComposePresenter } from '../../presenters/assistant/AssistantComposePresenter';
// #endregion

@Component({
  selector: 'varynth-assistant-compose',
  imports: [
    BadgeComponent,
    ButtonComponent,
    CardComponent,
    CardContentComponent,
    CardFooterComponent,
    ExpanderComponent,
    IconComponent,
    TextBoxComponent,
    FormFieldDirective,
  ],
  providers: [provideViewPresenter(AssistantComposePresenter)],
  templateUrl: './AssistantComposeView.html',
  styleUrl: './AssistantComposeView.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AssistantComposeView extends View<AssistantComposePresenter> {}
