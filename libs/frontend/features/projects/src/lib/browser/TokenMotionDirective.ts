import {
  computed,
  DestroyRef,
  Directive,
  DOCUMENT,
  effect,
  ElementRef,
  inject,
  input,
  signal,
  untracked,
} from '@angular/core';
import { asyncCommand } from '@pixel-brewery/presenter-angular';
import type { IMotionSpecimen } from '../models/IMotionSpecimen';

/** One explicit, cancellable timing specimen; no animation starts on token selection. */
@Directive({ selector: '[tokenMotion]', exportAs: 'tokenMotion' })
export class TokenMotionDirective {
  private readonly _host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly _document = inject(DOCUMENT);
  private readonly _running = signal(false);
  private readonly _reduced = signal(false);
  private readonly _finished = signal(false);
  private _animation: Animation | null = null;
  public readonly tokenMotion = input<IMotionSpecimen>();
  public readonly running = this._running.asReadonly();
  public readonly status = computed(() =>
    this._reduced()
      ? ('motionReduced' as const)
      : typeof this._host.nativeElement.animate !== 'function'
        ? ('motionUnsupported' as const)
        : this._running()
          ? ('motionRunning' as const)
          : this._finished()
            ? ('motionFinished' as const)
            : ('motionReady' as const),
  );
  public readonly play = asyncCommand<void>(
    () => this.start(),
    computed(
      () =>
        !!this.tokenMotion() &&
        !this._running() &&
        !this._reduced() &&
        typeof this._host.nativeElement.animate === 'function',
    ),
  );

  public constructor() {
    const media = this._document.defaultView?.matchMedia?.('(prefers-reduced-motion: reduce)');
    const update = () => {
      this._reduced.set(media?.matches ?? false);
      if (media?.matches) this.cancel();
    };
    update();
    media?.addEventListener('change', update);
    effect(() => {
      this.tokenMotion();
      untracked(() => {
        this.cancel();
        this._finished.set(false);
      });
    });
    inject(DestroyRef).onDestroy(() => {
      media?.removeEventListener('change', update);
      this.cancel();
    });
  }

  private async start(): Promise<void> {
    const value = this.tokenMotion();
    if (
      !value ||
      !Number.isFinite(value.durationMs) ||
      value.durationMs < 0 ||
      value.durationMs > 2000
    )
      return;
    if (
      value.easing !== 'linear' &&
      !/^cubic-bezier\([-+\d.eE]+,[-+\d.eE]+,[-+\d.eE]+,[-+\d.eE]+\)$/.test(value.easing)
    )
      return;
    const animation = this._host.nativeElement.animate(
      [{ transform: 'translateX(0%)' }, { transform: 'translateX(500%)' }],
      { duration: value.durationMs, easing: value.easing },
    );
    this._animation = animation;
    this._running.set(true);
    this._finished.set(false);
    try {
      await animation.finished;
      if (this._animation === animation) this._finished.set(true);
    } catch {
      /* Cancellation on context change or disposal is expected. */
    } finally {
      if (this._animation === animation) {
        this._animation = null;
        this._running.set(false);
      }
    }
  }

  private cancel(): void {
    this._animation?.cancel();
    this._animation = null;
    this._running.set(false);
  }
}
