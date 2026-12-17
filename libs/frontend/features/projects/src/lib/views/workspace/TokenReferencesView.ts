// #region Imports
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { ButtonComponent } from '@pixel-brewery/mosaik-elements-angular/components/button';
import { ExpanderComponent } from '@pixel-brewery/mosaik-elements-angular/components/expander';
import { provideViewPresenter, View } from '@pixel-brewery/presenter-angular';
import { ValueTextPipe } from '@varynth/frontend-core';
import { TokenReferencesPresenter } from '../../presenters/workspace/TokenReferencesPresenter';
// #endregion

@Component({
  selector: 'varynth-token-references',
  imports: [ButtonComponent, ExpanderComponent, ValueTextPipe],
  providers: [provideViewPresenter(TokenReferencesPresenter)],
  templateUrl: './TokenReferencesView.html',
  styleUrl: './TokenReferencesView.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TokenReferencesView extends View<TokenReferencesPresenter> {}
