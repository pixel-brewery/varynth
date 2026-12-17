// #region Imports
import { constants } from 'node:fs';
import { access, stat } from 'node:fs/promises';
import { homedir } from 'node:os';
import { posix } from 'node:path';
// #endregion

/** Host-owned discovery of an installed macOS ChatGPT bundle, without process or credential access. */
export class NativeExecutable {
  // #region Ctor
  public constructor(
    private readonly _platform: () => NodeJS.Platform = () => process.platform,
    private readonly _homeDirectory: () => string = homedir,
  ) {}
  // #endregion

  // #region Methods
  /**
   * Finds the native Codex binary shipped inside a conventional ChatGPT installation.
   *
   * @returns An explicit executable for the Synapse instance, or undefined to retain its ordinary discovery.
   * @remarks The caller invokes this only for an explicit native operation. No shell wrapper is selected.
   * @public
   */
  public async codex(): Promise<string | undefined> {
    if (this._platform() !== 'darwin') return undefined;
    // macOS bundle paths keep POSIX separators even when this code is exercised on another host.
    for (const directory of ['/Applications', posix.join(this._homeDirectory(), 'Applications')]) {
      const candidate = posix.join(
        directory,
        'ChatGPT.app',
        'Contents',
        'Resources',
        'codex-cli',
        'CodexCLI.app',
        'Contents',
        'MacOS',
        'codex',
      );
      try {
        if (!(await stat(candidate)).isFile()) continue;
        await access(candidate, constants.X_OK);
        return candidate;
      } catch {
        // Missing or inaccessible optional bundles leave ordinary Synapse discovery available.
      }
    }
    return undefined;
  }
  // #endregion
}
