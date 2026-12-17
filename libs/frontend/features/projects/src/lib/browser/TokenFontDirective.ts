import {
  DestroyRef,
  Directive,
  DOCUMENT,
  effect,
  ElementRef,
  inject,
  input,
  Renderer2,
  signal,
} from '@angular/core';

const genericFamilies = new Set([
  'serif',
  'sans-serif',
  'monospace',
  'system-ui',
  'ui-serif',
  'ui-sans-serif',
  'ui-monospace',
  'cursive',
  'fantasy',
]);
const normalize = (family: string) => family.replace(/^["']|["']$/g, '').toLocaleLowerCase();

/** Uses evidenced loaded webfonts or an explicit generic family; never probes OS fonts. */
@Directive({ selector: '[tokenFont]', exportAs: 'tokenFont' })
export class TokenFontDirective {
  private readonly _document = inject(DOCUMENT);
  private readonly _host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly _renderer = inject(Renderer2);
  private readonly _epoch = signal(0);
  private readonly _status = signal<
    'fontVerified' | 'fontGeneric' | 'fontUnverified' | 'fontBaseline'
  >('fontBaseline');
  public readonly tokenFont = input<readonly string[]>([]);
  public readonly status = this._status.asReadonly();

  public constructor() {
    const fonts = this._document.fonts;
    const updated = () => this._epoch.update((value) => value + 1);
    fonts?.addEventListener('loadingdone', updated);
    inject(DestroyRef).onDestroy(() => fonts?.removeEventListener('loadingdone', updated));
    effect(() => {
      this._epoch();
      const families = this.tokenFont();
      const loaded = new Set<string>();
      fonts?.forEach((face) => {
        if (face.status === 'loaded') loaded.add(normalize(face.family));
      });
      const chosen = families.find(
        (family) =>
          /^[\p{L}\p{N} ._-]{1,100}$/u.test(family) &&
          (genericFamilies.has(normalize(family)) || loaded.has(normalize(family))),
      );
      this._status.set(
        chosen
          ? genericFamilies.has(normalize(chosen))
            ? 'fontGeneric'
            : 'fontVerified'
          : families.length
            ? 'fontUnverified'
            : 'fontBaseline',
      );
      this._renderer.setStyle(
        this._host.nativeElement,
        'font-family',
        chosen ? (genericFamilies.has(normalize(chosen)) ? chosen : `"${chosen}"`) : 'inherit',
      );
    });
  }
}
