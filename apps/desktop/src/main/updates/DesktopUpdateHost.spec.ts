import { describe, expect, it, vi } from 'vitest';
import type { IInstallerUpdateFeed } from './InstallerUpdateFeed.js';
import { DesktopUpdateHost, type IDesktopUpdateHostOptions } from './DesktopUpdateHost.js';
import { UpdateCoordinator } from './UpdateCoordinator.js';

const installer = {
  version: '1.3.0',
  fileName: 'Varynth-darwin-arm64-1.3.0.dmg',
  bytes: 10,
  sha256: 'a'.repeat(64),
  downloadUrl:
    'https://github.com/pixel-brewery/varynth/releases/download/v1.3.0/Varynth-darwin-arm64-1.3.0.dmg',
};

async function setup(overrides: Partial<IDesktopUpdateHostOptions> = {}, ready = true) {
  const order: string[] = [];
  const feed = {
    check: vi.fn<IInstallerUpdateFeed['check']>().mockResolvedValue(installer),
    download: vi
      .fn<IInstallerUpdateFeed['download']>()
      .mockResolvedValue('/private/updates/1/a.dmg'),
    verify: vi.fn<IInstallerUpdateFeed['verify']>(async () => {
      order.push('verify');
    }),
    launch: vi.fn<IInstallerUpdateFeed['launch']>(async () => {
      order.push('launch');
    }),
  };
  const coordinator = new UpdateCoordinator({
    feed,
    currentVersion: '1.2.3',
    channel: 'stable',
    packaged: true,
    platform: 'darwin',
    architecture: 'arm64',
    setTimer: () => ({}),
    clearTimer: () => undefined,
  });
  if (ready) {
    await coordinator.check();
    coordinator.download();
    await vi.waitFor(() => expect(coordinator.snapshot().kind).toBe('ready'));
  }
  const options = {
    coordinator,
    persistChannel: vi.fn<(channel: 'stable' | 'canary') => void>(),
    confirmInstall: vi.fn(async () => {
      order.push('confirm');
      return true;
    }),
    stopRuntime: vi.fn(async () => {
      order.push('stop');
      return true;
    }),
    quit: vi.fn(() => {
      order.push('quit');
    }),
    reportFailure: vi.fn((failure: 'runtime-stop' | 'installer-open') => {
      order.push(failure);
    }),
    ...overrides,
  };
  return { host: new DesktopUpdateHost(options), options, order, feed, coordinator };
}

describe('DesktopUpdateHost', () => {
  it('confirms, verifies, stops the owned runtime, opens the installer and then quits', async () => {
    const { host, order } = await setup();
    const first = host.install();
    expect(host.install()).toBe(first);
    expect(await first).toEqual({ outcome: 'installing' });
    expect(order).toEqual(['confirm', 'verify', 'stop', 'launch', 'quit']);
  });

  it('keeps the ready update and the runtime when the person chooses Later', async () => {
    const { host, options, coordinator } = await setup({ confirmInstall: async () => false });
    expect(await host.install()).toEqual({ outcome: 'deferred' });
    expect(options.stopRuntime).not.toHaveBeenCalled();
    expect(options.quit).not.toHaveBeenCalled();
    expect(coordinator.snapshot().kind).toBe('ready');
  });

  it('does not stop the runtime when the installer no longer verifies', async () => {
    const { host, options, feed, coordinator } = await setup();
    feed.verify.mockRejectedValueOnce(new Error('changed'));
    expect(await host.install()).toEqual({ outcome: 'not-ready' });
    expect(options.stopRuntime).not.toHaveBeenCalled();
    expect(coordinator.snapshot()).toMatchObject({ kind: 'failed', code: 'INSTALL_FAILED' });
  });

  it('does not open the installer after unconfirmed runtime cleanup', async () => {
    const { host, order } = await setup({
      stopRuntime: async () => {
        order.push('stop');
        return false;
      },
    });
    expect(await host.install()).toEqual({ outcome: 'installing' });
    expect(order).toEqual(['confirm', 'verify', 'stop', 'runtime-stop', 'quit']);
  });

  it('reports an installer that cannot be opened and still quits the stopped host', async () => {
    const { host, order, feed } = await setup();
    feed.launch.mockRejectedValueOnce(new Error('no handler'));
    expect(await host.install()).toEqual({ outcome: 'installing' });
    expect(order).toEqual(['confirm', 'verify', 'stop', 'installer-open', 'quit']);
  });

  it('answers not-ready without any dialog when no update is ready', async () => {
    const { host, options } = await setup({}, false);
    expect(await host.install()).toEqual({ outcome: 'not-ready' });
    expect(options.confirmInstall).not.toHaveBeenCalled();
  });

  it('validates and persists channel intents', async () => {
    const { host, options } = await setup({}, false);
    expect(host.setChannel({ channel: 'nightly' }).accepted).toBe(false);
    expect(host.setChannel({ channel: 'canary', path: '/tmp' }).accepted).toBe(false);
    expect(host.setChannel('canary').accepted).toBe(false);
    expect(options.persistChannel).not.toHaveBeenCalled();
    expect(host.setChannel({ channel: 'canary' })).toMatchObject({
      accepted: true,
      state: { channel: 'canary' },
    });
    expect(options.persistChannel).toHaveBeenCalledExactlyOnceWith('canary');
  });

  it('reports download start only for an available installer', async () => {
    const { host } = await setup({}, false);
    expect(host.download()).toEqual({ outcome: 'not-available' });
    await host.check();
    expect(host.download()).toEqual({ outcome: 'started' });
  });
});
