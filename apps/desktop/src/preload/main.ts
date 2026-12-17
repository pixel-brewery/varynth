import { contextBridge, ipcRenderer } from 'electron';

declare const __VARYNTH_VERSION__: string;

const importGuideUrls = new Set([
  'https://support.claude.com/en/articles/14604416-get-started-with-claude-design',
  'https://support.claude.com/en/articles/17440474-move-from-standalone-claude-design-to-claude',
  'https://documentation.tokens.studio/guides/migrating-from-tokens-studio-for-figma-plugin-to-the-tokens-studio-platform',
]);

// One bounded native picker intent is exposed; paths, Node APIs and credentials stay in Main.
if (process.isMainFrame) {
  contextBridge.exposeInMainWorld(
    'varynthHost',
    Object.freeze({
      kind: 'desktop',
      platform: process.platform,
      version: __VARYNTH_VERSION__,
      chooseProjectFolder: (intent: { projectId: string; expectedRevision: number }) =>
        ipcRenderer.invoke('varynth:choose-project-folder', intent),
    }),
  );
  window.addEventListener(
    'click',
    (event: MouseEvent) => {
      if (!event.isTrusted || event.button !== 0) return;
      const path = event.composedPath();
      const anchor = path.find(
        (item): item is HTMLAnchorElement => item instanceof HTMLAnchorElement,
      );
      if (!anchor) return;
      try {
        const url = new URL(anchor.href);
        const marked = path.find(
          (item): item is HTMLElement =>
            item instanceof HTMLElement &&
            item.getAttribute('data-varynth-external') === 'native-auth',
        );
        const operationId = marked?.getAttribute('data-varynth-auth-operation');
        const auth =
          marked &&
          operationId &&
          /^[a-f0-9-]{36}$/i.test(operationId) &&
          url.protocol === 'https:' &&
          !url.username &&
          !url.password;
        const guide =
          path.some(
            (item) =>
              item instanceof HTMLElement &&
              item.getAttribute('data-varynth-external') === 'import-guide',
          ) && importGuideUrls.has(url.href);
        if (
          !auth &&
          !guide &&
          (url.origin !== 'https://beta.mosaik.breadstone.de' || url.username || url.password)
        )
          return;
        event.preventDefault();
        event.stopImmediatePropagation();
        ipcRenderer.send(
          'varynth:external-link',
          auth
            ? { kind: 'native-auth', url: url.href, operationId }
            : { kind: guide ? 'import-guide' : 'mosaik', url: url.href },
        );
      } catch {
        /* Invalid and foreign destinations remain blocked by Main. */
      }
    },
    true,
  );
}
