import { DOCUMENT, inject, Injectable } from '@angular/core';
import type { IDesktopUpdateBridge } from '../desktop/DesktopUpdateState';
declare global {
  interface Window {
    readonly varynthHost?: Readonly<{
      kind: 'desktop';
      platform: string;
      version: string;
      chooseProjectFolder?: (request: {
        projectId: string;
        expectedRevision: number;
      }) => Promise<{ cancelled: boolean; errorCode?: string }>;
      updates?: IDesktopUpdateBridge;
    }>;
  }
}
/** Reads the desktop's deliberately tiny readonly bridge. Browser code receives no native authority. */
@Injectable({ providedIn: 'root' })
export class HostInfo {
  private readonly _document = inject(DOCUMENT);
  public readonly surface =
    this._document.defaultView?.varynthHost?.kind === 'desktop' ? 'Desktop' : 'Web';
  public readonly isMacDesktop =
    this.surface === 'Desktop' && this._document.defaultView?.varynthHost?.platform === 'darwin';
}
