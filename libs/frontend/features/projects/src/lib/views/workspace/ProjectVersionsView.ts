// #region Imports
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { ButtonComponent } from '@pixel-brewery/mosaik-elements-angular/components/button';
import { IconComponent } from '@pixel-brewery/mosaik-elements-angular/components/icon';
import {
  MenuComponent,
  MenuItemComponent,
} from '@pixel-brewery/mosaik-elements-angular/components/menu';
import { provideViewPresenter, View } from '@pixel-brewery/presenter-angular';
import { ProjectVersionsPresenter } from '../../presenters/workspace/ProjectVersionsPresenter';
import { RevisionCheckpointView } from './RevisionCheckpointView';
import { RevisionPreviewView } from './RevisionPreviewView';
import { RevisionProposalView } from './RevisionProposalView';
// #endregion

@Component({
  selector: 'varynth-project-versions',
  imports: [
    ButtonComponent,
    IconComponent,
    MenuComponent,
    MenuItemComponent,
    RevisionProposalView,
    RevisionPreviewView,
    RevisionCheckpointView,
  ],
  providers: [provideViewPresenter(ProjectVersionsPresenter)],
  templateUrl: './ProjectVersionsView.html',
  styleUrl: './ProjectVersionsView.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProjectVersionsView extends View<ProjectVersionsPresenter> {}
