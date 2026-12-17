// #region Imports
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { BadgeComponent } from '@pixel-brewery/mosaik-elements-angular/components/badge';
import { ButtonComponent } from '@pixel-brewery/mosaik-elements-angular/components/button';
import {
  CardActionsComponent,
  CardComponent,
  CardContentComponent,
  CardHeaderComponent,
} from '@pixel-brewery/mosaik-elements-angular/components/card';
import { IconComponent } from '@pixel-brewery/mosaik-elements-angular/components/icon';
import { MessageComponent } from '@pixel-brewery/mosaik-elements-angular/components/message';
import { TextBoxComponent } from '@pixel-brewery/mosaik-elements-angular/components/text-box';
import { FormFieldDirective } from '@pixel-brewery/mosaik-elements-angular/runtime';
import { provideViewPresenter, View } from '@pixel-brewery/presenter-angular';
import { ProjectCreatePresenter } from '../../presenters/catalog/ProjectCreatePresenter';
// #endregion

@Component({
  selector: 'varynth-project-create',
  imports: [
    BadgeComponent,
    ButtonComponent,
    CardComponent,
    CardHeaderComponent,
    CardContentComponent,
    CardActionsComponent,
    IconComponent,
    MessageComponent,
    TextBoxComponent,
    FormFieldDirective,
  ],
  providers: [provideViewPresenter(ProjectCreatePresenter)],
  templateUrl: './ProjectCreateView.html',
  styleUrl: './ProjectCreateView.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProjectCreateView extends View<ProjectCreatePresenter> {}
