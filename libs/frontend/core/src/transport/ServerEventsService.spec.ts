import '@angular/compiler';
import { DestroyRef, DOCUMENT, Injector } from '@angular/core';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ServerEventsService } from './ServerEventsService';

class ControlledEventSource {
  public static instances: ControlledEventSource[] = [];
  public onopen: (() => void) | null = null;
  public onmessage: ((event: { data: string }) => void) | null = null;
  public onerror: (() => void) | null = null;
  public readonly close = vi.fn();
  public constructor(
    public readonly url: string,
    public readonly options: EventSourceInit,
  ) {
    ControlledEventSource.instances.push(this);
  }
}

function createService() {
  ControlledEventSource.instances = [];
  vi.stubGlobal('EventSource', ControlledEventSource);
  let dispose: (() => void) | undefined;
  const injector = Injector.create({
    providers: [
      ServerEventsService,
      { provide: DOCUMENT, useValue: { baseURI: 'http://127.0.0.1:4180/projects' } },
      {
        provide: DestroyRef,
        useValue: {
          onDestroy: (callback: () => void) => {
            dispose = callback;
          },
        },
      },
    ],
  });
  return {
    service: injector.get(ServerEventsService),
    dispose: () => {
      dispose?.();
      injector.destroy();
    },
  };
}

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('ServerEventsService', () => {
  it('uses one authenticated stream and unwraps the actual platform event envelope', () => {
    const { service, dispose } = createService();
    const received: unknown[] = [];
    service.events.subscribe((event) => received.push(event));
    service.start();
    service.start();
    expect(ControlledEventSource.instances).toHaveLength(1);
    const source = ControlledEventSource.instances[0]!;
    expect(source.url).toBe('http://127.0.0.1:4180/api/events');
    expect(source.options.withCredentials).toBe(true);
    source.onopen?.();
    expect(service.connectionEpoch()).toBe(1);
    const payload = {
      type: 'projects.invalidated',
      projectId: 'project',
      revision: 2,
      reason: 'token',
    };
    source.onmessage?.({ data: JSON.stringify({ action: 'projects:invalidated', payload }) });
    source.onmessage?.({ data: 'not JSON' });
    source.onmessage?.({ data: JSON.stringify(payload) });
    expect(received).toEqual([payload]);
    dispose();
    expect(source.close).toHaveBeenCalledOnce();
  });

  it('ignores callbacks from the stream replaced by explicit retry', () => {
    const { service, dispose } = createService();
    const received: unknown[] = [];
    service.events.subscribe((event) => received.push(event));
    service.start();
    const old = ControlledEventSource.instances[0]!;
    service.retry();
    old.onopen?.();
    old.onerror?.();
    old.onmessage?.({ data: '{"action":"projects:invalidated","payload":{}}' });
    expect(service.status()).toBe('connecting');
    expect(service.connectionEpoch()).toBe(0);
    expect(received).toEqual([]);
    ControlledEventSource.instances[1]!.onopen?.();
    expect(service.status()).toBe('connected');
    dispose();
  });

  it('bounds failed reconnects and cancels pending timers when disposed', async () => {
    vi.useFakeTimers();
    vi.spyOn(Math, 'random').mockReturnValue(0.5);
    const { service, dispose } = createService();
    service.start();
    for (let attempt = 0; attempt < 11; attempt++) {
      ControlledEventSource.instances.at(-1)!.onerror?.();
      await vi.advanceTimersByTimeAsync(36_000);
    }
    expect(ControlledEventSource.instances).toHaveLength(11);
    expect(service.status()).toBe('disconnected');
    service.retry();
    ControlledEventSource.instances.at(-1)!.onerror?.();
    dispose();
    await vi.advanceTimersByTimeAsync(36_000);
    expect(ControlledEventSource.instances).toHaveLength(12);
  });
});
