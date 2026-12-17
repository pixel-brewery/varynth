import {
  afterNextRender,
  DestroyRef,
  Directive,
  ElementRef,
  ErrorHandler,
  inject,
  input,
} from '@angular/core';
import type { SplitElement } from '@pixel-brewery/mosaik-elements-foundation/components/split';
import { ThemePreferences } from '../theme/ThemePreferences';

/** Restores nested panes after their parent's actual Mosaik layout has settled. */
@Directive({ selector: 'mosaik-split[mosaikPane]' })
export class PaneSizeDirective {
  public readonly mosaikPane = input.required<'sidebar' | 'inspector'>();
  private readonly _element = inject<ElementRef<SplitElement>>(ElementRef).nativeElement;
  private readonly _parent: PaneSizeDirective | null = inject(PaneSizeDirective, {
    optional: true,
    skipSelf: true,
  });
  private readonly _preferences = inject(ThemePreferences);
  private readonly _destroy = inject(DestroyRef);
  private readonly _errors = inject(ErrorHandler);
  private _resolveInitialized: () => void = () => undefined;
  public readonly initialized = new Promise<void>((resolve) => {
    this._resolveInitialized = resolve;
  });
  private _destroyed = false;
  private _initializing = true;
  private _frame = 0;
  private _rememberFrame = 0;
  private _completeFrame: (() => void) | undefined;
  private _removeListener: (() => void) | undefined;

  public constructor() {
    this._destroy.onDestroy(() => {
      this._destroyed = true;
      cancelAnimationFrame(this._frame);
      cancelAnimationFrame(this._rememberFrame);
      this._completeFrame?.();
      this._removeListener?.();
      this._resolveInitialized();
    });
    afterNextRender(() => {
      void this.initialize().catch(() =>
        this._errors.handleError(new Error('The workspace panel could not be restored.')),
      );
    });
  }

  private async initialize(): Promise<void> {
    try {
      await this._parent?.initialized;
      const element = this._element;
      await element.updateComplete;
      await this.nextFrame();
      if (this._destroyed) return;
      const kind = this.mosaikPane();
      const width =
        kind === 'sidebar' ? this._preferences.sidebarWidth() : this._preferences.inspectorWidth();
      const style = getComputedStyle(element);
      const divider =
        Number.parseFloat(style.getPropertyValue('--split-divider-width')) ||
        Number.parseFloat(style.getPropertyValue('--mosaik-layout-thickness')) ||
        1;
      const remember = (event: Event) => {
        if (event.target !== element || this._initializing || this._destroyed) return;
        // Reposition is emitted during the property update. Read the public
        // slotted pane after Mosaik has rendered, rather than its previous size.
        cancelAnimationFrame(this._rememberFrame);
        this._rememberFrame = requestAnimationFrame(() => {
          if (this._destroyed) return;
          const pane = element.querySelector(
            kind === 'inspector' ? ':scope > [slot="end"]' : ':scope > [slot="start"]',
          );
          const measured = pane?.getBoundingClientRect().width;
          if (measured && Number.isFinite(measured)) this._preferences.setPane(kind, measured);
        });
      };
      element.addEventListener('splitReposition', remember);
      this._removeListener = () => element.removeEventListener('splitReposition', remember);
      element.lock = kind === 'inspector' ? 'end' : 'start';
      element.min = kind === 'sidebar' ? '192px' : '280px';
      element.max = kind === 'sidebar' ? '320px' : '480px';
      await element.updateComplete;
      const length = element.getBoundingClientRect().width;
      if (length > 0) element.position = `${((width + divider / 2) / length) * 100}%`;
      await element.updateComplete;
      // ResizeObserver must finish before a nested pane measures its containing panel.
      await this.nextFrame();
      this._initializing = false;
    } finally {
      this._resolveInitialized();
    }
  }

  private nextFrame(): Promise<void> {
    if (this._destroyed) return Promise.resolve();
    return new Promise((resolve) => {
      this._completeFrame = resolve;
      this._frame = requestAnimationFrame(() => {
        this._completeFrame = undefined;
        resolve();
      });
    });
  }
}
