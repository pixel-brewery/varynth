// #region Imports
import { HttpClient } from '@angular/common/http';
import { inject, Injectable, signal } from '@angular/core';
import { FILE_DOWNLOADER } from '@pixel-brewery/ngpel-core/browser';
import { asyncCommand, ViewPresenter } from '@pixel-brewery/presenter-angular';
import { firstValueFrom } from 'rxjs';
import { infoLoc } from '../../locale/info.de';
// #endregion

/** Downloads the bundled third-party notices and reports a failed download. */
@Injectable()
export class ThirdPartyNoticesPresenter extends ViewPresenter {
  // #region Fields
  private readonly _http = inject(HttpClient);
  private readonly _files = inject(FILE_DOWNLOADER);
  private readonly _error = signal(false);
  private readonly _download = asyncCommand<void>(async () => {
    try {
      this._error.set(false);
      const file = await firstValueFrom(
        this._http.get('/THIRD_PARTY_NOTICES.md', { responseType: 'blob' }),
      );
      this._files.downloadBlobAs(file, 'Varynth-third-party-notices.md');
    } catch {
      this._error.set(true);
    }
  });
  // #endregion

  // #region Properties
  public readonly loc = infoLoc;
  public readonly error = this._error.asReadonly();

  public get downloadCommand() {
    return this._download;
  }
  // #endregion
}
