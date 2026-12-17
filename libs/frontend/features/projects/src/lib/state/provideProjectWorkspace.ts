// #region Imports
import type { Provider } from '@angular/core';
import { ProjectFolderPicker } from '../browser/ProjectFolderPicker';
import { ProjectFolderPresenter } from '../presenters/ProjectFolderPresenter';
import { ProjectArtifacts } from './ProjectArtifacts';
import { ProjectAssetBrowser } from './ProjectAssetBrowser';
import { ProjectCheckpointEditor } from './ProjectCheckpointEditor';
import { ProjectDocumentEditor } from './ProjectDocumentEditor';
import { ProjectImportFlow } from './ProjectImportFlow';
import { ProjectMetadataEditor } from './ProjectMetadataEditor';
import { ProjectRevisionHistory } from './ProjectRevisionHistory';
import { ProjectTokenEditor } from './ProjectTokenEditor';
import { ProjectTokenFilter } from './ProjectTokenFilter';
import { ProjectWorkingCopy } from './ProjectWorkingCopy';
import { ProjectWorkspaceSession } from './ProjectWorkspaceSession';
import { ProjectWorkspaceViewMemory } from './ProjectWorkspaceViewMemory';
// #endregion

/**
 * Provides the state one open project workspace shares between its section Views; the workspace
 * View owns the injector, so the state lives exactly as long as the open project route.
 */
export function provideProjectWorkspace(): Provider[] {
  return [
    ProjectFolderPicker,
    ProjectFolderPresenter,
    ProjectWorkspaceSession,
    ProjectTokenEditor,
    ProjectTokenFilter,
    ProjectDocumentEditor,
    ProjectMetadataEditor,
    ProjectCheckpointEditor,
    ProjectImportFlow,
    ProjectRevisionHistory,
    ProjectArtifacts,
    ProjectAssetBrowser,
    ProjectWorkingCopy,
    ProjectWorkspaceViewMemory,
  ];
}
