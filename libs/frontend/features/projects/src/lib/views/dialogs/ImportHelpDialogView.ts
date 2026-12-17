// #region Imports
import { ChangeDetectionStrategy, Component } from '@angular/core';
import {
  DialogContentDirective,
  DialogFooterDirective,
  DialogHeaderDirective,
} from '@pixel-brewery/mosaik-elements-angular/cdk/overlays';
import { AnchorComponent } from '@pixel-brewery/mosaik-elements-angular/components/anchor';
import { ButtonComponent } from '@pixel-brewery/mosaik-elements-angular/components/button';
import { DialogHeaderComponent } from '@pixel-brewery/mosaik-elements-angular/components/dialog';
import { ExpanderComponent } from '@pixel-brewery/mosaik-elements-angular/components/expander';
import {
  SegmentComponent,
  SegmentItemComponent,
} from '@pixel-brewery/mosaik-elements-angular/components/segment';
import { CommandDirective, provideViewPresenter, View } from '@pixel-brewery/presenter-angular';
import { ImportHelpDialogPresenter } from '../../presenters/dialogs/ImportHelpDialogPresenter';
// #endregion

@Component({
  selector: 'varynth-import-help-dialog',
  imports: [
    DialogHeaderDirective,
    DialogContentDirective,
    DialogFooterDirective,
    DialogHeaderComponent,
    ButtonComponent,
    SegmentComponent,
    SegmentItemComponent,
    ExpanderComponent,
    AnchorComponent,
    CommandDirective,
  ],
  providers: [provideViewPresenter(ImportHelpDialogPresenter)],
  templateUrl: './ImportHelpDialogView.html',
  styleUrl: './ImportHelpDialogView.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ImportHelpDialogView extends View<ImportHelpDialogPresenter> {}
