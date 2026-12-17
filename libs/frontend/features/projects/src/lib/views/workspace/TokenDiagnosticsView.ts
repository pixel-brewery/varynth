// #region Imports
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { ExpanderComponent } from '@pixel-brewery/mosaik-elements-angular/components/expander';
import { MessageComponent } from '@pixel-brewery/mosaik-elements-angular/components/message';
import { provideViewPresenter, View } from '@pixel-brewery/presenter-angular';
import { TokenDiagnosticsPresenter } from '../../presenters/workspace/TokenDiagnosticsPresenter';
// #endregion

@Component({
  selector: 'varynth-token-diagnostics',
  imports: [MessageComponent, ExpanderComponent],
  providers: [provideViewPresenter(TokenDiagnosticsPresenter)],
  templateUrl: './TokenDiagnosticsView.html',
  styleUrl: './TokenDiagnosticsView.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TokenDiagnosticsView extends View<TokenDiagnosticsPresenter> {}
