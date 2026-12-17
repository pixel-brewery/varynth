// #region Imports
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { ButtonComponent } from '@pixel-brewery/mosaik-elements-angular/components/button';
import {
  CardComponent,
  CardContentComponent,
} from '@pixel-brewery/mosaik-elements-angular/components/card';
import { TextBoxComponent } from '@pixel-brewery/mosaik-elements-angular/components/text-box';
import { FormFieldDirective } from '@pixel-brewery/mosaik-elements-angular/runtime';
import { provideViewPresenter, View } from '@pixel-brewery/presenter-angular';
import { ProjectIdentityPresenter } from '../../presenters/workspace/ProjectIdentityPresenter';
// #endregion

@Component({
  selector: 'varynth-project-identity',
  imports: [
    ButtonComponent,
    CardComponent,
    CardContentComponent,
    TextBoxComponent,
    FormFieldDirective,
  ],
  providers: [provideViewPresenter(ProjectIdentityPresenter)],
  templateUrl: './ProjectIdentityView.html',
  styleUrl: './ProjectIdentityView.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProjectIdentityView extends View<ProjectIdentityPresenter> {}
