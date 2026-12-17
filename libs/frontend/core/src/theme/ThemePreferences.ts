import { DOCUMENT, inject, Injectable, signal } from '@angular/core';
import {
  BROWSER_STORAGE,
  readStorageValue,
  stringCodec,
  writeStorageValue,
} from '@pixel-brewery/ngpel-core/storage';
import { SohoTheme, ThemeObserverServiceLocator } from '@pixel-brewery/mosaik-themes';
import { ThemeService } from '@pixel-brewery/mosaik-elements-foundation/components/theming';

/** Owns device-local appearance and panel preferences, never managed design-system values. */
@Injectable({ providedIn: 'root' })
export class ThemePreferences {
  private readonly _document = inject(DOCUMENT);
  private readonly _storage = inject(BROWSER_STORAGE);
  private readonly _mode = signal<'light' | 'dark'>(
    this.read('varynth.mode') === 'dark' ? 'dark' : 'light',
  );
  private readonly _workspaceName = signal(
    this.read('varynth.workspaceName')?.trim().slice(0, 80) || 'Workspace',
  );
  private readonly _sidebarWidth = signal(
    this.width('sidebar', this.narrow() ? 192 : 216, 192, 320),
  );
  private readonly _inspectorWidth = signal(
    this.width('inspector', this.narrow() ? 280 : 312, 280, 480),
  );
  public readonly mode = this._mode.asReadonly();
  public readonly workspaceName = this._workspaceName.asReadonly();
  public readonly sidebarWidth = this._sidebarWidth.asReadonly();
  public readonly inspectorWidth = this._inspectorWidth.asReadonly();
  public initialize(): void {
    this.apply();
  }
  public toggle(): void {
    this._mode.update((mode) => (mode === 'light' ? 'dark' : 'light'));
    this.write('varynth.mode', this._mode());
    this.apply();
  }
  public renameWorkspace(name: string): void {
    const value = name.trim().slice(0, 80);
    if (!value) return;
    this._workspaceName.set(value);
    this.write('varynth.workspaceName', value);
  }
  public setPane(kind: 'sidebar' | 'inspector', width: number): void {
    const min = kind === 'sidebar' ? 192 : 280;
    const max = kind === 'sidebar' ? 320 : 480;
    const value = Math.round(Math.max(min, Math.min(max, width)));
    (kind === 'sidebar' ? this._sidebarWidth : this._inspectorWidth).set(value);
    this.write('varynth.' + kind, String(value));
  }
  private apply(): void {
    ThemeObserverServiceLocator.current.applyTheme('soho', this._mode());
    ThemeService.instance.applyTheme(SohoTheme.SOHO_THEME);
    this._document.documentElement.setAttribute('theme-mode', this._mode());
  }
  private narrow(): boolean {
    return (this._document.defaultView?.innerWidth ?? 1280) <= 1300;
  }
  private width(kind: string, fallback: number, min: number, max: number): number {
    const raw = this.read('varynth.' + kind);
    const value = raw === null ? NaN : Number(raw);
    return Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback;
  }
  private read(key: string): string | null {
    try {
      return this._storage ? (readStorageValue(this._storage, key, stringCodec) ?? null) : null;
    } catch {
      return null;
    }
  }
  private write(key: string, value: string): void {
    try {
      if (this._storage) writeStorageValue(this._storage, key, value, stringCodec);
    } catch {
      /* Preferences remain usable for this window. */
    }
  }
}
