// #region Imports
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { BadgeComponent } from '@pixel-brewery/mosaik-elements-angular/components/badge';
import { ButtonComponent } from '@pixel-brewery/mosaik-elements-angular/components/button';
import { BusyStateComponent } from '@pixel-brewery/mosaik-elements-angular/components/busy';
import {
  CardComponent,
  CardContentComponent,
} from '@pixel-brewery/mosaik-elements-angular/components/card';
import { DividerComponent } from '@pixel-brewery/mosaik-elements-angular/components/divider';
import { MessageComponent } from '@pixel-brewery/mosaik-elements-angular/components/message';
import {
  StepperComponent,
  StepperItemComponent,
} from '@pixel-brewery/mosaik-elements-angular/components/stepper';
import { ValueTextPipe } from '@varynth/frontend-core';
import { provideViewPresenter, View } from '@pixel-brewery/presenter-angular';
import { AssistantResultPresenter } from '../../presenters/assistant/AssistantResultPresenter';
// #endregion

@Component({
  selector: 'varynth-assistant-result',
  imports: [
    BadgeComponent,
    ButtonComponent,
    BusyStateComponent,
    CardComponent,
    CardContentComponent,
    DividerComponent,
    MessageComponent,
    StepperComponent,
    StepperItemComponent,
    ValueTextPipe,
  ],
  providers: [provideViewPresenter(AssistantResultPresenter)],
  templateUrl: './AssistantResultView.html',
  styleUrl: './AssistantResultView.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AssistantResultView extends View<AssistantResultPresenter> {}
