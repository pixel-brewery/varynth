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
  updateTitle: 'Varynth aktualisieren',
  updateMessage: 'Varynth {version} jetzt installieren?',
  updateDetail:
    'Varynth beendet dazu den eigenen lokalen Dienst und öffnet das geprüfte Installationsprogramm. Nicht gespeicherte Eingaben in diesem Fenster gehen verloren; gespeicherte Projekte bleiben erhalten. Browser-Tabs, die diesen Dienst nutzen, verlieren die Verbindung.',
  updateDetailMac:
    'Ziehe Varynth anschließend aus dem geöffneten Laufwerk in den Ordner „Programme“ und starte die App erneut.',
  updateInstall: 'Beenden und aktualisieren',
  updateLater: 'Später',
  updateShutdownFailed:
    'Der eigene lokale Dienst konnte nicht sauber beendet werden. Das Update wurde nicht gestartet; vorhandene Daten und Sperren bleiben erhalten. Varynth wird beendet und bietet das Update beim nächsten Start erneut an.',
  updateInstallerFailed:
    'Das geprüfte Installationsprogramm konnte nicht geöffnet werden. Varynth wird beendet und bietet das Update beim nächsten Start erneut an.',
} as const;
