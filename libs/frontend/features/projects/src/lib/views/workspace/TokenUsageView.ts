// #region Imports
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { ButtonComponent } from '@pixel-brewery/mosaik-elements-angular/components/button';
import { IconComponent } from '@pixel-brewery/mosaik-elements-angular/components/icon';
import { provideViewPresenter, View } from '@pixel-brewery/presenter-angular';
import { TokenUsagePresenter } from '../../presenters/workspace/TokenUsagePresenter';
// #endregion

@Component({
  selector: 'varynth-token-usage',
  imports: [ButtonComponent, IconComponent],
  providers: [provideViewPresenter(TokenUsagePresenter)],
  templateUrl: './TokenUsageView.html',
  styleUrl: './TokenUsageView.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TokenUsageView extends View<TokenUsagePresenter> {}
