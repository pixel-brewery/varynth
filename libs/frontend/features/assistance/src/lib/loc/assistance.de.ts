/** German product copy; provider identifiers and imported project content retain their original names. */
export const assistanceLoc = {
  connections: 'Verbindungen',
  connectionsLead: 'Deine Assistenten werden Teil des Systems.',
  connectionsHint:
    'Verbinde deinen Arbeitsbereich und bestimme, welcher Assistent deinen Projektkontext erhält.',
  assistant: 'KI-Arbeitsbereich',
  assistantLead: 'Mit Kontext wird ein Vorschlag besser.',
  assistantHint: 'Besprechen, Auswirkungen prüfen und Änderungen bewusst übernehmen.',
  connectionSource: 'Assistenten-Verbindung',
  connectionType: 'Verbindungsart',
  connectionScope: 'Umfang',
  connectionStorage: 'Aufbewahrung',
  apiDescription: 'Erklärungen und Vorschläge mit eigenem API-Schlüssel',
  nativeDescription: 'Installierter Assistent mit eigenem Varynth-Profil',
  codexDescription: 'Native Anmeldung und Status · Anfragen noch nicht verfügbar',
  ownProfile: 'Eigenes lokales Profil',
  loginAndStatus: 'Anmeldung und Status',
  explanationAndProposals: 'Erklärungen und Änderungsvorschläge',
  connectionPrinciple: 'Du entscheidest, was geteilt wird.',
  connectionPrincipleHint:
    'Eine Verbindung startet noch keine KI-Anfrage. Erst dein Auftrag übergibt den ausgewählten Projektkontext.',
  accessHeading: 'Zugang bewusst freigeben',
  nativeHeading: 'Eigenes Profil verbinden',
  composeHeading: 'Was möchtest du weiterdenken?',
  composeEmpty: 'Dein gewählter Projektstand wird zum gemeinsamen Kontext.',
  activeContext: 'Aktiver Kontext',
  execution: 'Ausführung',
  tokenSets: 'Token-Sets',
  components: 'Komponenten',
  documents: 'Dokumente',
  contextInspect: 'Kontext ansehen und bearbeiten',
  contextEditorHint:
    'Dieser Stand bleibt ungespeichert. Änderungen hier gelten für die nächste KI-Anfrage.',
  processHeading: 'Ein prüfbarer nächster Schritt',
  processContext: 'Projektkontext wählen',
  processReview: 'Vorschlag und Folgen ansehen',
  processConfirm: 'Änderung bestätigen',
  processHint: 'Ein Vorschlag verändert dein System erst, wenn du ihn nach der Prüfung speicherst.',
  requestScope: 'Nur dein ausgewählter Projektkontext wird gesendet.',
  refresh: 'Anzeige aktualisieren',
  loading: 'Wird geladen …',
  selectConnection: 'Verbindung auswählen',
  noConnections: 'Keine Verbindungen vorhanden',
  noConnectionsHint: 'Aktualisiere die Anzeige, um die verfügbaren Verbindungen erneut zu laden.',
  openai: 'OpenAI API',
  anthropic: 'Anthropic API',
  codex: 'Codex',
  claude: 'Claude Code',
  api: 'API-Schlüssel',
  native: 'Installierter Assistent',
  connected: 'Verbunden',
  disconnected: 'Nicht verbunden',
  unchecked: 'Noch nicht geprüft',
  unavailable: 'Nicht verfügbar',
  session: 'Nur diese Backend-Sitzung',
  nativeAuthenticated: 'Angemeldet',
  nativeUnauthenticated: 'Nicht angemeldet',
  nativeStatusUnavailable: 'Status nicht verfügbar',
  apiHint:
    'Der Schlüssel bleibt im Arbeitsspeicher des lokalen Dienstes und wird nach dem Beenden vergessen. Er gehört nie zum Projekt oder ZIP.',
  keyLabel: 'API-Schlüssel',
  keyPlaceholder: 'Schlüssel des ausgewählten Anbieters',
  keyRequired: 'Gib einen API-Schlüssel ein.',
  keyCleared: 'Das Schlüsselfeld wurde geleert. Bei einem Fehler bitte erneut eingeben.',
  connect: 'Schlüssel prüfen und verbinden',
  disconnect: 'Verbindung trennen',
  check: 'Verbindung ausdrücklich prüfen',
  apiVerificationHint:
    'Die Prüfung ruft nur die Metadaten des Anbieters ab. Sie bestätigt weder Modellzugriff noch verfügbares Budget.',
  nativeHint:
    'Varynth verwendet ein eigenes Profil. Installiere die CLI bei Bedarf selbst. Globale Anmeldedaten werden nicht übernommen.',
  claudeScope:
    'Erklären und Vorschläge sind mit Claude Code möglich. Werkzeuge, Shell und MCP bleiben für diese Anfragen deaktiviert.',
  codexScope:
    'Anmeldung und Status sind verfügbar. Codex-Anfragen sind derzeit deaktiviert, weil die Anbindung keine leere Werkzeugliste erzwingen kann.',
  login: 'Native Anmeldung starten',
  loginDevice: 'Mit ChatGPT-Gerätecode anmelden',
  loginSubscription: 'Mit Claude-Abonnement anmelden',
  loginConsole: 'Mit Anthropic Console anmelden',
  loginStarting: 'Anmeldung wird vorbereitet',
  loginWaiting: 'Deine Bestätigung ist erforderlich',
  loginVerifying: 'Anmeldung wird geprüft',
  loginSucceeded: 'Anmeldung bestätigt',
  loginFailed: 'Anmeldung fehlgeschlagen',
  loginCancelled: 'Anmeldung beendet',
  loginHint:
    'Öffne den Anmeldelink oder folge dem Gerätecode. Aktualisiere anschließend den Anmeldestatus.',
  openLogin: 'Anmeldung im Browser öffnen',
  deviceCode: 'Gerätecode',
  responseCode: 'Bestätigungscode',
  submitResponse: 'Bestätigungscode senden',
  refreshLogin: 'Anmeldestatus aktualisieren',
  cancelLogin: 'Anmeldung abbrechen',
  unsupportedInteraction:
    'Diese Anmeldung verlangt mehrere Eingaben. Brich sie ab und wähle eine andere angebotene Methode.',
  loginEndedHint:
    'Die Anmeldung hat keine erfolgreiche Verbindung bestätigt. Du kannst sie erneut ausdrücklich starten.',
  disconnectNotice:
    'Die lokale Verbindung wurde getrennt. Ein API-Schlüssel wird dadurch beim Anbieter nicht widerrufen.',
  connectedNotice: 'Der ausgewählte Schlüssel wurde geprüft und für diese Sitzung verbunden.',
  checkedNotice: 'Der Status der ausgewählten Verbindung wurde geprüft.',
  nativeAuthenticatedNotice:
    'Die CLI ist erreichbar und das eigene Varynth-Profil ist angemeldet. Welche KI-Anfragen möglich sind, steht im Umfang der Verbindung.',
  nativeUnauthenticatedNotice:
    'Die CLI ist erreichbar. Im eigenen Varynth-Profil besteht keine Anmeldung. Starte die angebotene native Anmeldung.',
  missingConnection: 'Verbinde zuerst einen geeigneten Assistenten unter Verbindungen.',
  configureConnections: 'Verbindungen öffnen',
  project: 'Projekt',
  noProjects: 'Noch kein Projekt verfügbar',
  noProjectsHint:
    'Lege zuerst ein Design-System an. Hier erscheinen die tatsächlich gespeicherten Projekte.',
  openProjects: 'Projekte öffnen',
  noSelection: 'Projekt auswählen',
  context: 'Kontext',
  contextEmpty: 'Welchen Stand soll die KI sehen?',
  contextEmptyHint:
    'Übernimm den aktuellen Projektentwurf oder lade ausdrücklich eine gespeicherte Revision.',
  useWorkingCopy: 'Projektentwurf übernehmen',
  useSaved: 'Gespeicherte Revision laden',
  useSavedReplace: 'JSON aus Revision ersetzen',
  replaceWorking: 'JSON durch Entwurf ersetzen',
  currentDraft: 'Aktueller Projektentwurf',
  savedContext: 'Ausdrücklich geladene Revision',
  localContext: 'JSON im KI-Bereich bearbeitet',
  contextLoaded: 'Der gewählte Stand ist jetzt der KI-Kontext. Dein Projekt wurde nicht geändert.',
  savedExcludesDraft:
    'Dieser Kontext enthält nur den gespeicherten Stand. Andere Projektentwürfe bleiben erhalten und werden nicht an die KI gesendet.',
  workingBlocked:
    'Der Projektentwurf ist ungültig, veraltet oder enthält einen offenen Import. Prüfe ihn zuerst im Projekt.',
  contextChanged:
    'Der Projektentwurf oder seine Revision wurde inzwischen geändert. Übernimm einen aktuellen Kontext, bevor du fortfährst.',
  contextProjectMismatch:
    'Der Kontext gehört zu einem anderen Projekt. Lade den gewünschten Stand ausdrücklich.',
  revision: 'Ausgangsrevision',
  draftJson: 'Aktueller Kontext als JSON',
  draftJsonHint:
    'Du kannst das vollständige Dokument hier ungespeichert bearbeiten. Nur dieses sichtbare JSON wird bei deiner Anfrage gesendet.',
  invalidJson:
    'Das Kontext-JSON ist ungültig oder entspricht nicht der Dokumentstruktur. Korrigiere es vor der Anfrage.',
  contextLimit:
    'Der Kontext überschreitet 512 KiB. Verkleinere ihn, bevor du eine Anfrage startest.',
  provider: 'Assistent',
  providerPlaceholder: 'Geeignete Verbindung auswählen',
  model: 'Modell-ID',
  modelPlaceholder: 'Gültige Modell-ID deines Anbieters',
  modelHint:
    'Für API-Anfragen ist eine Modell-ID erforderlich. Bei Claude Code ist sie optional; dann gilt dessen installiertes Standardmodell.',
  prompt: 'Dein Auftrag',
  promptPlaceholder: 'Welche Entscheidung soll erklärt oder geändert werden?',
  promptRequired: 'Beschreibe deinen Auftrag.',
  promptHint:
    'Die Anfrage sendet den sichtbaren Kontext an die ausgewählte Verbindung. Es gibt keine automatische Ersatzantwort.',
  explain: 'Erklären',
  propose: 'Änderung vorschlagen',
  cancelRequest: 'Anfrage abbrechen',
  requesting: 'Der ausgewählte Assistent arbeitet …',
  cancelled: 'Die Anfrage wurde abgebrochen. Dein Entwurf bleibt erhalten.',
  result: 'Antwort',
  proposal: 'Änderungsvorschlag',
  transient: 'Noch nicht gespeichert',
  resultStale: 'Antwort gehört zu einem früheren Kontext',
  answerEmpty: 'Platz für den nächsten Gedanken.',
  answerEmptyHint:
    'Wähle deinen Kontext und einen verbundenen Assistenten. Die tatsächliche Antwort erscheint hier nach deiner Anfrage.',
  resultStaleHint:
    'Projekt, Kontext oder Ausgangsrevision haben sich geändert. Dieser Vorschlag kann nicht übernommen werden; starte eine neue Anfrage.',
  reviewChanges: 'Änderungen prüfen',
  reviewAndSave: 'Zur Versionsprüfung und zum Speichern',
  noChanges: 'Der Vorschlag enthält keine inhaltliche Änderung.',
  before: 'Dein gesendeter Stand',
  after: 'Vorschlag',
  diffLimit: 'Die Vorschau zeigt höchstens 200 geänderte Werte.',
  reviewHint:
    'Die Versionsansicht prüft die Ausgangsrevision erneut. Erst „Vorschlag speichern“ erzeugt eine neue Revision.',
  answerHint:
    'KI-Antworten sind Text und können Fehler enthalten. Prüfe Werte und Auswirkungen vor dem Speichern.',
  error: 'Aktion nicht abgeschlossen',
  offline: 'Der lokale Dienst ist gerade nicht erreichbar. Deine Eingaben bleiben erhalten.',
  providerError:
    'Der Anbieter konnte die Anfrage nicht abschließen. Prüfe Verbindung und Modell und starte bei Bedarf eine neue Anfrage.',
  nativeCliNotFound:
    'Die ausgewählte CLI wurde nicht gefunden. Prüfe ihre Installation, starte Varynth anschließend neu und prüfe die Verbindung erneut.',
  nativeStatusFailed:
    'Der Status der lokalen CLI und ihres Varynth-Profils konnte nicht geprüft werden. Prüfe die CLI-Installation und wiederhole die Verbindungsprüfung.',
  nativeLoginFailed:
    'Die native Anmeldung konnte nicht abgeschlossen werden. Prüfe die CLI-Installation und starte die Anmeldung erneut.',
  nativeLoginReloadFailed:
    'Die Anmeldung wurde bestätigt, aber der aktuelle Verbindungsstatus konnte nicht geladen werden. Aktualisiere die Anzeige oder prüfe die Verbindung erneut.',
  nativeLoginMethodUnsupported:
    'Diese Anmeldemethode wird nicht unterstützt. Wähle eine angebotene native Anmeldung.',
  nativeAuthCapacity:
    'Es laufen bereits native Anmeldungen. Schließe eine Anmeldung ab oder brich sie ab, bevor du eine weitere startest.',
  verificationError:
    'Der Schlüssel konnte nicht bestätigt werden. Eine frühere Verbindung bleibt erhalten, soweit sie nicht ersetzt wurde.',
  invalidRequest:
    'Die Anfrage oder der Vorschlag ist ungültig. Prüfe das Kontext-JSON und die Modell-ID.',
  conflict:
    'Der Stand ist inzwischen geändert oder die Anfrage wurde bereits verwendet. Lade den Kontext erneut.',
  capacity: 'Es läuft bereits eine Anfrage. Warte auf das Ergebnis oder brich sie ab.',
  cancellationCapacity:
    'Es liegen zu viele vorzeitige Abbrüche vor. Warte bis zu zwei Minuten; laufende Anfragen kannst du weiterhin abbrechen.',
  timeout: 'Die Anfrage hat ihr Zeitlimit erreicht. Dein Projekt wurde nicht geändert.',
  authMissing:
    'Diese Anmeldung ist beendet oder nicht mehr verfügbar. Starte sie bei Bedarf erneut.',
} as const;
