/** Native-only German copy; the shared renderer retains its own locale catalogs. */
export const desktopText = {
  title: 'Varynth',
  startupFailed:
    'Die lokale Anwendung konnte nicht gestartet werden. Vorhandene Daten und Sperren bleiben erhalten.',
  shutdownFailed:
    'Der eigene lokale Dienst konnte nicht sauber beendet werden. Vorhandene Daten und Sperren bleiben erhalten.',
  unexpectedExit:
    'Der lokale Dienst wurde unerwartet beendet. Vorhandene Daten bleiben erhalten. Bitte die Anwendung neu starten.',
  externalLinkFailed: 'Der bestätigte externe Link konnte nicht im Browser geöffnet werden.',
  sessionRecoveryFailed:
    'Die lokale Verbindung konnte nicht erneuert werden. Bitte die Seite erneut laden oder die Anwendung neu starten. Vorhandene Daten bleiben erhalten.',
  exportProject: 'Varynth-Projekt exportieren',
  selectProjectFolder: 'Repository-Ordner auswählen',
  selectProjectFolderHint:
    'Varynth speichert das Projekt im Unterordner „design-system“. Bestehende Repository-Dateien bleiben erhalten.',
  selectFolder: 'Ordner verwenden',
} as const;
