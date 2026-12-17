// #region Imports
import { computed, inject, Injectable, signal } from '@angular/core';
import { form, maxLength, required } from '@angular/forms/signals';
import { Router } from '@angular/router';
import { trimmedMinLength } from '@pixel-brewery/mosaik-elements-angular/cdk/forms';
import { asyncCommand, command, ViewPresenter } from '@pixel-brewery/presenter-angular';
import {
  DesktopUpdates,
  HostInfo,
  ThemePreferences,
  WorkspaceContext,
} from '@varynth/frontend-core';
import { infoLoc } from '../../locale/info.de';
// #endregion

/** Renames the local workspace, toggles the app mode and explains local behavior and access. */
@Injectable()
export class WorkspaceSettingsPresenter extends ViewPresenter {
  // #region Fields
  private readonly _router = inject(Router);
  private readonly _theme = inject(ThemePreferences);
  private readonly _workspace = inject(WorkspaceContext);
  private readonly _host = inject(HostInfo);
  private readonly _settings = signal({ name: this._theme.workspaceName() });
  private readonly _settingsForm = form(this._settings, (path) => {
    required(path.name, { message: infoLoc.nameRequired });
    trimmedMinLength(path.name, 1, { message: infoLoc.nameRequired });
    maxLength(path.name, 80, { message: infoLoc.nameLength });
  });
  private readonly _saved = signal(false);
  private readonly _save = command<void>(
    () => {
      this._theme.renameWorkspace(this._settings().name);
      this._settings.set({ name: this._theme.workspaceName() });
      this._saved.set(true);
    },
    computed(
      () =>
        this._settingsForm().valid() &&
        this._settings().name.trim() !== this._theme.workspaceName(),
    ),
  );
  private readonly _toggleMode = command<void>(() => this._theme.toggle());
  private readonly _navigate = asyncCommand<string>(async (path) => {
    await this._router.navigateByUrl(path);
  });
  // #endregion

  // #region Properties
  public readonly loc = infoLoc;
  public readonly copy = infoLoc.settings;
  public readonly mode = this._theme.mode;
  public readonly selected = this._workspace.selected;
  public readonly surface = this._host.surface;
  public readonly updatesSupported = inject(DesktopUpdates).supported;
  public readonly saved = computed(
    () => this._saved() && this._settings().name.trim() === this._theme.workspaceName(),
  );

  public get form() {
    return this._settingsForm;
  }
  public get saveCommand() {
    return this._save;
  }
  public get toggleModeCommand() {
    return this._toggleMode;
  }
  public get navigateCommand() {
    return this._navigate;
  }
  // #endregion
}
