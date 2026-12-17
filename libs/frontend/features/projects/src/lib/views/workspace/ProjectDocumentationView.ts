// #region Imports
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { BadgeComponent } from '@pixel-brewery/mosaik-elements-angular/components/badge';
import { ButtonComponent } from '@pixel-brewery/mosaik-elements-angular/components/button';
import {
  CardComponent,
  CardContentComponent,
} from '@pixel-brewery/mosaik-elements-angular/components/card';
import { EmptyStateComponent } from '@pixel-brewery/mosaik-elements-angular/components/empty';
import {
  MenuComponent,
  MenuItemComponent,
} from '@pixel-brewery/mosaik-elements-angular/components/menu';
import { TextBoxComponent } from '@pixel-brewery/mosaik-elements-angular/components/text-box';
import { FormFieldDirective } from '@pixel-brewery/mosaik-elements-angular/runtime';
import { provideViewPresenter, View } from '@pixel-brewery/presenter-angular';
import { ProjectDocumentationPresenter } from '../../presenters/workspace/ProjectDocumentationPresenter';
// #endregion

@Component({
  selector: 'varynth-project-documentation',
  imports: [
    BadgeComponent,
    ButtonComponent,
    CardComponent,
    CardContentComponent,
    EmptyStateComponent,
    MenuComponent,
    MenuItemComponent,
    TextBoxComponent,
    FormFieldDirective,
  ],
  providers: [provideViewPresenter(ProjectDocumentationPresenter)],
  templateUrl: './ProjectDocumentationView.html',
  styleUrl: './ProjectDocumentationView.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProjectDocumentationView extends View<ProjectDocumentationPresenter> {}
