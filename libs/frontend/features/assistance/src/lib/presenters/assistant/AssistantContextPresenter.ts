// #region Imports
import { inject, Injectable } from '@angular/core';
import { Router } from '@angular/router';
import { asyncCommand, command, ViewPresenter } from '@pixel-brewery/presenter-angular';
import { assistanceLoc } from '../../loc/assistance.de';
import { AssistantSession } from '../../state/AssistantSession';
// #endregion

/** Chooses the project, its working or saved context and the provider connection and model. */
@Injectable()
export class AssistantContextPresenter extends ViewPresenter {
  // #region Fields
  private readonly _session = inject(AssistantSession);
  private readonly _router = inject(Router);
  private readonly _useWorking = command<void>(
    () => this._session.useWorkingCopy(),
    this._session.canUseWorking,
  );
  private readonly _useSaved = asyncCommand<void>(
    () => this._session.useSavedContext(),
    this._session.canUseSaved,
  );
  private readonly _reload = command<void>(() => void this._session.reload());
  private readonly _openProjects = asyncCommand<void>(async () => {
    await this._router.navigate(['/projects']);
  });
  // #endregion

  // #region Properties
  public readonly loc = assistanceLoc;
  public readonly context = this._session.context;
  public readonly contextSummary = this._session.contextSummary;
  public readonly projects = this._session.projects;
  public readonly projectsLoaded = this._session.projectsLoaded;
  public readonly reloading = this._session.reloading;
  public readonly busy = this._session.busy;
  public readonly editedJson = this._session.editedJson;
  public readonly contextProjectMismatch = this._session.contextProjectMismatch;
  public readonly contextChanged = this._session.contextChanged;
  public readonly workingBlocked = this._session.workingBlocked;
  public readonly invalidJson = this._session.invalidJson;
  public readonly contextOverLimit = this._session.contextOverLimit;
  public readonly connectionOptions = this._session.connectionOptions;
  public readonly connectionMissing = this._session.connectionMissing;

  public get form() {
    return this._session.form;
  }
  public get useWorkingCommand() {
    return this._useWorking;
  }
  public get useSavedCommand() {
    return this._useSaved;
  }
  public get reloadCommand() {
    return this._reload;
  }
  public get openProjectsCommand() {
    return this._openProjects;
  }
  // #endregion
}
