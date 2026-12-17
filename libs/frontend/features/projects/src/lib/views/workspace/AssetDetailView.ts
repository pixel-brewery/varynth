// #region Imports
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { ButtonComponent } from '@pixel-brewery/mosaik-elements-angular/components/button';
import {
  CardActionsComponent,
  CardComponent,
  CardContentComponent,
} from '@pixel-brewery/mosaik-elements-angular/components/card';
import { provideViewPresenter, View } from '@pixel-brewery/presenter-angular';
import { ProjectRasterPreviewComponent } from '../../components/ProjectRasterPreviewComponent';
import { AssetDetailPresenter } from '../../presenters/workspace/AssetDetailPresenter';
// #endregion

@Component({
  selector: 'varynth-asset-detail',
  imports: [
    ButtonComponent,
    CardComponent,
    CardContentComponent,
    CardActionsComponent,
    ProjectRasterPreviewComponent,
  ],
  providers: [provideViewPresenter(AssetDetailPresenter)],
  templateUrl: './AssetDetailView.html',
  styleUrl: './AssetDetailView.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AssetDetailView extends View<AssetDetailPresenter> {}
