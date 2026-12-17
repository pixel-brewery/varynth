import { describe, expect, it, vi } from 'vitest';
import type { UpdateState } from '../../contracts/UpdateContract.js';
import type { IInstallerUpdate, IInstallerUpdateFeed } from './InstallerUpdateFeed.js';
import {
  channelCheckDelay,
  checkInterval,
  initialCheckDelay,
  UpdateCoordinator,
  type IUpdateCoordinatorOptions,
} from './UpdateCoordinator.js';

const installer: IInstallerUpdate = {
  version: '1.3.0',
  fileName: 'Varynth-darwin-arm64-1.3.0.dmg',
  bytes: 1000,
  sha256: 'a'.repeat(64),
  downloadUrl:
    'https://github.com/pixel-brewery/varynth/releases/download/v1.3.0/Varynth-darwin-arm64-1.3.0.dmg',
};

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<T>((done, fail) => {
    resolve = done;
    reject = fail;
  });
  return { promise, resolve, reject };
}

function setup(overrides: Partial<IUpdateCoordinatorOptions> = {}) {
  let clock = Date.parse('2026-12-17T10:00:00.000Z');
  const timers: { callback: () => void; milliseconds: number; cleared: boolean }[] = [];
  const feed = {
    check: vi.fn<IInstallerUpdateFeed['check']>().mockResolvedValue(installer),
    download: vi.fn<IInstallerUpdateFeed['download']>(),
    verify: vi.fn<IInstallerUpdateFeed['verify']>().mockResolvedValue(undefined),
    launch: vi.fn<IInstallerUpdateFeed['launch']>().mockResolvedValue(undefined),
  };
  const coordinator = new UpdateCoordinator({
    feed,
    currentVersion: '1.2.3',
    channel: 'stable',
    packaged: true,
    platform: 'darwin',
    architecture: 'arm64',
    now: () => new Date(clock),
    setTimer: (callback, milliseconds) => {
      const timer = { callback, milliseconds, cleared: false };
      timers.push(timer);
      return timer;
    },
    clearTimer: (timer) => {
      (timer as { cleared: boolean }).cleared = true;
    },
    ...overrides,
  });
  const states: UpdateState[] = [];
  coordinator.subscribe((state) => states.push(state));
  return {
    coordinator,
    feed,
    states,
    timers,
    advance: (milliseconds: number) => {
      clock += milliseconds;
    },
    pending: () => timers.filter((timer) => !timer.cleared),
    fire: () => {
      const timer = timers.find((candidate) => !candidate.cleared)!;
      timer.cleared = true;
      timer.callback();
    },
  };
}

describe('UpdateCoordinator', () => {
  it.each([
    [{ packaged: false }, 'development'],
    [{ platform: 'linux' as const }, 'unsupported-platform'],
    [{ architecture: 'x64' }, 'unsupported-architecture'],
    [{ feed: undefined }, 'not-configured'],
  ])('reports an explicit disabled reason and never schedules checks', async (options, reason) => {
    const { coordinator, feed, timers } = setup(options);
    expect(coordinator.snapshot()).toMatchObject({ kind: 'disabled', reason });
    coordinator.start();
    coordinator.wake();
    await coordinator.check();
    expect(timers).toHaveLength(0);
    expect(feed.check).not.toHaveBeenCalled();
  });

  it('offers a newer installer and returns to idle for the running or an older version', async () => {
    const { coordinator, feed, states } = setup();
    expect(await coordinator.check()).toMatchObject({
      kind: 'available',
      targetVersion: '1.3.0',
      lastCheckedAt: '2026-12-17T10:00:00.000Z',
    });
    expect(states.map((state) => state.kind)).toEqual(['checking', 'available']);
    feed.check.mockResolvedValueOnce({ ...installer, version: '1.2.3' });
    expect(await coordinator.check()).toMatchObject({ kind: 'idle' });
    feed.check.mockResolvedValueOnce(undefined);
    expect(await coordinator.check()).toMatchObject({ kind: 'idle' });
    expect(coordinator.download()).toBe(false);
  });

  it('publishes a fixed failure code without raw errors', async () => {
    const { coordinator, feed } = setup();
    feed.check.mockRejectedValueOnce(new Error('https://secret.example/installer.json 500'));
    expect(await coordinator.check()).toEqual({
      currentVersion: '1.2.3',
      channel: 'stable',
      kind: 'failed',
      code: 'CHECK_FAILED',
    });
  });

  it('schedules the first check after launch, then hourly, and checks on wake', async () => {
    const { coordinator, feed, pending, fire } = setup();
    coordinator.start();
    expect(pending().map((timer) => timer.milliseconds)).toEqual([initialCheckDelay]);
    fire();
    await vi.waitFor(() =>
      expect(pending().map((timer) => timer.milliseconds)).toEqual([checkInterval]),
    );
    expect(feed.check).toHaveBeenCalledOnce();
    coordinator.wake();
    expect(pending().map((timer) => timer.milliseconds)).toEqual([0]);
    fire();
    await vi.waitFor(() => expect(feed.check).toHaveBeenCalledTimes(2));
    await vi.waitFor(() =>
      expect(pending().map((timer) => timer.milliseconds)).toEqual([checkInterval]),
    );
    coordinator.dispose();
    expect(pending()).toHaveLength(0);
  });

  it('uses the shorter first-check delay after an installer first run', () => {
    const { coordinator, pending } = setup();
    coordinator.start(10_000);
    expect(pending().map((timer) => timer.milliseconds)).toEqual([10_000]);
  });

  it('changes the channel, discards earlier offers and checks the new channel shortly after', async () => {
    const { coordinator, feed, pending, fire } = setup();
    await coordinator.check();
    const result = coordinator.setChannel('canary');
    expect(result).toEqual({
      accepted: true,
      state: { currentVersion: '1.2.3', channel: 'canary', kind: 'idle' },
    });
    expect(coordinator.download()).toBe(false);
    expect(pending().map((timer) => timer.milliseconds)).toEqual([channelCheckDelay]);
    fire();
    await vi.waitFor(() => expect(feed.check).toHaveBeenLastCalledWith('canary'));
    expect(() => coordinator.setChannel('nightly')).toThrow();
  });

  it('refuses a channel change while a check is active and ignores stale results', async () => {
    const { coordinator, feed } = setup();
    const check = deferred<IInstallerUpdate | undefined>();
    feed.check.mockReturnValueOnce(check.promise);
    const running = coordinator.check();
    expect(coordinator.setChannel('canary')).toMatchObject({
      accepted: false,
      state: { kind: 'checking', channel: 'stable' },
    });
    check.resolve(installer);
    expect(await running).toMatchObject({ kind: 'available' });
  });

  it('downloads with whole-percent progress at most every 150 ms and becomes ready', async () => {
    const { coordinator, feed, states, advance } = setup();
    const download = deferred<string>();
    let progress!: (received: number) => void;
    feed.download.mockImplementation((_installer, options) => {
      progress = options.onProgress;
      return download.promise;
    });
    await coordinator.check();
    expect(coordinator.download()).toBe(true);
    expect(coordinator.download()).toBe(true);
    expect(feed.download).toHaveBeenCalledOnce();
    advance(100);
    progress(500);
    advance(100);
    progress(505);
    advance(200);
    progress(509);
    advance(200);
    download.resolve('/private/varynth-updates/1.3.0-x/Varynth-darwin-arm64-1.3.0.dmg');
    await vi.waitFor(() => expect(coordinator.snapshot().kind).toBe('ready'));
    expect(
      states.filter((state) => state.kind === 'downloading').map((state) => state.progress),
    ).toEqual([0, 0.5]);
    expect(coordinator.snapshot()).toMatchObject({
      kind: 'ready',
      targetVersion: '1.3.0',
      downloadedAt: '2026-12-17T10:00:00.600Z',
    });
    expect(JSON.stringify(states)).not.toMatch(/varynth-updates|github|aaaa/);
    expect(await coordinator.check()).toMatchObject({ kind: 'ready' });
  });

  it('reports a failed download and offers the update again on the next check', async () => {
    const { coordinator, feed } = setup();
    feed.download.mockRejectedValueOnce(new Error('checksum'));
    await coordinator.check();
    coordinator.download();
    await vi.waitFor(() =>
      expect(coordinator.snapshot()).toMatchObject({ kind: 'failed', code: 'DOWNLOAD_FAILED' }),
    );
    expect(coordinator.download()).toBe(false);
    expect(await coordinator.check()).toMatchObject({ kind: 'available' });
  });

  it('verifies and opens only the downloaded installer, failing closed', async () => {
    const { coordinator, feed } = setup();
    expect(await coordinator.verifyReady()).toBe(false);
    feed.download.mockResolvedValue('/private/varynth-updates/1.3.0-x/file.dmg');
    await coordinator.check();
    coordinator.download();
    await vi.waitFor(() => expect(coordinator.snapshot().kind).toBe('ready'));
    expect(await coordinator.verifyReady()).toBe(true);
    expect(feed.verify).toHaveBeenCalledWith(
      installer,
      '/private/varynth-updates/1.3.0-x/file.dmg',
    );
    coordinator.suspend();
    expect(await coordinator.launchInstaller()).toBe(true);
    expect(feed.launch).toHaveBeenCalledWith('/private/varynth-updates/1.3.0-x/file.dmg');
    feed.launch.mockRejectedValueOnce(new Error('open failed'));
    expect(await coordinator.launchInstaller()).toBe(false);
    expect(coordinator.snapshot()).toMatchObject({ kind: 'failed', code: 'INSTALL_FAILED' });
  });

  it('publishes INSTALL_FAILED when the downloaded installer changed', async () => {
    const { coordinator, feed } = setup();
    feed.download.mockResolvedValue('/private/varynth-updates/1.3.0-x/file.dmg');
    feed.verify.mockRejectedValueOnce(new Error('changed'));
    await coordinator.check();
    coordinator.download();
    await vi.waitFor(() => expect(coordinator.snapshot().kind).toBe('ready'));
    expect(await coordinator.verifyReady()).toBe(false);
    expect(coordinator.snapshot()).toMatchObject({ kind: 'failed', code: 'INSTALL_FAILED' });
    expect(await coordinator.launchInstaller()).toBe(false);
    expect(feed.launch).not.toHaveBeenCalled();
  });

  it('aborts a running download on dispose without publishing a failure', async () => {
    const { coordinator, feed, states } = setup();
    let signal!: AbortSignal;
    feed.download.mockImplementation(
      (_installer, options) =>
        new Promise((_resolve, reject) => {
          signal = options.signal;
          options.signal.addEventListener('abort', () => reject(new Error('aborted')));
        }),
    );
    await coordinator.check();
    coordinator.download();
    coordinator.dispose();
    expect(signal.aborted).toBe(true);
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(states.at(-1)?.kind).toBe('downloading');
  });
});
