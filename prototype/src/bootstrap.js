import 'reflect-metadata';
import { SohoTheme, ThemeObserverServiceLocator } from '@pixel-brewery/mosaik-themes';
import { ThemeService } from '@pixel-brewery/mosaik-elements-foundation/dist/Theming/ThemeService';
import { IconRegistry } from '@pixel-brewery/mosaik-icons';
import { LucideAliases } from '@pixel-brewery/mosaik-elements-foundation/icons/lucide';

async function boot() {
  ThemeService.configure({
    autoInitialize: true,
    defaultTheme: SohoTheme.SOHO_THEME,
    defaultThemeMode: 'light',
  });
  ThemeService.instance.initialize();
  ThemeObserverServiceLocator.current.applyTheme('soho', 'light');
  IconRegistry.instance.registerSet('lucide', LucideAliases);
  IconRegistry.instance.setDefaultSet('lucide');
  await import('./components.js');
  const { start } = await import('./workspace.js');
  start({
    applyAppMode(mode) {
      ThemeObserverServiceLocator.current.applyTheme('soho', mode);
      ThemeService.instance.applyTheme(SohoTheme.SOHO_THEME);
    },
  });
}
boot().catch((error) => {
  console.error(error);
  document.getElementById('app').textContent = 'Die Designvorschau konnte nicht geladen werden.';
});
