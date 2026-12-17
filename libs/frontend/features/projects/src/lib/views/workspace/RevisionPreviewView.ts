// #region Imports
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { DatePipe } from '@angular/common';
import { BadgeComponent } from '@pixel-brewery/mosaik-elements-angular/components/badge';
import { ButtonComponent } from '@pixel-brewery/mosaik-elements-angular/components/button';
import {
  CardActionsComponent,
  CardComponent,
  CardContentComponent,
} from '@pixel-brewery/mosaik-elements-angular/components/card';
import { provideViewPresenter, View } from '@pixel-brewery/presenter-angular';
import { DefinitionDiffComponent } from '../../components/DefinitionDiffComponent';
import { RevisionPreviewPresenter } from '../../presenters/workspace/RevisionPreviewPresenter';
// #endregion

@Component({
  selector: 'varynth-revision-preview',
  imports: [
    BadgeComponent,
    ButtonComponent,
    CardComponent,
    CardContentComponent,
    CardActionsComponent,
    DatePipe,
    DefinitionDiffComponent,
  ],
  providers: [provideViewPresenter(RevisionPreviewPresenter)],
  templateUrl: './RevisionPreviewView.html',
  styleUrl: './RevisionPreviewView.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RevisionPreviewView extends View<RevisionPreviewPresenter> {}
