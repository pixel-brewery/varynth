// #region Imports
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { ButtonComponent } from '@pixel-brewery/mosaik-elements-angular/components/button';
import { BusyStateComponent } from '@pixel-brewery/mosaik-elements-angular/components/busy';
import {
  CardComponent,
  CardContentComponent,
} from '@pixel-brewery/mosaik-elements-angular/components/card';
import { CheckboxComponent } from '@pixel-brewery/mosaik-elements-angular/components/check-box';
import { DividerComponent } from '@pixel-brewery/mosaik-elements-angular/components/divider';
import { FileBoxComponent } from '@pixel-brewery/mosaik-elements-angular/components/file-box';
import { FormFieldDirective } from '@pixel-brewery/mosaik-elements-angular/runtime';
import { provideViewPresenter, View } from '@pixel-brewery/presenter-angular';
import { PluginPackagePresenter } from '../../presenters/plugins/PluginPackagePresenter';
// #endregion

@Component({
  selector: 'varynth-plugin-package',
  imports: [
    ButtonComponent,
    BusyStateComponent,
    CardComponent,
    CardContentComponent,
    CheckboxComponent,
    DividerComponent,
    FileBoxComponent,
    FormFieldDirective,
  ],
  providers: [provideViewPresenter(PluginPackagePresenter)],
  templateUrl: './PluginPackageView.html',
  styleUrl: './PluginPackageView.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PluginPackageView extends View<PluginPackagePresenter> {}
