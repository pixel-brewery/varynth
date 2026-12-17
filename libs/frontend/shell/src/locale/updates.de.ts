export const updatesLoc = {
  title: 'Updates',
  scope: 'Desktop-App',
  description:
    'Varynth prüft den gewählten Kanal kurz nach dem Start, stündlich und nach dem Aufwachen des Geräts. Installationsprogramme werden nur auf deinen Wunsch geladen und vor der Installation geprüft.',
  installedVersion: 'Installierte Version',
  lastChecked: 'Zuletzt geprüft',
  neverChecked: 'Noch nicht geprüft',
  channel: 'Release-Kanal',
  stable: 'Stabil',
  canary: 'Canary',
  stableHint: 'Stabil erhält geprüfte Releases.',
  canaryHint:
    'Canary erhält jeden erfolgreichen Build und kann unfertige Änderungen enthalten. Ein Wechsel verwirft bereits geladene Updates.',
  check: 'Nach Updates suchen',
  download: 'Version {version} laden',
  downloading: 'Wird geladen … {percent} %',
  install: 'Neu starten und aktualisieren',
  installHint:
    'Vor der Installation fragt Varynth nach einer Bestätigung, beendet den eigenen lokalen Dienst und öffnet das geprüfte Installationsprogramm.',
  installHintMac:
    'Unter macOS öffnet Varynth das Disk-Image. Ziehe die App danach in den Ordner „Programme“.',
  status: {
    loading: 'Update-Status wird geladen.',
    development: 'In Entwicklungs-Builds sind Updates deaktiviert.',
    notConfigured: 'Dieser Build hat keine Update-Quelle.',
    unsupportedPlatform:
      'Unter Linux installiert die Paketverwaltung deines Systems neue Versionen.',
    unsupportedArchitecture:
      'Updates werden nur für Apple-Silicon- und ARM64-Geräte veröffentlicht. Installiere neue Versionen auf diesem Gerät manuell.',
    idle: 'Die automatische Prüfung ist aktiv.',
    upToDate: 'Varynth ist aktuell.',
    checking: 'Suche nach Updates …',
    available: 'Version {version} ist verfügbar.',
    downloading: 'Version {version} wird geladen und geprüft: {percent} %',
    ready: 'Version {version} ist geprüft und bereit zur Installation.',
    checkFailed: 'Die Update-Prüfung ist fehlgeschlagen. Varynth versucht es später erneut.',
    downloadFailed:
      'Das Update konnte nicht geladen oder geprüft werden. Suche erneut, um es noch einmal anzubieten.',
    installFailed:
      'Das geprüfte Installationsprogramm konnte nicht geöffnet werden. Suche erneut, um es noch einmal zu laden.',
  },
  notice: {
    upToDate: 'Varynth ist aktuell.',
    channelChanged: 'Der Release-Kanal wurde geändert. Varynth prüft ihn gleich.',
    channelBusy: 'Während einer Prüfung oder eines Downloads bleibt der Kanal unverändert.',
    installDeferred: 'Das geprüfte Update bleibt für später bereit.',
    notAvailable: 'Es ist gerade kein Update zum Laden oder Installieren bereit.',
    requestFailed: 'Die Desktop-App konnte die Update-Anfrage nicht bearbeiten.',
  },
  action: {
    available: 'Update {version}',
    availableLabel: 'Varynth {version} laden',
    downloading: 'Update {percent} %',
    downloadingLabel: 'Varynth {version} wird geladen: {percent} %',
    ready: 'Jetzt aktualisieren',
    readyLabel: 'Varynth neu starten und auf {version} aktualisieren',
    failed: 'Update fehlgeschlagen',
    failedLabel: 'Update fehlgeschlagen, Einstellungen öffnen',
  },
} as const;
