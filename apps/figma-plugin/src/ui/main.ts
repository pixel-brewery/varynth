import 'reflect-metadata';
import { SohoTheme, ThemeObserverServiceLocator } from '@pixel-brewery/mosaik-themes';
import { ThemeService } from '@pixel-brewery/mosaik-elements-foundation/components/theming';
import { IconRegistry } from '@pixel-brewery/mosaik-icons';
import { LucideAliases } from '@pixel-brewery/mosaik-elements-foundation/icons/lucide';

async function start(): Promise<void> {
  let mode: 'light' | 'dark' = 'light';
  ThemeService.configure({
    autoInitialize: true,
    defaultTheme: SohoTheme.SOHO_THEME,
    defaultThemeMode: mode,
  });
  ThemeService.instance.initialize();
  ThemeObserverServiceLocator.current.applyTheme('soho', mode);
  IconRegistry.instance.registerSet('lucide', LucideAliases);
  IconRegistry.instance.setDefaultSet('lucide');
  await import('./components');
  const { startWorkspace } = await import('./workspace');
  startWorkspace(() => {
    mode = mode === 'light' ? 'dark' : 'light';
    ThemeObserverServiceLocator.current.applyTheme('soho', mode);
    ThemeService.instance.applyTheme(SohoTheme.SOHO_THEME);
  });
}
void start();
