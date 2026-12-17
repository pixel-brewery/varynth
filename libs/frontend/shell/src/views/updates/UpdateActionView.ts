// #region Imports
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { ButtonComponent } from '@pixel-brewery/mosaik-elements-angular/components/button';
import { provideViewPresenter, View } from '@pixel-brewery/presenter-angular';
import { UpdateActionPresenter } from '../../presenters/updates/UpdateActionPresenter';
// #endregion

@Component({
  selector: 'varynth-update-action',
  imports: [ButtonComponent],
  providers: [provideViewPresenter(UpdateActionPresenter)],
  templateUrl: './UpdateActionView.html',
  styleUrl: './UpdateActionView.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UpdateActionView extends View<UpdateActionPresenter> {}
