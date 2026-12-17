import { DOCUMENT, DestroyRef, inject, Injectable, signal } from '@angular/core';
import { Subject } from 'rxjs';

/** One authenticated push transport per window, with bounded reconnection and no data polling. */
@Injectable({ providedIn: 'root' })
export class ServerEventsService {
  private readonly _document = inject(DOCUMENT);
  private readonly _destroy = inject(DestroyRef);
  private readonly _events = new Subject<unknown>();
  private readonly _epoch = signal(0);
  private readonly _status = signal<'connecting' | 'connected' | 'disconnected'>('disconnected');
  private _source?: EventSource;
  private _timer?: ReturnType<typeof setTimeout>;
  private _attempt = 0;
  private _closed = false;
  public readonly events = this._events.asObservable();
  public readonly connectionEpoch = this._epoch.asReadonly();
  public readonly status = this._status.asReadonly();
  public constructor() {
    this._destroy.onDestroy(() => this.close());
  }
  public start(): void {
    if (!this._source && !this._closed) this.connect();
  }
  public retry(): void {
    if (this._closed) return;
    clearTimeout(this._timer);
    this._attempt = 0;
    this._source?.close();
    this._source = undefined;
    this.connect();
  }
  private connect(): void {
    this._status.set('connecting');
    const origin = new URL(this._document.baseURI).origin;
    const source = new EventSource(origin + '/api/events', { withCredentials: true });
    this._source = source;
    source.onopen = () => {
      if (this._source !== source || this._closed) return;
      this._attempt = 0;
      this._status.set('connected');
      this._epoch.update((value) => value + 1);
    };
    source.onmessage = (event) => {
      if (this._source !== source || this._closed) return;
      if (typeof event.data !== 'string' || event.data.length > 65536) return;
      try {
        const frame: unknown = JSON.parse(event.data);
        if (
          typeof frame === 'object' &&
          frame !== null &&
          'action' in frame &&
          typeof frame.action === 'string' &&
          frame.action.length <= 160 &&
          'payload' in frame
        )
          this._events.next(frame.payload);
      } catch {
        /* Malformed messages never become application state. */
      }
    };
    source.onerror = () => {
      if (this._source !== source || this._closed) return;
      source.close();
      if (this._source === source) this._source = undefined;
      this._status.set('disconnected');
      if (this._closed || this._attempt >= 10) return;
      const delay = Math.min(30000, 500 * 2 ** this._attempt++) * (0.8 + Math.random() * 0.4);
      this._timer = setTimeout(() => this.connect(), delay);
    };
  }
  private close(): void {
    this._closed = true;
    clearTimeout(this._timer);
    this._source?.close();
    this._source = undefined;
    this._events.complete();
  }
}
