// #region Imports
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { BadgeComponent } from '@pixel-brewery/mosaik-elements-angular/components/badge';
import { ButtonComponent } from '@pixel-brewery/mosaik-elements-angular/components/button';
import {
  CardComponent,
  CardContentComponent,
} from '@pixel-brewery/mosaik-elements-angular/components/card';
import { ColorSwatchComponent } from '@pixel-brewery/mosaik-elements-angular/components/color-swatch';
import { EmptyStateComponent } from '@pixel-brewery/mosaik-elements-angular/components/empty';
import { ExpanderComponent } from '@pixel-brewery/mosaik-elements-angular/components/expander';
import {
  SegmentComponent,
  SegmentItemComponent,
} from '@pixel-brewery/mosaik-elements-angular/components/segment';
import {
  TableBodyCellComponent,
  TableBodyComponent,
  TableBodyRowComponent,
  TableComponent,
  TableHeaderCellComponent,
  TableHeaderComponent,
  TableHeaderRowComponent,
} from '@pixel-brewery/mosaik-elements-angular/components/table';
import { provideViewPresenter, View } from '@pixel-brewery/presenter-angular';
import { ColorCssPipe, ValueTextPipe } from '@varynth/frontend-core';
import { ProjectRasterPreviewComponent } from '../../components/ProjectRasterPreviewComponent';
import { TokenTextPipe } from '../../formatting/TokenTextPipe';
import { ComponentDetailPresenter } from '../../presenters/workspace/ComponentDetailPresenter';
// #endregion

@Component({
  selector: 'varynth-component-detail',
  imports: [
    BadgeComponent,
    ButtonComponent,
    CardComponent,
    CardContentComponent,
    ColorSwatchComponent,
    EmptyStateComponent,
    ExpanderComponent,
    SegmentComponent,
    SegmentItemComponent,
    TableComponent,
    TableHeaderComponent,
    TableHeaderRowComponent,
    TableHeaderCellComponent,
    TableBodyComponent,
    TableBodyRowComponent,
    TableBodyCellComponent,
    ColorCssPipe,
    ValueTextPipe,
    TokenTextPipe,
    ProjectRasterPreviewComponent,
  ],
  providers: [provideViewPresenter(ComponentDetailPresenter)],
  templateUrl: './ComponentDetailView.html',
  styleUrl: './ComponentDetailView.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ComponentDetailView extends View<ComponentDetailPresenter> {}
