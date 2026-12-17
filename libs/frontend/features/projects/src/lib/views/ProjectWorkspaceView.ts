// #region Imports
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { BusyStateComponent } from '@pixel-brewery/mosaik-elements-angular/components/busy';
import { ButtonComponent } from '@pixel-brewery/mosaik-elements-angular/components/button';
import { ErrorStateComponent } from '@pixel-brewery/mosaik-elements-angular/components/error-state';
import { SplitComponent } from '@pixel-brewery/mosaik-elements-angular/components/split';
import { provideViewPresenter, View } from '@pixel-brewery/presenter-angular';
import { PaneSizeDirective } from '@varynth/frontend-core';
import { ProjectWorkspacePresenter } from '../presenters/ProjectWorkspacePresenter';
import { provideProjectWorkspace } from '../state/provideProjectWorkspace';
import { ProjectArchivedNoticeView } from './workspace/ProjectArchivedNoticeView';
import { ProjectAssetsView } from './workspace/ProjectAssetsView';
import { ProjectComponentsView } from './workspace/ProjectComponentsView';
import { ProjectDocumentationView } from './workspace/ProjectDocumentationView';
import { ProjectFolderCardView } from './workspace/ProjectFolderCardView';
import { ProjectIdentityView } from './workspace/ProjectIdentityView';
import { ProjectImportView } from './workspace/ProjectImportView';
import { ProjectOverviewView } from './workspace/ProjectOverviewView';
import { ProjectSectionHeaderView } from './workspace/ProjectSectionHeaderView';
import { ProjectThemesView } from './workspace/ProjectThemesView';
import { ProjectVersionsView } from './workspace/ProjectVersionsView';
import { TokenCatalogView } from './workspace/TokenCatalogView';
import { TokenInspectorView } from './workspace/TokenInspectorView';
import { WorkspaceStatusView } from './workspace/WorkspaceStatusView';
// #endregion

@Component({
  selector: 'varynth-project-workspace',
  imports: [
    BusyStateComponent,
    ButtonComponent,
    ErrorStateComponent,
    SplitComponent,
    PaneSizeDirective,
    TokenCatalogView,
    TokenInspectorView,
    ProjectSectionHeaderView,
    WorkspaceStatusView,
    ProjectArchivedNoticeView,
    ProjectOverviewView,
    ProjectThemesView,
    ProjectComponentsView,
    ProjectAssetsView,
    ProjectDocumentationView,
    ProjectVersionsView,
    ProjectImportView,
    ProjectIdentityView,
    ProjectFolderCardView,
  ],
  providers: [...provideProjectWorkspace(), provideViewPresenter(ProjectWorkspacePresenter)],
  templateUrl: './ProjectWorkspaceView.html',
  styleUrl: './ProjectWorkspaceView.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProjectWorkspaceView extends View<ProjectWorkspacePresenter> {}
