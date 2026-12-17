import { Observable, Subject } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { abortableRequest } from './abortableRequest';

describe('abortableRequest', () => {
  it('does not subscribe or start HTTP work when cancellation already happened', async () => {
    const controller = new AbortController();
    controller.abort();
    const subscribed = vi.fn();
    await expect(
      abortableRequest(
        new Observable(() => {
          subscribed();
        }),
        controller.signal,
      ),
    ).rejects.toThrow('PLUGIN_CANCELLED');
    expect(subscribed).not.toHaveBeenCalled();
  });
  it('unsubscribes pending work immediately and never accepts a late result', async () => {
    const source = new Subject<string>();
    const disposed = vi.fn();
    const accepted = vi.fn();
    const controlled = new Observable<string>((subscriber) => {
      const subscription = source.subscribe(subscriber);
      return () => {
        disposed();
        subscription.unsubscribe();
      };
    });
    const controller = new AbortController();
    const result = abortableRequest(controlled, controller.signal);
    void result.then(accepted, () => undefined);
    controller.abort();
    source.next('late proposal');
    await expect(result).rejects.toThrow('PLUGIN_CANCELLED');
    expect(disposed).toHaveBeenCalledOnce();
    expect(accepted).not.toHaveBeenCalled();
  });
});
