// #region Imports
import { spawn } from 'node:child_process';
import { win32 as windowsPath } from 'node:path';
// #endregion

/** First automatic update check after Squirrel's first run of a fresh installation. */
export const squirrelFirstRunCheckDelay = 10_000;

export type SquirrelStartupAction =
  | {
      readonly kind: 'run-update';
      readonly executable: string;
      readonly arguments: readonly string[];
    }
  | { readonly kind: 'quit' };

interface ISpawnedUpdate {
  once(event: 'close' | 'error', listener: () => void): unknown;
}

export interface ISquirrelStartupOptions {
  readonly platform?: NodeJS.Platform;
  /** The first application argument; Squirrel passes exactly one lifecycle flag. */
  readonly command?: string;
  readonly execPath?: string;
  readonly quit: () => void;
  readonly spawnUpdate?: (executable: string, arguments_: readonly string[]) => ISpawnedUpdate;
}

/**
 * Maps a Squirrel.Windows lifecycle flag to the shortcut action of the installation's
 * `Update.exe`, which lives one directory above `app-<version>\Varynth.exe`.
 */
export function resolveSquirrelStartupAction(
  platform: NodeJS.Platform,
  command: string | undefined,
  execPath: string,
): SquirrelStartupAction | undefined {
  if (platform !== 'win32') return undefined;
  const target = windowsPath.basename(execPath);
  const executable = windowsPath.resolve(windowsPath.dirname(execPath), '..', 'Update.exe');
  switch (command) {
    case '--squirrel-install':
    case '--squirrel-updated':
      return { kind: 'run-update', executable, arguments: [`--createShortcut=${target}`] };
    case '--squirrel-uninstall':
      return { kind: 'run-update', executable, arguments: [`--removeShortcut=${target}`] };
    case '--squirrel-obsolete':
      return { kind: 'quit' };
    default:
      return undefined;
  }
}

/**
 * Handles a Squirrel lifecycle launch before any window, runtime or single-instance logic.
 *
 * @returns `true` when this process is a lifecycle hook and must not start the application.
 */
export function handleSquirrelStartup(options: ISquirrelStartupOptions): boolean {
  const action = resolveSquirrelStartupAction(
    options.platform ?? process.platform,
    options.command ?? process.argv[1],
    options.execPath ?? process.execPath,
  );
  if (!action) return false;
  if (action.kind === 'quit') {
    options.quit();
    return true;
  }
  const spawnUpdate =
    options.spawnUpdate ??
    ((executable: string, arguments_: readonly string[]) =>
      spawn(executable, [...arguments_], { detached: true, stdio: 'ignore', windowsHide: true }));
  let completed = false;
  const quitOnce = (): void => {
    if (completed) return;
    completed = true;
    options.quit();
  };
  try {
    const child = spawnUpdate(action.executable, action.arguments);
    child.once('close', quitOnce);
    child.once('error', quitOnce);
  } catch {
    quitOnce();
  }
  return true;
}

/** Whether Squirrel started this process right after installing it. */
export function isSquirrelFirstRun(
  argv: readonly string[] = process.argv,
  platform: NodeJS.Platform = process.platform,
): boolean {
  return platform === 'win32' && argv.includes('--squirrel-firstrun');
}
