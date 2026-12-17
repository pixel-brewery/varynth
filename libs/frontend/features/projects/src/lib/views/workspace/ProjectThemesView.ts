// #region Imports
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { BadgeComponent } from '@pixel-brewery/mosaik-elements-angular/components/badge';
import { ButtonComponent } from '@pixel-brewery/mosaik-elements-angular/components/button';
import {
  CardActionsComponent,
  CardComponent,
  CardContentComponent,
} from '@pixel-brewery/mosaik-elements-angular/components/card';
import { ColorSwatchComponent } from '@pixel-brewery/mosaik-elements-angular/components/color-swatch';
import { MessageComponent } from '@pixel-brewery/mosaik-elements-angular/components/message';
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
import { ColorCssPipe } from '@varynth/frontend-core';
import { TokenTextPipe } from '../../formatting/TokenTextPipe';
import { ProjectThemesPresenter } from '../../presenters/workspace/ProjectThemesPresenter';
// #endregion

@Component({
  selector: 'varynth-project-themes',
  imports: [
    NgTemplateOutlet,
    BadgeComponent,
    ButtonComponent,
    CardComponent,
    CardContentComponent,
    CardActionsComponent,
    ColorSwatchComponent,
    MessageComponent,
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
    TokenTextPipe,
  ],
  providers: [provideViewPresenter(ProjectThemesPresenter)],
  templateUrl: './ProjectThemesView.html',
  styleUrl: './ProjectThemesView.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProjectThemesView extends View<ProjectThemesPresenter> {}
