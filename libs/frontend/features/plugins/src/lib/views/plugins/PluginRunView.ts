// #region Imports
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { ButtonComponent } from '@pixel-brewery/mosaik-elements-angular/components/button';
import { BusyStateComponent } from '@pixel-brewery/mosaik-elements-angular/components/busy';
import {
  CardComponent,
  CardContentComponent,
} from '@pixel-brewery/mosaik-elements-angular/components/card';
import { DividerComponent } from '@pixel-brewery/mosaik-elements-angular/components/divider';
import { EmptyStateComponent } from '@pixel-brewery/mosaik-elements-angular/components/empty';
import { ErrorStateComponent } from '@pixel-brewery/mosaik-elements-angular/components/error-state';
import { FileBoxComponent } from '@pixel-brewery/mosaik-elements-angular/components/file-box';
import { MessageComponent } from '@pixel-brewery/mosaik-elements-angular/components/message';
import {
  SelectComponent,
  SelectItemComponent,
} from '@pixel-brewery/mosaik-elements-angular/components/select';
import { FormFieldDirective } from '@pixel-brewery/mosaik-elements-angular/runtime';
import { provideViewPresenter, View } from '@pixel-brewery/presenter-angular';
import { PluginRunPresenter } from '../../presenters/plugins/PluginRunPresenter';
// #endregion

@Component({
  selector: 'varynth-plugin-run',
  imports: [
    ButtonComponent,
    BusyStateComponent,
    CardComponent,
    CardContentComponent,
    DividerComponent,
    EmptyStateComponent,
    ErrorStateComponent,
    FileBoxComponent,
    MessageComponent,
    SelectComponent,
    SelectItemComponent,
    FormFieldDirective,
  ],
  providers: [provideViewPresenter(PluginRunPresenter)],
  templateUrl: './PluginRunView.html',
  styleUrl: './PluginRunView.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PluginRunView extends View<PluginRunPresenter> {}
