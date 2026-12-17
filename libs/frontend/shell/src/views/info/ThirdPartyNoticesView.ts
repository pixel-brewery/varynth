// #region Imports
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { ButtonComponent } from '@pixel-brewery/mosaik-elements-angular/components/button';
import { DividerComponent } from '@pixel-brewery/mosaik-elements-angular/components/divider';
import { MessageComponent } from '@pixel-brewery/mosaik-elements-angular/components/message';
import { provideViewPresenter, View } from '@pixel-brewery/presenter-angular';
import { ThirdPartyNoticesPresenter } from '../../presenters/info/ThirdPartyNoticesPresenter';
// #endregion

@Component({
  selector: 'varynth-third-party-notices',
  imports: [ButtonComponent, DividerComponent, MessageComponent],
  providers: [provideViewPresenter(ThirdPartyNoticesPresenter)],
  templateUrl: './ThirdPartyNoticesView.html',
  styleUrl: './ThirdPartyNoticesView.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ThirdPartyNoticesView extends View<ThirdPartyNoticesPresenter> {}
