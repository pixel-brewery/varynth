// #region Imports
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { ButtonComponent } from '@pixel-brewery/mosaik-elements-angular/components/button';
import {
  CardComponent,
  CardContentComponent,
} from '@pixel-brewery/mosaik-elements-angular/components/card';
import { ColorSwatchComponent } from '@pixel-brewery/mosaik-elements-angular/components/color-swatch';
import { MessageComponent } from '@pixel-brewery/mosaik-elements-angular/components/message';
import { provideViewPresenter, View } from '@pixel-brewery/presenter-angular';
import { ColorCssPipe } from '@varynth/frontend-core';
import { TokenFontDirective } from '../../browser/TokenFontDirective';
import { TokenMotionDirective } from '../../browser/TokenMotionDirective';
import { TokenSpecimenPresenter } from '../../presenters/workspace/TokenSpecimenPresenter';
// #endregion

@Component({
  selector: 'varynth-token-specimen',
  imports: [
    ButtonComponent,
    CardComponent,
    CardContentComponent,
    ColorSwatchComponent,
    MessageComponent,
    ColorCssPipe,
    TokenFontDirective,
    TokenMotionDirective,
  ],
  providers: [provideViewPresenter(TokenSpecimenPresenter)],
  templateUrl: './TokenSpecimenView.html',
  styleUrl: './TokenSpecimenView.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TokenSpecimenView extends View<TokenSpecimenPresenter> {}
