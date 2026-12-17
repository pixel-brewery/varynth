// #region Imports
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { AnchorComponent } from '@pixel-brewery/mosaik-elements-angular/components/anchor';
import { ButtonComponent } from '@pixel-brewery/mosaik-elements-angular/components/button';
import { DividerComponent } from '@pixel-brewery/mosaik-elements-angular/components/divider';
import { MessageComponent } from '@pixel-brewery/mosaik-elements-angular/components/message';
import { PasswordBoxComponent } from '@pixel-brewery/mosaik-elements-angular/components/password-box';
import { FormFieldDirective } from '@pixel-brewery/mosaik-elements-angular/runtime';
import { provideViewPresenter, View } from '@pixel-brewery/presenter-angular';
import { ConnectionNativeSignInPresenter } from '../../presenters/connections/ConnectionNativeSignInPresenter';
// #endregion

@Component({
  selector: 'varynth-connection-native-sign-in',
  imports: [
    AnchorComponent,
    ButtonComponent,
    DividerComponent,
    MessageComponent,
    PasswordBoxComponent,
    FormFieldDirective,
  ],
  providers: [provideViewPresenter(ConnectionNativeSignInPresenter)],
  templateUrl: './ConnectionNativeSignInView.html',
  styleUrl: './ConnectionNativeSignInView.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ConnectionNativeSignInView extends View<ConnectionNativeSignInPresenter> {}
