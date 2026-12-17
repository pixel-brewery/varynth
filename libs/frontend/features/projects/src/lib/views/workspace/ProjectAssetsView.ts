// #region Imports
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { BadgeComponent } from '@pixel-brewery/mosaik-elements-angular/components/badge';
import { ButtonComponent } from '@pixel-brewery/mosaik-elements-angular/components/button';
import {
  CardActionsComponent,
  CardComponent,
  CardContentComponent,
} from '@pixel-brewery/mosaik-elements-angular/components/card';
import { EmptyStateComponent } from '@pixel-brewery/mosaik-elements-angular/components/empty';
import { ExpanderComponent } from '@pixel-brewery/mosaik-elements-angular/components/expander';
import { SearchBoxComponent } from '@pixel-brewery/mosaik-elements-angular/components/search-box';
import { FormFieldDirective } from '@pixel-brewery/mosaik-elements-angular/runtime';
import { provideViewPresenter, View } from '@pixel-brewery/presenter-angular';
import { ProjectRasterPreviewComponent } from '../../components/ProjectRasterPreviewComponent';
import { ProjectAssetsPresenter } from '../../presenters/workspace/ProjectAssetsPresenter';
import { AssetDetailView } from './AssetDetailView';
// #endregion

@Component({
  selector: 'varynth-project-assets',
  imports: [
    BadgeComponent,
    ButtonComponent,
    CardComponent,
    CardContentComponent,
    CardActionsComponent,
    EmptyStateComponent,
    ExpanderComponent,
    SearchBoxComponent,
    FormFieldDirective,
    ProjectRasterPreviewComponent,
    AssetDetailView,
  ],
  providers: [provideViewPresenter(ProjectAssetsPresenter)],
  templateUrl: './ProjectAssetsView.html',
  styleUrl: './ProjectAssetsView.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProjectAssetsView extends View<ProjectAssetsPresenter> {}
