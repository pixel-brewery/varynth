import { EventEmitter } from 'node:events';
import { describe, expect, it, vi } from 'vitest';
import type { ILocalRuntimeHandle } from '../ILocalRuntimeHandle.js';
import { runRuntimeHost } from './runRuntimeHost.js';

function deferred<T>(): { promise: Promise<T>; resolve: (value: T) => void } {
  let resolve!: (value: T) => void;
  return {
    promise: new Promise<T>((complete) => {
      resolve = complete;
    }),
    resolve: (value) => resolve(value),
  };
}

function runtime(reused = false): ILocalRuntimeHandle {
  const terminal = deferred<void>();
  return {
    origin: 'http://127.0.0.1:4180',
    dataDirectory: '/controlled-fixture',
    instanceId: 'controlled-fixture',
    reused,
    stopped: reused ? Promise.resolve() : terminal.promise,
    requestLaunchUrl: vi.fn(async () => 'private-fixture-launch'),
    stop: vi.fn(async () => terminal.resolve()),
  };
}

describe('runRuntimeHost', () => {
  it.each(['SIGINT', 'SIGTERM', 'disconnect', 'message'])(
    'retains an early %s through initialization, then closes without issuing a launch capability',
    async (event) => {
      const signals = new EventEmitter();
      const initialized = deferred<ILocalRuntimeHandle>();
      const owned = runtime();
      const publish = vi.fn();
      const booting = vi.fn(() => expect(signals.listenerCount('message')).toBe(1));
      const running = runRuntimeHost({
        signals,
        start: () => initialized.promise,
        acknowledgeBooting: booting,
        publishLaunch: publish,
      });
      signals.emit(event, { type: 'varynth:shutdown', version: 1 });
      expect(owned.stop).not.toHaveBeenCalled();
      initialized.resolve(owned);
      await running;
      expect(booting).toHaveBeenCalledOnce();
      expect(owned.stop).toHaveBeenCalledOnce();
      expect(owned.requestLaunchUrl).not.toHaveBeenCalled();
      expect(publish).not.toHaveBeenCalled();
      for (const signal of ['SIGINT', 'SIGTERM', 'disconnect', 'message'])
        expect(signals.listenerCount(signal)).toBe(0);
    },
  );

  it('does not publish a launch URL when stop arrives while that capability is being prepared', async () => {
    const signals = new EventEmitter();
    const requested = deferred<void>();
    const launch = deferred<string>();
    const owned = runtime();
    owned.requestLaunchUrl = vi.fn(() => {
      requested.resolve();
      return launch.promise;
    });
    const publish = vi.fn();
    const running = runRuntimeHost({ signals, start: async () => owned, publishLaunch: publish });
    await requested.promise;
    signals.emit('message', { type: 'varynth:shutdown', version: 1 });
    launch.resolve('never-published-private-capability');
    await running;
    expect(publish).not.toHaveBeenCalled();
    expect(owned.stop).toHaveBeenCalledOnce();
  });

  it('does not stop an existing owner when its attach bootstrap is cancelled', async () => {
    const signals = new EventEmitter();
    const initialized = deferred<ILocalRuntimeHandle>();
    const existing = runtime(true);
    const running = runRuntimeHost({
      signals,
      start: () => initialized.promise,
      publishLaunch: vi.fn(),
    });
    signals.emit('disconnect');
    initialized.resolve(existing);
    await running;
    expect(existing.stop).not.toHaveBeenCalled();
    expect(existing.requestLaunchUrl).not.toHaveBeenCalled();
  });

  it('does not initialize storage after an already disconnected parent is discovered', async () => {
    const start = vi.fn(async () => runtime());
    await runRuntimeHost({ signals: new EventEmitter(), start, isDisconnected: () => true });
    expect(start).not.toHaveBeenCalled();
  });
});
