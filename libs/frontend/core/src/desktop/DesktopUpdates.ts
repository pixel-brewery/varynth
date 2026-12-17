// #region Imports
import { DestroyRef, DOCUMENT, inject, Injectable, signal } from '@angular/core';
import {
  parseDesktopUpdateState,
  type DesktopUpdateChannel,
  type DesktopUpdateState,
  type IDesktopUpdateBridge,
} from './DesktopUpdateState';
// #endregion

/** Result of the latest explicit update intent, rendered by the owning view. */
export type DesktopUpdateNotice =
  | 'up-to-date'
  | 'channel-changed'
  | 'channel-busy'
  | 'install-deferred'
  | 'not-available'
  | 'request-failed';

/**
 * Shares the desktop host's update state with the shell action and the settings card. The
 * browser surface has no bridge and therefore no update state.
 */
@Injectable({ providedIn: 'root' })
export class DesktopUpdates {
  // #region Fields
  private readonly _document = inject(DOCUMENT);
  private readonly _bridge = this.resolveBridge();
  private readonly _state = signal<DesktopUpdateState | undefined>(undefined);
  private readonly _busy = signal(false);
  private readonly _notice = signal<DesktopUpdateNotice | undefined>(undefined);
  private _initializing: Promise<void> | undefined;
  private _unsubscribe: (() => void) | undefined;
  // #endregion

  public constructor() {
    inject(DestroyRef).onDestroy(() => this._unsubscribe?.());
  }

  // #region Properties
  /** Whether this surface is a desktop host with in-app update support. */
  public readonly supported = this._bridge !== undefined;
  public readonly state = this._state.asReadonly();
  public readonly busy = this._busy.asReadonly();
  public readonly notice = this._notice.asReadonly();
  // #endregion

  // #region Methods
  public initialize(): Promise<void> {
    this._initializing ??= this.initializeOnce();
    return this._initializing;
  }

  public async check(): Promise<void> {
    const current = this._state();
    if (!current || current.kind === 'disabled' || current.kind === 'ready') return;
    await this.run(async (bridge) => {
      const state = this.apply(await bridge.check());
      if (state?.kind === 'idle') this._notice.set('up-to-date');
    });
  }

  public async setChannel(channel: DesktopUpdateChannel): Promise<void> {
    if (this._state()?.channel === channel) return;
    await this.run(async (bridge) => {
      const result: unknown = await bridge.setChannel(channel);
      if (!result || typeof result !== 'object' || !('accepted' in result) || !('state' in result))
        throw new Error('UPDATE_CONTRACT_VIOLATION');
      this.apply(result.state);
      this._notice.set(result.accepted === true ? 'channel-changed' : 'channel-busy');
    });
  }

  public async download(): Promise<void> {
    if (this._state()?.kind !== 'available') return;
    await this.run(async (bridge) => {
      const result: unknown = await bridge.download();
      if (!hasOutcome(result, ['started', 'not-available']))
        throw new Error('UPDATE_CONTRACT_VIOLATION');
      if (result.outcome === 'not-available') this._notice.set('not-available');
    });
  }

  public async install(): Promise<void> {
    if (this._state()?.kind !== 'ready') return;
    await this.run(async (bridge) => {
      const result: unknown = await bridge.install();
      if (!hasOutcome(result, ['installing', 'deferred', 'not-ready']))
        throw new Error('UPDATE_CONTRACT_VIOLATION');
      if (result.outcome === 'deferred') this._notice.set('install-deferred');
      if (result.outcome === 'not-ready') this._notice.set('not-available');
    });
  }

  public dismissNotice(): void {
    this._notice.set(undefined);
  }

  private async initializeOnce(): Promise<void> {
    const bridge = this._bridge;
    if (!bridge) return;
    this._unsubscribe = bridge.subscribe((state) => this.apply(state));
    try {
      this.apply(await bridge.get());
    } catch {
      this._notice.set('request-failed');
    }
  }

  private async run(action: (bridge: IDesktopUpdateBridge) => Promise<void>): Promise<void> {
    const bridge = this._bridge;
    if (!bridge || this._busy()) return;
    this._busy.set(true);
    this._notice.set(undefined);
    try {
      await action(bridge);
    } catch {
      this._notice.set('request-failed');
    } finally {
      this._busy.set(false);
    }
  }

  private apply(value: unknown): DesktopUpdateState | undefined {
    const state = parseDesktopUpdateState(value);
    if (state) this._state.set(state);
    return state;
  }

  private resolveBridge(): IDesktopUpdateBridge | undefined {
    const host = this._document.defaultView?.varynthHost;
    const bridge = host?.kind === 'desktop' ? host.updates : undefined;
    return bridge &&
      typeof bridge.get === 'function' &&
      typeof bridge.subscribe === 'function' &&
      typeof bridge.install === 'function'
      ? bridge
      : undefined;
  }
  // #endregion
}

function hasOutcome<T extends string>(
  value: unknown,
  outcomes: readonly T[],
): value is { outcome: T } {
  return (
    value !== null &&
    typeof value === 'object' &&
    'outcome' in value &&
    (outcomes as readonly unknown[]).includes(value.outcome)
  );
}
