// #region Imports
import { inject, Injectable, signal } from '@angular/core';
import { form } from '@angular/forms/signals';
import { Router } from '@angular/router';
import { asyncCommand, command, ViewPresenter } from '@pixel-brewery/presenter-angular';
import { ThemePreferences } from '@varynth/frontend-core';
import { infoLoc } from '../../locale/info.de';
// #endregion

/** Presents the Varynth foundation specimens: type, colors, interactive samples and shapes. */
@Injectable()
export class WorkspaceFoundationsPresenter extends ViewPresenter {
  // #region Fields
  private readonly _router = inject(Router);
  private readonly _theme = inject(ThemePreferences);
  private readonly _specimen = signal({ name: infoLoc.specimenName, review: true });
  private readonly _specimenForm = form(this._specimen);
  private readonly _sample = signal<string | null>(null);
  private readonly _chooseSample = command<string>((label) => this._sample.set(label));
  private readonly _navigate = asyncCommand<string>(async (path) => {
    await this._router.navigateByUrl(path);
  });
  // #endregion

  // #region Properties
  public readonly loc = infoLoc;
  public readonly copy = infoLoc.foundations;
  public readonly mode = this._theme.mode;
  public readonly sample = this._sample.asReadonly();
  public readonly palettes = [
    { id: 'primary', label: 'Primary' },
    { id: 'secondary', label: 'Secondary' },
    { id: 'tertiary', label: 'Tertiary' },
    { id: 'neutral', label: 'Neutral' },
  ] as const;
  public readonly steps = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900] as const;
  public readonly spaces = [1, 2, 3, 4, 6] as const;

  public get specimenForm() {
    return this._specimenForm;
  }
  public get chooseSampleCommand() {
    return this._chooseSample;
  }
  public get navigateCommand() {
    return this._navigate;
  }
  // #endregion
}
