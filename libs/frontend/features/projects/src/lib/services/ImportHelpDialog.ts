// #region Imports
import { inject, Injectable } from '@angular/core';
import {
  DialogService,
  type IDialogRef,
} from '@pixel-brewery/mosaik-elements-angular/cdk/overlays';
import type { IImportPreviewRequest } from '../../api/models/IImportPreviewRequest';
import type { IImportHelpDialogData } from '../models/IImportHelpDialogData';
import { ImportHelpDialogView } from '../views/dialogs/ImportHelpDialogView';
// #endregion

/** Opens the export guides in a Mosaik dialog; a route change closes it. */
@Injectable({ providedIn: 'root' })
export class ImportHelpDialog {
  // #region Fields

  private readonly _dialogs = inject(DialogService);

  // #endregion

  // #region Methods

  public open(format: IImportPreviewRequest['format']): IDialogRef<IImportHelpDialogData> {
    return this._dialogs.show<IImportHelpDialogData>(ImportHelpDialogView, {
      data: { format },
      hasBackdrop: true,
      backdropStrategy: 'own',
      pressEscapeToClose: true,
      clickOutsideToClose: true,
      closeOnNavigation: true,
      size: { width: 'auto', height: 'auto' },
    });
  }

  // #endregion
}
