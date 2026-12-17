import 'reflect-metadata';
import { SohoTheme, ThemeObserverServiceLocator } from '@pixel-brewery/mosaik-themes';
import { ThemeService } from '@pixel-brewery/mosaik-elements-foundation/components/theming';
import { IconRegistry } from '@pixel-brewery/mosaik-icons';
import { LucideAliases } from '@pixel-brewery/mosaik-elements-foundation/icons/lucide';
import {
  readStorageValue,
  resolveBrowserStorage,
  stringCodec,
} from '@pixel-brewery/ngpel-core/storage';
let mode: 'light' | 'dark' = 'light';
try {
  const storage = resolveBrowserStorage(window);
  if (storage && readStorageValue(storage, 'varynth.mode', stringCodec) === 'dark') mode = 'dark';
} catch {
  /* Appearance remains usable when browser storage is unavailable. */
}
ThemeService.configure({
  autoInitialize: true,
  defaultTheme: SohoTheme.SOHO_THEME,
  defaultThemeMode: mode,
});
ThemeService.instance.initialize();
ThemeObserverServiceLocator.current.applyTheme('soho', mode);
IconRegistry.instance.registerSet('lucide', LucideAliases);
IconRegistry.instance.setDefaultSet('lucide');
void import('./bootstrap').then((module) => module.bootstrap());
