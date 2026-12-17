// #region Imports
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { BadgeComponent } from '@pixel-brewery/mosaik-elements-angular/components/badge';
import { ButtonComponent } from '@pixel-brewery/mosaik-elements-angular/components/button';
import { SearchBoxComponent } from '@pixel-brewery/mosaik-elements-angular/components/search-box';
import {
  SegmentComponent,
  SegmentItemComponent,
} from '@pixel-brewery/mosaik-elements-angular/components/segment';
import { FormFieldDirective } from '@pixel-brewery/mosaik-elements-angular/runtime';
import { provideViewPresenter, View } from '@pixel-brewery/presenter-angular';
import { ProjectCatalogToolbarPresenter } from '../../presenters/catalog/ProjectCatalogToolbarPresenter';
// #endregion

@Component({
  selector: 'varynth-project-catalog-toolbar',
  imports: [
    BadgeComponent,
    ButtonComponent,
    SearchBoxComponent,
    SegmentComponent,
    SegmentItemComponent,
    FormFieldDirective,
  ],
  providers: [provideViewPresenter(ProjectCatalogToolbarPresenter)],
  templateUrl: './ProjectCatalogToolbarView.html',
  styleUrl: './ProjectCatalogToolbarView.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProjectCatalogToolbarView extends View<ProjectCatalogToolbarPresenter> {}
