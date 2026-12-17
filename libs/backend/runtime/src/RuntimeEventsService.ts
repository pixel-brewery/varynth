// #region Imports
import {
  Inject,
  Injectable,
  type MessageEvent,
  type OnModuleDestroy,
  type OnModuleInit,
} from '@nestjs/common';
import { SseHub } from '@pixel-brewery/archipel-platform-core';
import { LocalHostAccess } from '@varynth/backend-core';
import type { Request } from 'express';
import { Observable, Subscription } from 'rxjs';
import { RuntimeEventSource } from './events/RuntimeEventSource.js';
// #endregion

/**
 * Bridges composed post-commit invalidations into one session-scoped SSE transport.
 *
 * @public
 */
@Injectable()
export class RuntimeEventsService implements OnModuleInit, OnModuleDestroy {
  // #region Fields
  private readonly _sources = new Subscription();
  private readonly _clients = new Set<() => void>();
  private _closed = false;
  // #endregion

  // #region Ctor

  /**
   * Receives a producer port without depending on feature implementation types.
   *
   * @param events - Composed post-commit producer.
   * @param hub - Published platform event hub.
   * @param access - Canonical local session and cancellation owner.
   * @public
   */
  public constructor(
    @Inject(RuntimeEventSource) private readonly _events: RuntimeEventSource,
    @Inject(SseHub) private readonly _hub: SseHub,
    @Inject(LocalHostAccess) private readonly _access: LocalHostAccess,
  ) {}
  // #endregion

  // #region Methods

  /**
   * Connects producers once during the actual application initialization lifecycle.
   *
   * @public
   */
  public onModuleInit(): void {
    this._sources.add(
      this._events.events.subscribe((event) => this._hub.emitEvent('workspace', event)),
    );
  }

  /**
   * Observes bounded advisory events; reconnecting consumers reread authoritative heads.
   *
   * @param request - Existing authenticated session context.
   * @returns A stream closed on logout, limits, disconnect or application disposal.
   * @public
   */
  public observe(request: Request): Observable<MessageEvent> {
    const signal = this._access.getSessionSignal(request);
    return new Observable<MessageEvent>((subscriber) => {
      if (this._closed || signal.aborted) {
        subscriber.complete();
        return;
      }
      if (this._clients.size >= 128) {
        subscriber.error(new Error('The local event connection limit was reached.'));
        return;
      }
      const complete = (): void => subscriber.complete();
      this._clients.add(complete);
      signal.addEventListener('abort', complete, { once: true });
      let frames = 0;
      const source = this._hub.getObservable('workspace').subscribe({
        next: (event) => {
          subscriber.next({ data: event });
          frames += 1;
          // Bound even a slow client's transport queue. Reconnect rereads current heads.
          if (frames >= 512) subscriber.complete();
        },
        error: (error: unknown) => subscriber.error(error),
        complete,
      });
      // A ready frame establishes the stream before any feature mutation can be observed.
      subscriber.next({ data: { action: 'runtime:ready', payload: { version: 1 } } });
      return () => {
        source.unsubscribe();
        signal.removeEventListener('abort', complete);
        this._clients.delete(complete);
      };
    });
  }

  /**
   * Stops producer forwarding and completes every owned client stream.
   *
   * @public
   */
  public onModuleDestroy(): void {
    this._closed = true;
    this._sources.unsubscribe();
    for (const complete of this._clients) complete();
    this._clients.clear();
  }
  // #endregion
}
