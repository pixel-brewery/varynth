import { isAbsolute } from 'node:path';

interface IProjectFolderIntent {
  readonly projectId: string;
  readonly expectedRevision: number;
}
interface IProjectFolderResult {
  readonly cancelled: boolean;
  readonly errorCode?: string;
}
interface IProjectFolderPickerOptions {
  readonly origin: () => string;
  readonly currentUrl: () => string;
  readonly active: () => boolean;
  readonly selectDirectory: () => Promise<string | null>;
  readonly bindDirectory: (
    projectId: string,
    expectedRevision: number,
    directory: string,
  ) => Promise<void>;
}

/** The native directory dialog is the only source of filesystem destinations. */
export class ProjectFolderPicker {
  private _busy = false;
  public constructor(private readonly _options: IProjectFolderPickerOptions) {}

  public async choose(candidate: unknown): Promise<IProjectFolderResult> {
    const intent = this.intent(candidate);
    if (!intent || !this._options.active() || !this.matches(intent.projectId))
      return { cancelled: false, errorCode: 'FOLDER_UNAVAILABLE' };
    if (this._busy) return { cancelled: false, errorCode: 'FOLDER_BUSY' };
    this._busy = true;
    try {
      const directory = await this._options.selectDirectory();
      if (directory === null || !this._options.active() || !this.matches(intent.projectId))
        return { cancelled: true };
      if (!isAbsolute(directory) || directory.includes('\0') || directory.length > 4096)
        return { cancelled: false, errorCode: 'FOLDER_UNAVAILABLE' };
      await this._options.bindDirectory(intent.projectId, intent.expectedRevision, directory);
      return { cancelled: false };
    } catch (error) {
      const code =
        error &&
        typeof error === 'object' &&
        'code' in error &&
        typeof error.code === 'string' &&
        [
          'FOLDER_CONFLICT',
          'FOLDER_UNAVAILABLE',
          'FOLDER_LIMIT',
          'REVISION_CONFLICT',
          'PROJECT_ARCHIVED',
          'PROJECT_NOT_FOUND',
        ].includes(error.code)
          ? error.code
          : 'FOLDER_UNAVAILABLE';
      return { cancelled: false, errorCode: code };
    } finally {
      this._busy = false;
    }
  }

  private matches(projectId: string): boolean {
    try {
      const current = new URL(this._options.currentUrl());
      return (
        current.origin === this._options.origin() &&
        current.pathname === `/projects/${projectId}/settings` &&
        !current.username &&
        !current.password
      );
    } catch {
      return false;
    }
  }

  private intent(candidate: unknown): IProjectFolderIntent | undefined {
    if (
      !candidate ||
      typeof candidate !== 'object' ||
      Array.isArray(candidate) ||
      Object.keys(candidate).some((key) => key !== 'projectId' && key !== 'expectedRevision') ||
      !('projectId' in candidate) ||
      typeof candidate.projectId !== 'string' ||
      !/^[a-f\d-]{36}$/i.test(candidate.projectId) ||
      !('expectedRevision' in candidate) ||
      typeof candidate.expectedRevision !== 'number' ||
      !Number.isSafeInteger(candidate.expectedRevision) ||
      candidate.expectedRevision < 1
    )
      return undefined;
    return { projectId: candidate.projectId, expectedRevision: candidate.expectedRevision };
  }
}
