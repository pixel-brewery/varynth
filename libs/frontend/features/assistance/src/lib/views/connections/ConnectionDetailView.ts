// #region Imports
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { BadgeComponent } from '@pixel-brewery/mosaik-elements-angular/components/badge';
import { ButtonComponent } from '@pixel-brewery/mosaik-elements-angular/components/button';
import {
  CardComponent,
  CardContentComponent,
  CardFooterComponent,
} from '@pixel-brewery/mosaik-elements-angular/components/card';
import { provideViewPresenter, View } from '@pixel-brewery/presenter-angular';
import { ConnectionDetailPresenter } from '../../presenters/connections/ConnectionDetailPresenter';
import { ConnectionApiKeyView } from './ConnectionApiKeyView';
import { ConnectionNativeSignInView } from './ConnectionNativeSignInView';
// #endregion

@Component({
  selector: 'varynth-connection-detail',
  imports: [
    BadgeComponent,
    ButtonComponent,
    CardComponent,
    CardContentComponent,
    CardFooterComponent,
    ConnectionApiKeyView,
    ConnectionNativeSignInView,
  ],
  providers: [provideViewPresenter(ConnectionDetailPresenter)],
  templateUrl: './ConnectionDetailView.html',
  styleUrl: './ConnectionDetailView.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ConnectionDetailView extends View<ConnectionDetailPresenter> {}
