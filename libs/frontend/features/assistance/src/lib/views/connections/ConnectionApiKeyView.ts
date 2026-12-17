// #region Imports
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { ButtonComponent } from '@pixel-brewery/mosaik-elements-angular/components/button';
import { PasswordBoxComponent } from '@pixel-brewery/mosaik-elements-angular/components/password-box';
import { FormFieldDirective } from '@pixel-brewery/mosaik-elements-angular/runtime';
import { provideViewPresenter, View } from '@pixel-brewery/presenter-angular';
import { ConnectionApiKeyPresenter } from '../../presenters/connections/ConnectionApiKeyPresenter';
// #endregion

@Component({
  selector: 'varynth-connection-api-key',
  imports: [ButtonComponent, PasswordBoxComponent, FormFieldDirective],
  providers: [provideViewPresenter(ConnectionApiKeyPresenter)],
  templateUrl: './ConnectionApiKeyView.html',
  styleUrl: './ConnectionApiKeyView.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ConnectionApiKeyView extends View<ConnectionApiKeyPresenter> {}
