import { DOCUMENT, inject, Injectable } from '@angular/core';

/** Calls only the Desktop's explicit project-folder chooser; exposes no filesystem API. */
@Injectable()
export class ProjectFolderPicker {
  private readonly _document = inject(DOCUMENT);
  public readonly available =
    this._document.defaultView?.varynthHost?.kind === 'desktop' &&
    typeof this._document.defaultView.varynthHost.chooseProjectFolder === 'function';

  public async choose(
    projectId: string,
    expectedRevision: number,
  ): Promise<{ cancelled: boolean; errorCode?: string }> {
    const host = this._document.defaultView?.varynthHost;
    if (!host?.chooseProjectFolder || host.kind !== 'desktop')
      return { cancelled: false, errorCode: 'DESKTOP_REQUIRED' };
    const result: unknown = await host.chooseProjectFolder({ projectId, expectedRevision });
    if (
      !result ||
      typeof result !== 'object' ||
      !('cancelled' in result) ||
      typeof result.cancelled !== 'boolean'
    )
      throw new Error('FOLDER_PICKER_INVALID_RESULT');
    const errorCode = 'errorCode' in result ? result.errorCode : undefined;
    if (errorCode !== undefined && (typeof errorCode !== 'string' || errorCode.length > 160))
      throw new Error('FOLDER_PICKER_INVALID_RESULT');
    return { cancelled: result.cancelled, ...(typeof errorCode === 'string' ? { errorCode } : {}) };
  }
}
