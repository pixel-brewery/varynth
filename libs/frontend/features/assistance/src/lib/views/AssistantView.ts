// #region Imports
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { ButtonComponent } from '@pixel-brewery/mosaik-elements-angular/components/button';
import { MessageComponent } from '@pixel-brewery/mosaik-elements-angular/components/message';
import { provideViewPresenter, View } from '@pixel-brewery/presenter-angular';
import { AssistantPresenter } from '../presenters/AssistantPresenter';
import { AssistantSession } from '../state/AssistantSession';
import { AssistantComposeView } from './assistant/AssistantComposeView';
import { AssistantContextView } from './assistant/AssistantContextView';
import { AssistantResultView } from './assistant/AssistantResultView';
// #endregion

@Component({
  selector: 'varynth-assistant',
  imports: [
    ButtonComponent,
    MessageComponent,
    AssistantComposeView,
    AssistantResultView,
    AssistantContextView,
  ],
  providers: [AssistantSession, provideViewPresenter(AssistantPresenter)],
  templateUrl: './AssistantView.html',
  styleUrl: './AssistantView.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AssistantView extends View<AssistantPresenter> {}
