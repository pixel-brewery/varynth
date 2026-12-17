// #region Imports
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { ButtonComponent } from '@pixel-brewery/mosaik-elements-angular/components/button';
import {
  CardActionsComponent,
  CardComponent,
  CardContentComponent,
} from '@pixel-brewery/mosaik-elements-angular/components/card';
import { TextBoxComponent } from '@pixel-brewery/mosaik-elements-angular/components/text-box';
import { FormFieldDirective } from '@pixel-brewery/mosaik-elements-angular/runtime';
import { provideViewPresenter, View } from '@pixel-brewery/presenter-angular';
import { RevisionCheckpointPresenter } from '../../presenters/workspace/RevisionCheckpointPresenter';
// #endregion

@Component({
  selector: 'varynth-revision-checkpoint',
  imports: [
    ButtonComponent,
    CardComponent,
    CardContentComponent,
    CardActionsComponent,
    TextBoxComponent,
    FormFieldDirective,
  ],
  providers: [provideViewPresenter(RevisionCheckpointPresenter)],
  templateUrl: './RevisionCheckpointView.html',
  styleUrl: './RevisionCheckpointView.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RevisionCheckpointView extends View<RevisionCheckpointPresenter> {}
