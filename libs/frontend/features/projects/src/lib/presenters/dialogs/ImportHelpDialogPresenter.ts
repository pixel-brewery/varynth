// #region Imports
import { computed, inject, Injectable, signal } from '@angular/core';
import {
  DIALOG_REF,
  DIALOG_REF_DATA,
  type IDialogRef,
} from '@pixel-brewery/mosaik-elements-angular/cdk/overlays';
import { Closeable, command, ViewPresenter } from '@pixel-brewery/presenter-angular';
import type { IImportPreviewRequest } from '../../../api/models/IImportPreviewRequest';
import { importGuidesDe } from '../../loc/importGuides.de';
import { projectsLoc } from '../../loc/projects.de';
import type { IImportHelpDialogData } from '../../models/IImportHelpDialogData';
// #endregion

/** Shows the export guides; choosing a guide never changes the import request. */
@Injectable()
export class ImportHelpDialogPresenter extends Closeable(ViewPresenter) {
  // #region Fields

  private readonly _dialog: IDialogRef = inject(DIALOG_REF);
  private readonly _format = signal<IImportPreviewRequest['format']>(
    inject<IImportHelpDialogData>(DIALOG_REF_DATA).format,
  );
  private readonly _selectGuide = command<IImportPreviewRequest['format']>((format) => {
    if (importGuidesDe.some((guide) => guide.format === format)) this._format.set(format);
  });

  // #endregion

  // #region Properties

  public readonly loc = projectsLoc;
  public readonly guides = importGuidesDe;
  public readonly format = this._format.asReadonly();
  public readonly guide = computed(() =>
    importGuidesDe.find((guide) => guide.format === this._format()),
  );

  public get selectGuideCommand() {
    return this._selectGuide;
  }

  // #endregion

  // #region Methods

  public override onExecuteClose(): void {
    this._dialog.close();
  }

  // #endregion
}
