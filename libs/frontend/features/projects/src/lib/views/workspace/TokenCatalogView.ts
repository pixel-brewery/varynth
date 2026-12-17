// #region Imports
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { BadgeComponent } from '@pixel-brewery/mosaik-elements-angular/components/badge';
import { BusyStateComponent } from '@pixel-brewery/mosaik-elements-angular/components/busy';
import { ButtonComponent } from '@pixel-brewery/mosaik-elements-angular/components/button';
import { ColorSwatchComponent } from '@pixel-brewery/mosaik-elements-angular/components/color-swatch';
import { EmptyStateComponent } from '@pixel-brewery/mosaik-elements-angular/components/empty';
import { IconComponent } from '@pixel-brewery/mosaik-elements-angular/components/icon';
import { MessageComponent } from '@pixel-brewery/mosaik-elements-angular/components/message';
import { SearchBoxComponent } from '@pixel-brewery/mosaik-elements-angular/components/search-box';
import {
  TableBodyCellComponent,
  TableBodyComponent,
  TableBodyRowComponent,
  TableComponent,
  TableHeaderCellComponent,
  TableHeaderComponent,
  TableHeaderRowComponent,
} from '@pixel-brewery/mosaik-elements-angular/components/table';
import { FormFieldDirective } from '@pixel-brewery/mosaik-elements-angular/runtime';
import { provideViewPresenter, View } from '@pixel-brewery/presenter-angular';
import { ColorCssPipe, ValueTextPipe } from '@varynth/frontend-core';
import { TokenTextPipe } from '../../formatting/TokenTextPipe';
import { TokenCatalogPresenter } from '../../presenters/workspace/TokenCatalogPresenter';
import { ProjectContextSwitchView } from './ProjectContextSwitchView';
import { TokenDiagnosticsView } from './TokenDiagnosticsView';
import { WorkspaceStatusView } from './WorkspaceStatusView';
// #endregion

@Component({
  selector: 'varynth-token-catalog',
  imports: [
    BadgeComponent,
    BusyStateComponent,
    ButtonComponent,
    ColorSwatchComponent,
    EmptyStateComponent,
    IconComponent,
    MessageComponent,
    SearchBoxComponent,
    TableComponent,
    TableHeaderComponent,
    TableHeaderRowComponent,
    TableHeaderCellComponent,
    TableBodyComponent,
    TableBodyRowComponent,
    TableBodyCellComponent,
    FormFieldDirective,
    ColorCssPipe,
    ValueTextPipe,
    TokenTextPipe,
    ProjectContextSwitchView,
    TokenDiagnosticsView,
    WorkspaceStatusView,
  ],
  providers: [provideViewPresenter(TokenCatalogPresenter)],
  templateUrl: './TokenCatalogView.html',
  styleUrl: './TokenCatalogView.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TokenCatalogView extends View<TokenCatalogPresenter> {}
