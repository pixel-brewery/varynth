export type { IApiResult, IApiFailure } from '@pixel-brewery/ngpel-core';
export { toApiFailure } from './transport/toApiFailure';
export { ServerEventsService } from './transport/ServerEventsService';
export { ThemePreferences } from './theme/ThemePreferences';
export { WorkspaceContext } from './workspace/WorkspaceContext';
export type { IWorkspaceSelection } from './workspace/WorkspaceContext';
export type { IWorkspaceNavigation } from './workspace/IWorkspaceNavigation';
export type { IWorkspaceNavigationItem } from './workspace/IWorkspaceNavigationItem';
export { PaneSizeDirective } from './layout/PaneSizeDirective';
export { ValueTextPipe } from './pipes/ValueTextPipe';
export { ColorCssPipe } from './pipes/ColorCssPipe';
export { HostInfo } from './browser/HostInfo';
export { DesktopUpdates } from './desktop/DesktopUpdates';
export type { DesktopUpdateNotice } from './desktop/DesktopUpdates';
export type {
  DesktopUpdateChannel,
  DesktopUpdateDisabledReason,
  DesktopUpdateFailure,
  DesktopUpdateState,
} from './desktop/DesktopUpdateState';
