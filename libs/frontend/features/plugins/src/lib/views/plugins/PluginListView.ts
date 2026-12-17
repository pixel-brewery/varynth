// #region Imports
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { BadgeComponent } from '@pixel-brewery/mosaik-elements-angular/components/badge';
import { ButtonComponent } from '@pixel-brewery/mosaik-elements-angular/components/button';
import { BusyStateComponent } from '@pixel-brewery/mosaik-elements-angular/components/busy';
import {
  CardComponent,
  CardContentComponent,
  CardFooterComponent,
} from '@pixel-brewery/mosaik-elements-angular/components/card';
import { EmptyStateComponent } from '@pixel-brewery/mosaik-elements-angular/components/empty';
import { ErrorStateComponent } from '@pixel-brewery/mosaik-elements-angular/components/error-state';
import { ExpanderComponent } from '@pixel-brewery/mosaik-elements-angular/components/expander';
import { IconComponent } from '@pixel-brewery/mosaik-elements-angular/components/icon';
import { provideViewPresenter, View } from '@pixel-brewery/presenter-angular';
import { PluginListPresenter } from '../../presenters/plugins/PluginListPresenter';
// #endregion

@Component({
  selector: 'varynth-plugin-list',
  imports: [
    BadgeComponent,
    ButtonComponent,
    BusyStateComponent,
    CardComponent,
    CardContentComponent,
    CardFooterComponent,
    EmptyStateComponent,
    ErrorStateComponent,
    ExpanderComponent,
    IconComponent,
  ],
  providers: [provideViewPresenter(PluginListPresenter)],
  templateUrl: './PluginListView.html',
  styleUrl: './PluginListView.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PluginListView extends View<PluginListPresenter> {}
