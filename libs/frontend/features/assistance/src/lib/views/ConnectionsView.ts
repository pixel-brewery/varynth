// #region Imports
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { ButtonComponent } from '@pixel-brewery/mosaik-elements-angular/components/button';
import { MessageComponent } from '@pixel-brewery/mosaik-elements-angular/components/message';
import { BusyStateComponent } from '@pixel-brewery/mosaik-elements-angular/components/busy';
import { EmptyStateComponent } from '@pixel-brewery/mosaik-elements-angular/components/empty';
import { provideViewPresenter, View } from '@pixel-brewery/presenter-angular';
import { ConnectionsPresenter } from '../presenters/ConnectionsPresenter';
import { ConnectionsSession } from '../state/ConnectionsSession';
import { ConnectionDetailView } from './connections/ConnectionDetailView';
import { ConnectionListView } from './connections/ConnectionListView';
// #endregion

@Component({
  selector: 'varynth-connections',
  imports: [
    ButtonComponent,
    MessageComponent,
    BusyStateComponent,
    EmptyStateComponent,
    ConnectionListView,
    ConnectionDetailView,
  ],
  providers: [ConnectionsSession, provideViewPresenter(ConnectionsPresenter)],
  templateUrl: './ConnectionsView.html',
  styleUrl: './ConnectionsView.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ConnectionsView extends View<ConnectionsPresenter> {}
