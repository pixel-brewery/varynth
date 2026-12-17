// #region Imports
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { ButtonComponent } from '@pixel-brewery/mosaik-elements-angular/components/button';
import { MessageComponent } from '@pixel-brewery/mosaik-elements-angular/components/message';
import { provideViewPresenter, View } from '@pixel-brewery/presenter-angular';
import { PluginsPresenter } from '../presenters/PluginsPresenter';
import { providePlugins } from '../state/providePlugins';
import { PluginListView } from './plugins/PluginListView';
import { PluginPackageView } from './plugins/PluginPackageView';
import { PluginProposalDiffView } from './plugins/PluginProposalDiffView';
import { PluginRunView } from './plugins/PluginRunView';
// #endregion

@Component({
  selector: 'varynth-plugins',
  imports: [
    ButtonComponent,
    MessageComponent,
    PluginPackageView,
    PluginListView,
    PluginRunView,
    PluginProposalDiffView,
  ],
  providers: [...providePlugins(), provideViewPresenter(PluginsPresenter)],
  templateUrl: './PluginsView.html',
  styleUrl: './PluginsView.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PluginsView extends View<PluginsPresenter> {}
