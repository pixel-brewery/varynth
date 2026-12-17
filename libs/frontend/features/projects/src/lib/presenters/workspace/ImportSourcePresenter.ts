// #region Imports
import { computed, inject, Injectable } from '@angular/core';
import { asyncCommand, command, ViewPresenter } from '@pixel-brewery/presenter-angular';
import type { IImportPreviewRequest } from '../../../api/models/IImportPreviewRequest';
import { projectsLoc } from '../../loc/projects.de';
import { ProjectImportFlow } from '../../state/ProjectImportFlow';
import { ProjectWorkspaceSession } from '../../state/ProjectWorkspaceSession';
// #endregion

/** Chooses the import profile and files, or the bundled example, and requests a preview. */
@Injectable()
export class ImportSourcePresenter extends ViewPresenter {
  // #region Fields
  private readonly _session = inject(ProjectWorkspaceSession);
  private readonly _flow = inject(ProjectImportFlow);
  private readonly _selectFormat = command<IImportPreviewRequest['format']>(
    (format) => this._flow.selectFormat(format),
    this._session.canWrite,
  );
  private readonly _chooseFiles = asyncCommand<readonly File[]>(
    (files) => this._flow.chooseFiles(files),
    this._session.canWrite,
  );
  private readonly _example = asyncCommand<void>(
    () => this._flow.chooseExample(),
    this._session.canWrite,
  );
  private readonly _preview = asyncCommand<void>(
    () => this._flow.requestPreview(),
    this._flow.canPreview,
  );
  // #endregion

  // #region Properties
  public readonly loc = projectsLoc;
  public readonly visible = this._flow.showInputs;
  public readonly format = this._flow.format;
  public readonly files = this._flow.files;
  public readonly hasPreview = computed(() => !!this._flow.preview());
  public readonly canWrite = this._session.canWrite;
  public readonly formatOptions = [
    { value: 'dtcg', label: projectsLoc.dtcg, icon: 'stop' },
    { value: 'tokens-studio', label: projectsLoc.tokensStudio, icon: 'stop' },
    { value: 'claude', label: projectsLoc.claude, icon: 'code' },
    { value: 'mosaik', label: projectsLoc.mosaik, icon: 'contrast' },
    { value: 'figma', label: projectsLoc.figma, icon: 'choose-columns' },
    { value: 'varynth', label: projectsLoc.varynth, icon: 'folder-open' },
  ] as const;

  public get selectFormatCommand() {
    return this._selectFormat;
  }
  public get chooseFilesCommand() {
    return this._chooseFiles;
  }
  public get exampleCommand() {
    return this._example;
  }
  public get previewCommand() {
    return this._preview;
  }
  // #endregion
}
