// #region Imports
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { BannerComponent } from '@pixel-brewery/mosaik-elements-angular/components/banner';
import { ButtonComponent } from '@pixel-brewery/mosaik-elements-angular/components/button';
import {
  StepperComponent,
  StepperItemComponent,
} from '@pixel-brewery/mosaik-elements-angular/components/stepper';
import { provideViewPresenter, View } from '@pixel-brewery/presenter-angular';
import { ProjectImportPresenter } from '../../presenters/workspace/ProjectImportPresenter';
import { ImportPreviewView } from './ImportPreviewView';
import { ImportSourceView } from './ImportSourceView';
// #endregion

@Component({
  selector: 'varynth-project-import',
  imports: [
    BannerComponent,
    ButtonComponent,
    StepperComponent,
    StepperItemComponent,
    ImportSourceView,
    ImportPreviewView,
  ],
  providers: [provideViewPresenter(ProjectImportPresenter)],
  templateUrl: './ProjectImportView.html',
  styleUrl: './ProjectImportView.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProjectImportView extends View<ProjectImportPresenter> {}
