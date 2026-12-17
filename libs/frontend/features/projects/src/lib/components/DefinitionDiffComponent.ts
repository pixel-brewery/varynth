// #region Imports
import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { EmptyStateComponent } from '@pixel-brewery/mosaik-elements-angular/components/empty';
import {
  TableBodyCellComponent,
  TableBodyComponent,
  TableBodyRowComponent,
  TableComponent,
  TableHeaderCellComponent,
  TableHeaderComponent,
  TableHeaderRowComponent,
} from '@pixel-brewery/mosaik-elements-angular/components/table';
import { ValueTextPipe } from '@varynth/frontend-core';
import type { DocumentDifferences } from '../formatting/documentDifference';
import { projectsLoc } from '../loc/projects.de';
// #endregion

/** Shows a bounded before/after table of changed design-document values. */
@Component({
  selector: 'varynth-definition-diff',
  imports: [
    EmptyStateComponent,
    TableComponent,
    TableHeaderComponent,
    TableHeaderRowComponent,
    TableHeaderCellComponent,
    TableBodyComponent,
    TableBodyRowComponent,
    TableBodyCellComponent,
    ValueTextPipe,
  ],
  templateUrl: './DefinitionDiffComponent.html',
  styleUrl: './DefinitionDiffComponent.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DefinitionDiffComponent {
  public readonly differences = input.required<DocumentDifferences>();
  public readonly before = input.required<string>();
  public readonly after = input.required<string>();
  protected readonly loc = projectsLoc;
}
