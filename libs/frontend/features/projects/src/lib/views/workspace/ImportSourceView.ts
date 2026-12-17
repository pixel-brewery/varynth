// #region Imports
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { ButtonComponent } from '@pixel-brewery/mosaik-elements-angular/components/button';
import {
  CardActionsComponent,
  CardComponent,
  CardContentComponent,
} from '@pixel-brewery/mosaik-elements-angular/components/card';
import {
  ChoiceComponent,
  ChoiceGroupComponent,
} from '@pixel-brewery/mosaik-elements-angular/components/choice';
import { DividerComponent } from '@pixel-brewery/mosaik-elements-angular/components/divider';
import { FileBoxComponent } from '@pixel-brewery/mosaik-elements-angular/components/file-box';
import { IconComponent } from '@pixel-brewery/mosaik-elements-angular/components/icon';
import { provideViewPresenter, View } from '@pixel-brewery/presenter-angular';
import { ImportSourcePresenter } from '../../presenters/workspace/ImportSourcePresenter';
// #endregion

@Component({
  selector: 'varynth-import-source',
  imports: [
    ButtonComponent,
    CardComponent,
    CardContentComponent,
    CardActionsComponent,
    ChoiceComponent,
    ChoiceGroupComponent,
    DividerComponent,
    FileBoxComponent,
    IconComponent,
  ],
  providers: [provideViewPresenter(ImportSourcePresenter)],
  templateUrl: './ImportSourceView.html',
  styleUrl: './ImportSourceView.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ImportSourceView extends View<ImportSourcePresenter> {}
