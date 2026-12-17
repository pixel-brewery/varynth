// #region Imports
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { BadgeComponent } from '@pixel-brewery/mosaik-elements-angular/components/badge';
import { ButtonComponent } from '@pixel-brewery/mosaik-elements-angular/components/button';
import {
  CardActionsComponent,
  CardComponent,
  CardContentComponent,
} from '@pixel-brewery/mosaik-elements-angular/components/card';
import { ExpanderComponent } from '@pixel-brewery/mosaik-elements-angular/components/expander';
import { IconComponent } from '@pixel-brewery/mosaik-elements-angular/components/icon';
import { MessageComponent } from '@pixel-brewery/mosaik-elements-angular/components/message';
import { provideViewPresenter, View } from '@pixel-brewery/presenter-angular';
import { DefinitionDiffComponent } from '../../components/DefinitionDiffComponent';
import { ImportPreviewPresenter } from '../../presenters/workspace/ImportPreviewPresenter';
// #endregion

@Component({
  selector: 'varynth-import-preview',
  imports: [
    BadgeComponent,
    ButtonComponent,
    CardComponent,
    CardContentComponent,
    CardActionsComponent,
    ExpanderComponent,
    IconComponent,
    MessageComponent,
    DefinitionDiffComponent,
  ],
  providers: [provideViewPresenter(ImportPreviewPresenter)],
  templateUrl: './ImportPreviewView.html',
  styleUrl: './ImportPreviewView.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ImportPreviewView extends View<ImportPreviewPresenter> {}
