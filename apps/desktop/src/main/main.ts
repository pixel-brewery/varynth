// #region Imports
import {
  app,
  BrowserWindow,
  dialog,
  ipcMain,
  nativeImage,
  powerMonitor,
  session,
  shell,
} from 'electron';
import { lstatSync, mkdirSync } from 'node:fs';
import { basename, dirname, isAbsolute, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { BackendProcess } from './BackendProcess.js';
import {
  allowedExternalUrl,
  allowedImportGuideUrl,
  isRuntimeDownload,
  isRuntimeUrl,
} from './NavigationPolicy.js';
import { desktopText } from './loc.js';
import { allowedNativeAuthUrl, isCurrentNativeAuthLink } from './NativeAuthLink.js';
import { LocalSessionRecovery } from './LocalSessionRecovery.js';
import { ProjectFolderPicker } from './ProjectFolderPicker.js';
import { updateIpc } from '../contracts/UpdateContract.js';
import { DesktopUpdateHost } from './updates/DesktopUpdateHost.js';
import { InstallerUpdateFeed, parseUpdateOrigin } from './updates/InstallerUpdateFeed.js';
import { initialCheckDelay, UpdateCoordinator } from './updates/UpdateCoordinator.js';
import { UpdateSettingsStore } from './updates/UpdateSettingsStore.js';
import {
  handleSquirrelStartup,
  isSquirrelFirstRun,
  squirrelFirstRunCheckDelay,
} from './squirrel/SquirrelStartup.js';
// #endregion

/** Validated at build time; packaged builds read only this compiled update origin. */
declare const __VARYNTH_UPDATE_BASE_URL__: string;

let window: BrowserWindow | undefined;
let backend: BackendProcess | undefined;
let quitting = false;
let quitComplete = false;
let logoutSession: (() => Promise<void>) | undefined;
let updates: UpdateCoordinator | undefined;

// A Windows installer lifecycle hook only maintains shortcuts; it starts no profile, lock,
// window or runtime.
if (!handleSquirrelStartup({ quit: () => app.quit() })) launch();

function launch(): void {
  app.setName('Varynth');
  // Squirrel's Start menu shortcut uses com.squirrel.<maker name>.<executable>; taskbar grouping must match it.
  if (process.platform === 'win32') app.setAppUserModelId('com.squirrel.varynth.Varynth');
  const dataOverride = process.env['VARYNTH_DATA_DIR'];
  if (dataOverride !== undefined && !isAbsolute(dataOverride))
    throw new Error('VARYNTH_DATA_DIR must be absolute.');
  if (dataOverride) {
    mkdirSync(dataOverride, { recursive: true, mode: 0o700 });
    const metadata = lstatSync(dataOverride);
    if (
      !metadata.isDirectory() ||
      metadata.isSymbolicLink() ||
      (process.platform !== 'win32' &&
        ((metadata.mode & 0o077) !== 0 || metadata.uid !== process.getuid?.()))
    )
      throw new Error('The data directory must be private and host-owned.');
  }
  const profile = dataOverride
    ? join(dataOverride, 'desktop')
    : join(app.getPath('appData'), 'Varynth Desktop');
  mkdirSync(profile, { recursive: true, mode: 0o700 });
  app.setPath('userData', profile);
  app.setPath('sessionData', profile);
  process.once('SIGINT', () => app.quit());
  process.once('SIGTERM', () => app.quit());

  if (!app.requestSingleInstanceLock()) {
    app.quit();
  } else {
    app.on('second-instance', () => {
      window?.show();
      window?.focus();
    });
    app.on('window-all-closed', () => app.quit());
    app.on('before-quit', (event) => {
      if (quitComplete) return;
      event.preventDefault();
      if (quitting) return;
      quitting = true;
      updates?.dispose();
      void (async () => {
        try {
          await logoutSession?.().catch(() => undefined);
          await backend?.stop();
        } catch {
          dialog.showErrorBox(desktopText.title, desktopText.shutdownFailed);
        } finally {
          quitComplete = true;
          app.quit();
        }
      })();
    });
    void app
      .whenReady()
      .then(start)
      .catch(async () => {
        if (!quitting) dialog.showErrorBox(desktopText.title, desktopText.startupFailed);
        await backend?.stop().catch(() => undefined);
        quitComplete = true;
        app.quit();
      });
  }
}

async function start(): Promise<void> {
  if (quitting) return;
  const directory = dirname(fileURLToPath(import.meta.url));
  const icons = join(directory, 'assets', 'icons');
  const icon = nativeImage.createFromPath(join(icons, 'varynth.png'));
  if (icon.isEmpty()) throw new Error('The application icon could not be loaded.');
  // BrowserWindow icons do not update the macOS Dock, including Electron development runs.
  if (process.platform === 'darwin') app.dock?.setIcon(icon);
  const root = app.getAppPath();
  const entry = app.isPackaged
    ? join(root, 'backend', 'main.mjs')
    : resolve(directory, '../backend/api/main.mjs');
  const renderer = app.isPackaged ? join(root, 'web') : resolve(directory, '../web/portal/browser');
  backend = new BackendProcess(entry, { ...process.env, VARYNTH_RENDERER_DIR: renderer }, () => {
    dialog.showErrorBox(desktopText.title, desktopText.unexpectedExit);
  });
  let launch = await backend.start();
  if (quitting) return;
  const localSession = session.fromPartition('varynth-local', { cache: false });
  localSession.setPermissionCheckHandler(() => false);
  localSession.setPermissionRequestHandler((_contents, _permission, callback) => callback(false));
  localSession.setDisplayMediaRequestHandler((_request, callback) => callback({}));
  logoutSession = async () => {
    const response = await localSession.fetch(`${launch.origin}/api/local-session/logout`, {
      method: 'POST',
      credentials: 'include',
      signal: AbortSignal.timeout(3000),
    });
    await response.body?.cancel();
  };
  localSession.on('will-download', (event, item, contents) => {
    if (contents !== window?.webContents || !isRuntimeDownload(item.getURL(), launch.origin))
      return event.preventDefault();
    const name =
      basename(item.getFilename())
        // eslint-disable-next-line no-control-regex -- Control bytes are rejected from external input.
        .replace(/[\x00-\x1f\x7f]/g, '')
        .slice(0, 200) || 'Varynth-project.zip';
    item.setSaveDialogOptions({ title: desktopText.exportProject, defaultPath: name });
  });
  window = new BrowserWindow({
    title: 'Varynth',
    width: 1440,
    height: 960,
    minWidth: 980,
    minHeight: 640,
    show: false,
    autoHideMenuBar: true,
    icon: process.platform === 'win32' ? join(icons, 'varynth.ico') : icon,
    ...(process.platform === 'darwin'
      ? {
          titleBarStyle: 'hiddenInset' as const,
          // Native controls align with the shell's 56-pixel header and reserved sidebar row.
          trafficLightPosition: { x: 20, y: 20 },
        }
      : {}),
    webPreferences: {
      session: localSession,
      preload: join(directory, 'preload.cjs'),
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
      nodeIntegrationInWorker: false,
      nodeIntegrationInSubFrames: false,
      webSecurity: true,
      allowRunningInsecureContent: false,
      webviewTag: false,
      navigateOnDragDrop: false,
      safeDialogs: true,
    },
  });
  const contents = window.webContents;
  const windowId = contents.id;
  const updateHost = createUpdateHost(window, async () => {
    quitting = true;
    try {
      await logoutSession?.().catch(() => undefined);
      await backend?.stop();
      return true;
    } catch {
      return false;
    }
  });
  const recovery = new LocalSessionRecovery({
    origin: () => launch.origin,
    active: () => !quitting && !contents.isDestroyed(),
    probe: () =>
      localSession.fetch(`${launch.origin}/`, {
        credentials: 'include',
        redirect: 'error',
        signal: AbortSignal.timeout(3_000),
      }),
    requestAdmission: () => backend!.renewAdmission(),
    load: async (fresh) => {
      if (quitting || contents.isDestroyed()) return;
      // Only the authenticated bootstrap protocol may replace the admitted origin.
      launch = fresh;
      await contents.loadURL(fresh.launchUrl);
    },
    failed: () => dialog.showErrorBox(desktopText.title, desktopText.sessionRecoveryFailed),
  });
  localSession.webRequest.onHeadersReceived((details, callback) =>
    recovery.onHeadersReceived(details, windowId, callback),
  );
  contents.setWindowOpenHandler(() => ({ action: 'deny' }));
  contents.on('will-navigate', (details) => {
    if (!isRuntimeUrl(details.url, launch.origin)) details.preventDefault();
  });
  contents.on('will-redirect', (details) => {
    if (!isRuntimeUrl(details.url, launch.origin)) details.preventDefault();
  });
  contents.on('will-frame-navigate', (details) => {
    if (!isRuntimeUrl(details.url, launch.origin)) details.preventDefault();
  });
  contents.on('will-attach-webview', (event) => event.preventDefault());
  const folders = new ProjectFolderPicker({
    origin: () => launch.origin,
    currentUrl: () => contents.getURL(),
    active: () => !quitting && !contents.isDestroyed() && !!window,
    selectDirectory: async () => {
      if (!window) return null;
      const selected = await dialog.showOpenDialog(window, {
        title: desktopText.selectProjectFolder,
        message: desktopText.selectProjectFolderHint,
        buttonLabel: desktopText.selectFolder,
        properties: ['openDirectory', 'createDirectory'],
      });
      return selected.canceled || selected.filePaths.length !== 1 ? null : selected.filePaths[0]!;
    },
    bindDirectory: (id, revision, directory) => backend!.bindProjectFolder(id, revision, directory),
  });
  ipcMain.handle('varynth:choose-project-folder', (event, candidate: unknown) => {
    if (
      event.sender !== contents ||
      event.senderFrame !== contents.mainFrame ||
      !isRuntimeUrl(contents.getURL(), launch.origin)
    )
      return { cancelled: false, errorCode: 'FOLDER_UNAVAILABLE' };
    return folders.choose(candidate);
  });
  const trustedSender = (event: Electron.IpcMainInvokeEvent): boolean =>
    event.sender === contents &&
    event.senderFrame === contents.mainFrame &&
    isRuntimeUrl(contents.getURL(), launch.origin) &&
    !updateHost.installing;
  const untrusted = (): never => {
    throw new Error('UPDATE_UNAVAILABLE');
  };
  ipcMain.handle(updateIpc.get, (event) => (trustedSender(event) ? updateHost.get() : untrusted()));
  ipcMain.handle(updateIpc.check, (event) =>
    trustedSender(event) ? updateHost.check() : untrusted(),
  );
  ipcMain.handle(updateIpc.download, (event) =>
    trustedSender(event) ? updateHost.download() : untrusted(),
  );
  ipcMain.handle(updateIpc.setChannel, (event, candidate: unknown) =>
    trustedSender(event) ? updateHost.setChannel(candidate) : untrusted(),
  );
  ipcMain.handle(updateIpc.install, (event) =>
    trustedSender(event) ? updateHost.install() : untrusted(),
  );
  const unsubscribeUpdates = updates!.subscribe((state) => {
    if (!contents.isDestroyed()) contents.send(updateIpc.state, state);
  });
  ipcMain.on('varynth:external-link', (event, candidate: unknown) => {
    if (
      event.sender !== contents ||
      event.senderFrame !== contents.mainFrame ||
      !isRuntimeUrl(contents.getURL(), launch.origin) ||
      !candidate ||
      typeof candidate !== 'object' ||
      !('kind' in candidate) ||
      !('url' in candidate)
    )
      return;
    void (async () => {
      let destination: string | undefined;
      if (candidate.kind === 'mosaik') destination = allowedExternalUrl(candidate.url);
      if (candidate.kind === 'import-guide') destination = allowedImportGuideUrl(candidate.url);
      if (
        candidate.kind === 'native-auth' &&
        'operationId' in candidate &&
        typeof candidate.operationId === 'string' &&
        /^[a-f0-9-]{36}$/i.test(candidate.operationId)
      ) {
        destination = allowedNativeAuthUrl(candidate.url);
        if (!destination) return;
        const response = await localSession.fetch(
          `${launch.origin}/api/assistance/auth/${candidate.operationId}`,
          { credentials: 'include', redirect: 'error', signal: AbortSignal.timeout(3000) },
        );
        if (!response.ok) {
          await response.body?.cancel();
          return;
        }
        const reader = response.body?.getReader();
        if (!reader) return;
        const chunks: Uint8Array[] = [];
        let size = 0;
        try {
          for (;;) {
            const chunk = await reader.read();
            if (chunk.done) break;
            size += chunk.value.byteLength;
            if (size > 32_768) return;
            chunks.push(chunk.value);
          }
        } finally {
          await reader.cancel();
        }
        if (
          !isCurrentNativeAuthLink(
            JSON.parse(Buffer.concat(chunks).toString('utf8')),
            candidate.operationId,
            destination,
          )
        )
          return;
      }
      if (!destination || quitting || contents.isDestroyed()) return;
      await shell.openExternal(destination);
    })().catch(() => {
      if (!quitting) dialog.showErrorBox(desktopText.title, desktopText.externalLinkFailed);
    });
  });
  window.once('ready-to-show', () => window?.show());
  window.on('closed', () => {
    recovery.dispose();
    localSession.webRequest.onHeadersReceived(null);
    ipcMain.removeAllListeners('varynth:external-link');
    ipcMain.removeHandler('varynth:choose-project-folder');
    for (const channel of [
      updateIpc.get,
      updateIpc.check,
      updateIpc.download,
      updateIpc.setChannel,
      updateIpc.install,
    ])
      ipcMain.removeHandler(channel);
    unsubscribeUpdates();
    window = undefined;
  });
  try {
    await window.loadURL(launch.launchUrl);
  } catch (error) {
    // A deliberately cancelled stale launch is completed by the already queued recovery.
    if (!recovery.pending) throw error;
  }
  if (quitting) return;
  updates!.start(isSquirrelFirstRun() ? squirrelFirstRunCheckDelay : initialCheckDelay);
  powerMonitor.on('resume', () => updates?.wake());
  powerMonitor.on('unlock-screen', () => updates?.wake());
}

function createUpdateHost(
  owner: BrowserWindow,
  stopRuntime: () => Promise<boolean>,
): DesktopUpdateHost {
  const settings = new UpdateSettingsStore(app.getPath('userData'));
  const origin = parseUpdateOrigin(__VARYNTH_UPDATE_BASE_URL__);
  const platform = process.platform;
  updates = new UpdateCoordinator({
    feed:
      origin && (platform === 'darwin' || platform === 'win32')
        ? new InstallerUpdateFeed({ origin, platform, openPath: (path) => shell.openPath(path) })
        : undefined,
    currentVersion: app.getVersion(),
    channel: settings.readChannel(),
    packaged: app.isPackaged,
    platform,
    architecture: process.arch,
  });
  return new DesktopUpdateHost({
    coordinator: updates,
    persistChannel: (channel) => settings.writeChannel(channel),
    confirmInstall: async (targetVersion) => {
      if (owner.isDestroyed()) return false;
      const result = await dialog.showMessageBox(owner, {
        type: 'question',
        title: desktopText.updateTitle,
        message: desktopText.updateMessage.replace('{version}', targetVersion),
        detail:
          platform === 'darwin'
            ? `${desktopText.updateDetail}\n\n${desktopText.updateDetailMac}`
            : desktopText.updateDetail,
        buttons: [desktopText.updateInstall, desktopText.updateLater],
        defaultId: 1,
        cancelId: 1,
        noLink: true,
      });
      return result.response === 0 && !quitting;
    },
    stopRuntime,
    quit: () => {
      quitComplete = true;
      app.quit();
    },
    reportFailure: (failure) =>
      dialog.showErrorBox(
        desktopText.title,
        failure === 'runtime-stop'
          ? desktopText.updateShutdownFailed
          : desktopText.updateInstallerFailed,
      ),
  });
}
