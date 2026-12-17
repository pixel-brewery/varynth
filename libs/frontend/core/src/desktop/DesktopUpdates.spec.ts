import '@angular/compiler';
import { DestroyRef, DOCUMENT, Injector } from '@angular/core';
import { describe, expect, it, vi } from 'vitest';
import { DesktopUpdates } from './DesktopUpdates';
import { parseDesktopUpdateState, type IDesktopUpdateBridge } from './DesktopUpdateState';

const idle = { currentVersion: '1.2.3', channel: 'stable', kind: 'idle' } as const;
const available = { ...idle, kind: 'available', targetVersion: '1.3.0' } as const;
const ready = {
  ...idle,
  kind: 'ready',
  targetVersion: '1.3.0',
  downloadedAt: '2026-12-17T10:00:00.000Z',
} as const;

function setup(host?: unknown) {
  const destroy: (() => void)[] = [];
  const injector = Injector.create({
    providers: [
      DesktopUpdates,
      {
        provide: DOCUMENT,
        useValue: { defaultView: host === undefined ? {} : { varynthHost: host } },
      },
      {
        provide: DestroyRef,
        useValue: { onDestroy: (callback: () => void) => destroy.push(callback) },
      },
    ],
  });
  return {
    updates: injector.get(DesktopUpdates),
    destroy: () => {
      destroy.forEach((run) => run());
      injector.destroy();
    },
  };
}

function bridge(initial: unknown = available) {
  let listener: ((state: unknown) => void) | undefined;
  const unsubscribe = vi.fn();
  const api = {
    get: vi.fn(async () => initial),
    check: vi.fn(async (): Promise<unknown> => idle),
    download: vi.fn(async (): Promise<unknown> => ({ outcome: 'started' })),
    setChannel: vi.fn(async (channel: string): Promise<unknown> => ({
      accepted: true,
      state: { ...idle, channel },
    })),
    install: vi.fn(async (): Promise<unknown> => ({ outcome: 'deferred' })),
    subscribe: vi.fn((next: (state: unknown) => void) => {
      listener = next;
      return unsubscribe;
    }),
  } satisfies IDesktopUpdateBridge;
  return { api, push: (state: unknown) => listener?.(state), unsubscribe };
}

describe('DesktopUpdates', () => {
  it('stays unsupported and silent in the browser', async () => {
    const { updates } = setup();
    expect(updates.supported).toBe(false);
    await updates.initialize();
    await updates.check();
    expect(updates.state()).toBeUndefined();
  });

  it('reads and follows validated host state, ignoring malformed pushes', async () => {
    const host = bridge();
    const { updates, destroy } = setup({ kind: 'desktop', platform: 'darwin', updates: host.api });
    expect(updates.supported).toBe(true);
    await updates.initialize();
    await updates.initialize();
    expect(host.api.get).toHaveBeenCalledOnce();
    expect(updates.state()).toEqual(available);
    host.push({ ...available, kind: 'downloading', progress: 0.4 });
    expect(updates.state()).toMatchObject({ kind: 'downloading', progress: 0.4 });
    host.push({ ...available, kind: 'downloading', progress: 7 });
    host.push({ kind: 'idle' });
    expect(updates.state()).toMatchObject({ kind: 'downloading', progress: 0.4 });
    destroy();
    expect(host.unsubscribe).toHaveBeenCalledOnce();
  });

  it('reports up-to-date after an explicit check and the refused channel change', async () => {
    const host = bridge(idle);
    const { updates } = setup({ kind: 'desktop', platform: 'darwin', updates: host.api });
    await updates.initialize();
    await updates.check();
    expect(updates.notice()).toBe('up-to-date');
    host.api.setChannel.mockResolvedValueOnce({ accepted: false, state: idle });
    await updates.setChannel('canary');
    expect(updates.notice()).toBe('channel-busy');
    await updates.setChannel('canary');
    expect(updates.state()?.channel).toBe('canary');
    expect(updates.notice()).toBe('channel-changed');
  });

  it('starts downloads, reports deferral and contract violations', async () => {
    const host = bridge();
    const { updates } = setup({ kind: 'desktop', platform: 'win32', updates: host.api });
    await updates.initialize();
    await updates.download();
    expect(host.api.download).toHaveBeenCalledOnce();
    expect(updates.busy()).toBe(false);
    host.push(ready);
    await updates.install();
    expect(updates.notice()).toBe('install-deferred');
    host.api.install.mockResolvedValueOnce({ outcome: 'installing', path: '/tmp/x' } as never);
    host.api.install.mockResolvedValueOnce({ outcome: 'opened' });
    await updates.install();
    await updates.install();
    expect(updates.notice()).toBe('request-failed');
  });

  it('accepts only bounded update states', () => {
    expect(parseDesktopUpdateState(ready)).toEqual(ready);
    expect(parseDesktopUpdateState({ ...available, targetVersion: '../1' })).toBeUndefined();
    expect(parseDesktopUpdateState({ ...idle, channel: 'nightly' })).toBeUndefined();
    expect(parseDesktopUpdateState({ ...idle, kind: 'failed', code: 'RAW' })).toBeUndefined();
  });
});
