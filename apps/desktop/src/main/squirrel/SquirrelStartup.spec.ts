import { describe, expect, it, vi } from 'vitest';
import {
  handleSquirrelStartup,
  isSquirrelFirstRun,
  resolveSquirrelStartupAction,
} from './SquirrelStartup.js';

const execPath = 'C:\\Users\\Example\\AppData\\Local\\varynth\\app-0.5.0\\Varynth.exe';
const updateExe = 'C:\\Users\\Example\\AppData\\Local\\varynth\\Update.exe';

function spawned() {
  const listeners = new Map<string, () => void>();
  const spawnUpdate = vi.fn((_executable: string, _arguments: readonly string[]) => ({
    once: (event: string, listener: () => void) => listeners.set(event, listener),
  }));
  return { spawnUpdate, listeners };
}

describe('resolveSquirrelStartupAction', () => {
  it('ignores ordinary launches and every platform except Windows', () => {
    expect(
      resolveSquirrelStartupAction('darwin', '--squirrel-install', '/Applications/Varynth'),
    ).toBeUndefined();
    expect(
      resolveSquirrelStartupAction('linux', '--squirrel-uninstall', '/opt/varynth'),
    ).toBeUndefined();
    expect(resolveSquirrelStartupAction('win32', undefined, execPath)).toBeUndefined();
    expect(resolveSquirrelStartupAction('win32', '--squirrel-firstrun', execPath)).toBeUndefined();
    expect(resolveSquirrelStartupAction('win32', 'C:\\Projects', execPath)).toBeUndefined();
  });

  it.each([
    ['--squirrel-install', '--createShortcut=Varynth.exe'],
    ['--squirrel-updated', '--createShortcut=Varynth.exe'],
    ['--squirrel-uninstall', '--removeShortcut=Varynth.exe'],
  ])('maps %s to the installation Update.exe', (command, argument) => {
    expect(resolveSquirrelStartupAction('win32', command, execPath)).toEqual({
      kind: 'run-update',
      executable: updateExe,
      arguments: [argument],
    });
  });

  it('quits an obsolete version without a helper', () => {
    expect(resolveSquirrelStartupAction('win32', '--squirrel-obsolete', execPath)).toEqual({
      kind: 'quit',
    });
  });
});

describe('handleSquirrelStartup', () => {
  it('quits exactly once after Update.exe completes or fails', () => {
    const quit = vi.fn();
    const { spawnUpdate, listeners } = spawned();
    expect(
      handleSquirrelStartup({
        platform: 'win32',
        command: '--squirrel-install',
        execPath,
        quit,
        spawnUpdate,
      }),
    ).toBe(true);
    expect(spawnUpdate).toHaveBeenCalledExactlyOnceWith(updateExe, [
      '--createShortcut=Varynth.exe',
    ]);
    expect(quit).not.toHaveBeenCalled();
    listeners.get('close')?.();
    listeners.get('error')?.();
    expect(quit).toHaveBeenCalledOnce();
  });

  it('removes shortcuts on uninstall and quits obsolete versions immediately', () => {
    const quit = vi.fn();
    const { spawnUpdate } = spawned();
    handleSquirrelStartup({
      platform: 'win32',
      command: '--squirrel-uninstall',
      execPath,
      quit,
      spawnUpdate,
    });
    expect(spawnUpdate).toHaveBeenCalledWith(updateExe, ['--removeShortcut=Varynth.exe']);
    const obsoleteQuit = vi.fn();
    const obsoleteSpawn = vi.fn();
    expect(
      handleSquirrelStartup({
        platform: 'win32',
        command: '--squirrel-obsolete',
        execPath,
        quit: obsoleteQuit,
        spawnUpdate: obsoleteSpawn,
      }),
    ).toBe(true);
    expect(obsoleteQuit).toHaveBeenCalledOnce();
    expect(obsoleteSpawn).not.toHaveBeenCalled();
  });

  it('quits when the helper cannot be spawned', () => {
    const quit = vi.fn();
    handleSquirrelStartup({
      platform: 'win32',
      command: '--squirrel-updated',
      execPath,
      quit,
      spawnUpdate: () => {
        throw new Error('ENOENT');
      },
    });
    expect(quit).toHaveBeenCalledOnce();
  });

  it('lets ordinary launches continue', () => {
    const quit = vi.fn();
    const spawnUpdate = vi.fn();
    expect(
      handleSquirrelStartup({ platform: 'win32', command: undefined, execPath, quit, spawnUpdate }),
    ).toBe(false);
    expect(
      handleSquirrelStartup({
        platform: 'darwin',
        command: '--squirrel-install',
        execPath,
        quit,
        spawnUpdate,
      }),
    ).toBe(false);
    expect(quit).not.toHaveBeenCalled();
    expect(spawnUpdate).not.toHaveBeenCalled();
  });

  it('detects the Squirrel first run on Windows only', () => {
    expect(isSquirrelFirstRun(['Varynth.exe', '--squirrel-firstrun'], 'win32')).toBe(true);
    expect(isSquirrelFirstRun(['Varynth.exe'], 'win32')).toBe(false);
    expect(isSquirrelFirstRun(['Varynth', '--squirrel-firstrun'], 'darwin')).toBe(false);
  });
});
