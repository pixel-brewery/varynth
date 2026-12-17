// #region Imports
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { ButtonComponent } from '@pixel-brewery/mosaik-elements-angular/components/button';
import { ColorPickerComponent } from '@pixel-brewery/mosaik-elements-angular/components/color-picker';
import { ColorSwatchComponent } from '@pixel-brewery/mosaik-elements-angular/components/color-swatch';
import { MessageComponent } from '@pixel-brewery/mosaik-elements-angular/components/message';
import { TextBoxComponent } from '@pixel-brewery/mosaik-elements-angular/components/text-box';
import { FormFieldDirective } from '@pixel-brewery/mosaik-elements-angular/runtime';
import { provideViewPresenter, View } from '@pixel-brewery/presenter-angular';
import { ColorCssPipe, ValueTextPipe } from '@varynth/frontend-core';
import { TokenTextPipe } from '../../formatting/TokenTextPipe';
import { TokenValueEditorPresenter } from '../../presenters/workspace/TokenValueEditorPresenter';
// #endregion

@Component({
  selector: 'varynth-token-value-editor',
  imports: [
    ButtonComponent,
    ColorPickerComponent,
    ColorSwatchComponent,
    MessageComponent,
    TextBoxComponent,
    FormFieldDirective,
    ColorCssPipe,
    ValueTextPipe,
    TokenTextPipe,
  ],
  providers: [provideViewPresenter(TokenValueEditorPresenter)],
  templateUrl: './TokenValueEditorView.html',
  styleUrl: './TokenValueEditorView.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TokenValueEditorView extends View<TokenValueEditorPresenter> {}
