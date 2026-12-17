// #region Imports
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { BadgeComponent } from '@pixel-brewery/mosaik-elements-angular/components/badge';
import { ButtonComponent } from '@pixel-brewery/mosaik-elements-angular/components/button';
import { provideViewPresenter, View } from '@pixel-brewery/presenter-angular';
import { ConnectionListPresenter } from '../../presenters/connections/ConnectionListPresenter';
// #endregion

@Component({
  selector: 'varynth-connection-list',
  imports: [BadgeComponent, ButtonComponent],
  providers: [provideViewPresenter(ConnectionListPresenter)],
  templateUrl: './ConnectionListView.html',
  styleUrl: './ConnectionListView.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ConnectionListView extends View<ConnectionListPresenter> {}
