import { constants, statSync } from 'node:fs';
import { access, stat } from 'node:fs/promises';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NativeExecutable } from './NativeExecutable.js';

vi.mock('node:fs/promises', () => ({ access: vi.fn(), stat: vi.fn() }));

const systemCandidate =
  '/Applications/ChatGPT.app/Contents/Resources/codex-cli/CodexCLI.app/Contents/MacOS/codex';
const personalCandidate =
  '/fixture-home/Applications/ChatGPT.app/Contents/Resources/codex-cli/CodexCLI.app/Contents/MacOS/codex';
const regularFile = statSync(new URL('./NativeExecutable.ts', import.meta.url));
const directory = statSync(new URL('.', import.meta.url));

describe('NativeExecutable', () => {
  beforeEach(() => {
    vi.mocked(stat).mockResolvedValue(regularFile);
    vi.mocked(access).mockResolvedValue(undefined);
  });

  afterEach(() => {
    vi.resetAllMocks();
  });

  it('defers host and filesystem discovery until an explicit native operation', () => {
    const platform = vi.fn<() => NodeJS.Platform>(() => 'darwin');
    const homeDirectory = vi.fn(() => '/fixture-home');

    new NativeExecutable(platform, homeDirectory);

    expect(platform).not.toHaveBeenCalled();
    expect(homeDirectory).not.toHaveBeenCalled();
    expect(stat).not.toHaveBeenCalled();
    expect(access).not.toHaveBeenCalled();
  });

  it.each(['linux', 'win32'] as const)(
    'retains ordinary Synapse discovery on %s without inspecting macOS paths',
    async (platform) => {
      const homeDirectory = vi.fn(() => '/fixture-home');

      expect(await new NativeExecutable(() => platform, homeDirectory).codex()).toBeUndefined();

      expect(homeDirectory).not.toHaveBeenCalled();
      expect(stat).not.toHaveBeenCalled();
      expect(access).not.toHaveBeenCalled();
    },
  );

  it('selects the executable native system bundle binary without using the shell wrapper', async () => {
    const executable = await new NativeExecutable(
      () => 'darwin',
      () => '/fixture-home',
    ).codex();

    expect(executable).toBe(systemCandidate);
    expect(stat).toHaveBeenCalledExactlyOnceWith(systemCandidate);
    expect(access).toHaveBeenCalledExactlyOnceWith(systemCandidate, constants.X_OK);
  });

  it('finds an installation in the host Applications directory when the system bundle is absent', async () => {
    vi.mocked(stat).mockRejectedValueOnce(
      Object.assign(new Error('Missing fixture bundle.'), { code: 'ENOENT' }),
    );

    expect(
      await new NativeExecutable(
        () => 'darwin',
        () => '/fixture-home',
      ).codex(),
    ).toBe(personalCandidate);

    expect(stat).toHaveBeenNthCalledWith(1, systemCandidate);
    expect(stat).toHaveBeenNthCalledWith(2, personalCandidate);
    expect(access).toHaveBeenCalledExactlyOnceWith(personalCandidate, constants.X_OK);
  });

  it('does not select a directory in place of a native executable', async () => {
    vi.mocked(stat).mockResolvedValueOnce(directory);

    expect(
      await new NativeExecutable(
        () => 'darwin',
        () => '/fixture-home',
      ).codex(),
    ).toBe(personalCandidate);

    expect(access).toHaveBeenCalledExactlyOnceWith(personalCandidate, constants.X_OK);
  });

  it('skips a regular file without execution permission and tries the personal installation', async () => {
    vi.mocked(access).mockRejectedValueOnce(
      Object.assign(new Error('Fixture execution denied.'), { code: 'EACCES' }),
    );

    expect(
      await new NativeExecutable(
        () => 'darwin',
        () => '/fixture-home',
      ).codex(),
    ).toBe(personalCandidate);

    expect(access).toHaveBeenNthCalledWith(1, systemCandidate, constants.X_OK);
    expect(access).toHaveBeenNthCalledWith(2, personalCandidate, constants.X_OK);
  });

  it('leaves missing CLI detection to Synapse when neither conventional bundle exists', async () => {
    vi.mocked(stat).mockRejectedValue(
      Object.assign(new Error('Missing fixture bundle.'), { code: 'ENOENT' }),
    );

    expect(
      await new NativeExecutable(
        () => 'darwin',
        () => '/fixture-home',
      ).codex(),
    ).toBeUndefined();

    expect(stat).toHaveBeenCalledTimes(2);
    expect(access).not.toHaveBeenCalled();
  });

  it('does not return either bundle when both native binaries are inaccessible', async () => {
    vi.mocked(access).mockRejectedValue(
      Object.assign(new Error('Fixture execution denied.'), { code: 'EACCES' }),
    );

    expect(
      await new NativeExecutable(
        () => 'darwin',
        () => '/fixture-home',
      ).codex(),
    ).toBeUndefined();

    expect(access).toHaveBeenCalledTimes(2);
  });
});
