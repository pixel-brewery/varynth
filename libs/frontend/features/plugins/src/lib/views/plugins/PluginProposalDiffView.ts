// #region Imports
import { ChangeDetectionStrategy, Component } from '@angular/core';
import {
  CardComponent,
  CardContentComponent,
} from '@pixel-brewery/mosaik-elements-angular/components/card';
import { DividerComponent } from '@pixel-brewery/mosaik-elements-angular/components/divider';
import { ValueTextPipe } from '@varynth/frontend-core';
import { provideViewPresenter, View } from '@pixel-brewery/presenter-angular';
import { PluginProposalDiffPresenter } from '../../presenters/plugins/PluginProposalDiffPresenter';
// #endregion

@Component({
  selector: 'varynth-plugin-proposal-diff',
  imports: [CardComponent, CardContentComponent, DividerComponent, ValueTextPipe],
  providers: [provideViewPresenter(PluginProposalDiffPresenter)],
  templateUrl: './PluginProposalDiffView.html',
  styleUrl: './PluginProposalDiffView.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PluginProposalDiffView extends View<PluginProposalDiffPresenter> {}
