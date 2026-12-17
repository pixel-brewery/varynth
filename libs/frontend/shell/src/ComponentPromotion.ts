import { DestroyRef, inject, Injectable, signal } from '@angular/core';
import { shellLoc } from './locale/de';
/** A local UI recommendation with one dismissal timer, independent of routing or project drafts. */
@Injectable({ providedIn: 'root' })
export class ComponentPromotion {
  private readonly _destroy = inject(DestroyRef);
  private readonly _index = signal(Math.floor(Math.random() * shellLoc.cards.length));
  private readonly _visible = signal(true);
  private _timer?: ReturnType<typeof setTimeout>;
  public readonly index = this._index.asReadonly();
  public readonly visible = this._visible.asReadonly();
  public constructor() {
    this._destroy.onDestroy(() => clearTimeout(this._timer));
  }
  public dismiss(): void {
    if (!this._visible()) return;
    this._visible.set(false);
    this._timer = setTimeout(
      () => {
        this._index.update(
          (index) =>
            (index + 1 + Math.floor(Math.random() * (shellLoc.cards.length - 1))) %
            shellLoc.cards.length,
        );
        this._visible.set(true);
        this._timer = undefined;
      },
      120000 + Math.random() * 180000,
    );
  }
}
