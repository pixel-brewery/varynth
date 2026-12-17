/** German visible copy for the standalone Mosaik plugin iframe. */
export const figmaLoc = {
  title: 'Varynth · Figma-Transfer',
  lead: 'Aus Figma in dein Design-System.',
  hint: 'Wähle lokale Kollektionen und Modi. Der Transfer bleibt eine Datei: keine Cloud-Anmeldung, kein Backend-Schlüssel.',
  inspect: 'Datei und Auswahl lesen',
  close: 'Schließen',
  theme: 'Hell / Dunkel',
  collections: 'Kollektionen',
  collectionsHint: 'Bis zu vier lokale Kollektionen. Ihre Werte werden erst beim Export gelesen.',
  noCollections:
    'Keine lokalen Variablenkollektionen gefunden. Styles und ausgewählte Komponenten können trotzdem übertragen werden.',
  extended: 'Erweiterte Kollektion: in Transfer v1 nicht unterstützt',
  contexts: 'Modus-Profile',
  contextsHint:
    'Wähle in jedem Profil genau einen Modus je Kollektion. Es werden keine Kombinationen automatisch erzeugt.',
  contextLabel: 'Profilname',
  contextDefault: 'Profil',
  chooseMode: 'Modus ausdrücklich wählen',
  addContext: 'Weiteres Profil',
  removeContext: 'Profil entfernen',
  styles: 'Lokale Styles übertragen',
  components: 'Ausgewählte Komponenten übertragen',
  previews: 'Begrenzte PNG-Vorschauen hinzufügen',
  componentHint:
    'Nur ausgewählte Komponenten und Varianten eines ausgewählten Komponentensets. Instanzen und fremde Bibliotheken werden nicht importiert.',
  previewHint:
    'Höchstens acht PNGs mit 256 × 256 Pixeln. Sie zeigen das aktuelle Canvas-Aussehen, nicht alle Modus-Profile.',
  export: 'Transfer-ZIP erstellen',
  download: 'Transfer-ZIP speichern',
  exported:
    'Transfer erstellt. Speichere die Datei und prüfe sie anschließend im Figma-Import von Varynth.',
  ready: 'Datei und Auswahl gelesen. Wähle die gewünschten Daten und Modi.',
  working: 'Figma-Daten werden gelesen …',
  exporting: 'Transfer-ZIP wird vorbereitet …',
  unavailable: 'Figma konnte die Auswahl nicht lesen. Prüfe die Datei und versuche es erneut.',
  limit:
    'Die Auswahl überschreitet die Transfergrenzen. Wähle weniger Kollektionen, Variablen oder Komponenten.',
  changed: 'Datei, Modi oder Komponentenauswahl wurden geändert. Lies die Auswahl erneut ein.',
  modeRequired: 'Wähle in jedem Profil einen gültigen Modus für jede ausgewählte Kollektion.',
  timeout:
    'Das Lesen hat sein Zeitlimit erreicht. Schließe das Plugin, falls Figma nicht zurückkehrt. Es wird kein weiterer Leseauftrag gleichzeitig gestartet.',
  busy: 'Der vorherige Figma-Auftrag ist noch nicht beendet. Warte darauf oder schließe das Plugin.',
  unsupported:
    'Diese Figma-Daten können mit Transfer v1 nicht vollständig gelesen werden. Es wurde keine Ersatzdatei erzeugt.',
  noNetwork: 'Dateibasiert · ohne Netzwerkzugriff',
  warnings: 'Hinweise zum Export',
  previewSkipped:
    'Mindestens eine PNG-Vorschau wurde wegen der Mengen-, Größen- oder Geometriegrenze ausgelassen.',
  bindingsBounded:
    'Die Erfassung untergeordneter Variablenbindungen hat ihre Grenze erreicht. Die Liste kann unvollständig sein.',
  scope:
    'COLOR/FLOAT und einzelne Farb-Styles werden typisiert importiert. Andere Werte, komplexe Styles und Originalmetadaten bleiben als Rohdaten erhalten.',
  byteLimit:
    'Grenzen: vier Kollektionen und Profile, 2.048 Variablen, 256 Styles, 24 Komponenten, 4 MiB Paketdaten.',
} as const;
