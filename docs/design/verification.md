# Designprüfung — 4. November 2026

## Umfang und Grundlage

Geprüft wurde der lokale HTML-/Web-Component-Entwurf mit sechzehn Ansichten und
weiteren Demo-Zuständen. Mosaik Soho, Inter, die unveränderte Theme-Palette sowie
10 px Radius, 1 px Kontur und 8 px Basiseinheit sind die gewählte Grundlage.
App-Darstellung und die Light/Dark-Kontexte von Orbit bleiben unabhängig.

Der Designer-Workflow wurde für Grundlagen, Komposition, öffentliche Komponenten-
APIs, Interaktion und visuelle Prüfung verwendet. Das Ergebnis ist ein
Designprototyp; es wurde keine Angular-/Electron-Anwendung oder Cloud-Plattform
aufgesetzt.

## Ausgeführte Checks

- `node tools/build.mjs`: modulare Vorschau und einzelne HTML-Ausgabe erfolgreich
  gebaut. Die letzte Änderung am Token-Inspector-Prompt wurde zusätzlich im Browser
  geprüft.
- Mosaik `design-md check`: `DESIGN.md` und `COMPONENTS.md` sind aktuell.
  `@google/design.md` ist nicht installiert; dessen optionale Schema-Prüfung wurde
  nicht ausgeführt.
- Designer-Anwendungschecker: **46 gerenderte Host-Markup-Snapshots, 0 Fehler,
  0 Warnungen**. Der Anwendungsmodus prüft native Steuerelemente, zählt aber keine
  Mosaik-Instanzen und bewertet keine Styles. Bibliotheksinterne native Elemente
  in den gebündelten Shadow-DOM-Templates wurden folgerichtig ausgeschlossen.
- Ein unabhängiger HTML-Parser fand keine selbst geschriebenen nativen Form-
  oder Tabellen-Steuerelemente in diesen Snapshots. Seine Mosaik-Zählung steht
  unten; sie zählt deklarierte Hosts, nicht interne Komponenten im Shadow DOM.
- Fixture-Assertions: 24 Tokens, sechs Aliasse, drei Komponentenbindungen,
  Light/Dark-Auflösung, Weitergabe eines Entwurfs durch Aliasse, Referenzkette
  sowie Diagnose fehlender und zyklischer Referenzen bestanden.
- Promotion-Controller mit kontrollierter Zeit: vier mögliche Komponenten,
  sofortiges Schließen, nur ein Timer bei wiederholtem Schließen, stabiler Termin
  bei Zustandsabfragen, Unter-/Obergrenze von 120/300 Sekunden, anderer Rückkehr-
  eintrag und Timer-Cleanup bestanden. Im laufenden Browser wurde eine geschlossene
  Color-Picker-Karte später wieder als Button-Karte beobachtet.
- Portable Ausgabe: ein ausführbares Inline-Skript besteht `node --check`, zwei
  Inter-Dateien und die gesammelten Lizenzhinweise sind eingebettet. Keine externen
  `src`-/`href`-Ressourcen im statischen Dokument und keine externen CSS-Font-URLs.
  Das stellt die Bündelung fest, nicht die Laufzeit unter dem Dateiprotokoll.

| Basisscreen, Hell | Mosaik-Hosts | Verschiedene Elementtypen |
| ----------------- | -----------: | ------------------------: |
| Konto             |           36 |                         9 |
| Assets            |           49 |                         9 |
| KI-Arbeitsbereich |           47 |                         9 |
| Komponenten       |           65 |                        17 |
| Verbindungen      |           46 |                         9 |
| Dokumentation     |           41 |                         8 |
| Foundation-Board  |           47 |                        10 |
| Import            |           43 |                         7 |
| Neues Projekt     |           43 |                        11 |
| Übersicht         |           63 |                        10 |
| Plugins           |           46 |                        10 |
| Projekte          |           48 |                         9 |
| Einstellungen     |           59 |                        18 |
| Themes            |           78 |                        18 |
| Tokens            |          144 |                        19 |
| Versionen         |           64 |                        15 |

Der Token-Specimen-Container enthält die deklarierte Ausnahme
`Noninteractive rendering of managed design-system data`. Sie betrifft die
Darstellung von Quelldatenfarben; seine Aktion bleibt ein Mosaik Button. Auch die
verwalteten Theme-, Komponenten- und Asset-Vorschauen benutzen bewusst deren
Domainfarben. Diese Werte werden nicht zu Varynths App-Theme.

## Browsernachweise

Alle sechzehn Ansichten wurden in **Hell und Dunkel** geöffnet, geprüft und zuletzt
bei **1280 × 900** erfasst: 32 Basisscreens. Frühere Prüfungen nutzten auch die
laufenden 1280 × 720 beziehungsweise breiteren Desktopansichten. Die finale
Screen-Übersicht verlinkt zusätzliche Zustandsbilder.

Eine auf knapp 318 px verbreiterte Sidebar wurde bei 1280 px mit Projekte,
Komponenten, Verbindungen und Konto kombiniert. Deren Inhaltsflächen blieben
958 px breit und hatten jeweils ebenfalls 958 px Scrollbreite: kein ungewolltes
horizontales Scrollen der gesamten Fläche. Der Header blieb bei `top = 0`.
Temporäre Viewport-Overrides wurden nach der Prüfung zurückgesetzt.

Tatsächlich über die Oberfläche durchgespielte Abläufe:

- Sidebar und Inspector mit der Maus gezogen, beide per Pfeiltasten bedient;
  Home/End erreichten die konfigurierten Grenzen. Eine Einstellung von ungefähr
  228/342 px blieb beim Ansichts- und Themewechsel unverändert. Ein ungespeicherter
  Tokenwert und seine Aliasvorschau blieben dabei erhalten.
- Tokenauswahl, fünf Gruppen, Suche/Leerzustand/Reset, ungültiger Farbwert mit
  deaktiviertem Übernehmen, gültiger Entwurf, Übernahme und Verwerfen. Der
  App-Modus ließ sich unabhängig vom verwalteten Kontext ändern.
- Theme-Karte per Enter ausgewählt; Default/Disabled einer Komponente geprüft.
  Das Link-Beispiel öffnete die Dokumentation.
- Richtlinie im Editor geändert und übernommen; Asset-Suche ohne Treffer und
  Wiederherstellung aller vier Karten.
- Historischen Vergleich gewählt, Freigabekommentar ergänzt, Demofreigabe erteilt
  und Demo-Release erstellt. Die Projektübersicht zeigte danach v0.7.0 als Demo.
- Plugin-Store-Vorschau geöffnet, Figma-Bridge-Berechtigungen geprüft, für die Demo
  aktiviert, in der lokalen Liste mit drei Einträgen gefunden und deaktiviert.
- Figma-Demoverbindung vorbereitet und bestätigt; Entscheidung blieb bis zur
  Auswahl deaktiviert. Der übernommene Figma-Beispielwert löste anschließend im
  Token-Workspace als `#3b82f6` auf.
- Web-Ansicht gewählt: Synapse zeigte den Desktop-Einstieg. Zur Desktop-Ansicht
  gewechselt. Cloud-Einstieg führte durch Demo-Anmeldelink, Bestätigung und
  Workspace-Auswahl zurück zur vorbereiteten Verbindung; der Header zeigte den
  gewählten Workspace-Namen.
- KI-Tokenvorschlag mit offenem manuellen Entwurf blockiert. Nach Verwerfen des
  manuellen Entwurfs blieb zunächst `#2563eb` bestehen; die bestätigte KI-Änderung
  löste anschließend durch den Alias als `#4f46e5` auf. Der Vergleich behielt seinen
  ursprünglichen Vorher-Wert. Komponentenhinweis war nur an der gewählten
  Komponente sichtbar. Dokumentvorschlag erschien zunächst im Editor und nach
  Bestätigung als eigener Abschnitt.
- Projektformular zunächst leer abgesendet: Fehlerzustand sichtbar. Zwei leere
  Projekte angelegt, vier Karten insgesamt gesehen und den ersten Entwurf wieder
  geöffnet. Workspace-Name geändert; der Header übernahm ihn.
- Mosaik-Anzeigenlink geöffnet: die externe Color-Picker-Seite und ihre Überschrift
  waren sichtbar. Danach Testtab geschlossen. Schließen der Anzeige hielt auch
  einen Ansichtswechsel aus; ihre Rückkehr erfolgte ohne Fokusübernahme.
- Importquelle, deaktiviertes Weiter vor Paketwahl, Zuordnung, Prüfung, Zurück und
  Öffnen des Demo-Systems wurden geprüft. Die Import-Simulation blieb benannt.
- Foundation-Aktion, sichtbarer Tastaturfokus und Checkbox per Space geprüft.
  Auf der langen Foundation-Seite blieb der Header auch bei gescrolltem Inhalt
  sichtbar.

Die finale vollständige Navigations-/Capture-Runde meldete **keine Konsolenfehler
oder Warnungen**. Bei der Prüfung wurde eine Dokumentüberschrift gefunden, die
noch den folgenden Absatz einschloss. Der Renderer wurde korrigiert und der
Dokument-KI-Ablauf danach erfolgreich erneut durchgespielt. Neue Detail- und
Reviewbereiche werden nach einer expliziten Aktion sichtbar gemacht; Scroll-
positionen bleiben innerhalb einer Ansicht erhalten.

## Katalog und Mosaik-Befunde

Die öffentliche Mosaik-MCP-Schnittstelle wurde konsultiert: `recipe-app-sidebar`,
`recipe-app-topbar`, `template-issue-tracker`, nativer Starter, Framework-Guide
`native` sowie Dokumentation zu Split, Anchor, Clickable, Table, Tree und
ColorPicker. Die tatsächlichen Button-Slots und Split-Ereignisse wurden außerdem
an der installierten Distribution 0.1.185 geprüft. Es wurde kein komplettes
Produkttemplate übernommen.

- Tree: die installierte Distribution hat einen leeren Auswahlhandler. Die
  Navigation verwendet deshalb die passende öffentliche Menu-Komponente.
- Split: bei initialer Pixelposition wurde vor der ersten Größenmessung ein
  fälschlich kollabiertes Panel reproduziert. Die öffentliche Prozentposition
  initialisiert zuverlässig; `lock=start/end` erhält anschließend absolute Größen.
  Der Consumer speichert die sichtbare Panelbreite statt der Griffmittelposition.
- Komplexe Auswahlflächen verwenden den öffentlichen Label-Slot von Button, dessen
  native Aktivierung Enter/Space abdeckt. Clickable wurde als visuelle Primitive
  nicht zu einem eigenen Button nachgebaut.
- Table verwendet `tableSelectionChanged`, ColorPicker `colorChanged`.
  Theme-Wechsel aktualisieren Observer und ThemeService.

Keine Vendor- oder Mosaik-Quelldatei wurde verändert. Die Befunde wurden hier
festgehalten; es wurde kein externes Issue erstellt.

## Grenzen und Übergabe

Die Browser-Sicherheitsrichtlinie lehnte eine `file://`-Navigation ab. Es wurde
kein alternativer Browser- oder Protokollweg verwendet. Der direkte Dateibetrieb
bleibt daher manuell zu prüfen; die Laufzeitnachweise gelten für die modulare
HTTP-Vorschau.

Dies ist keine Mobil-, Screenreader-, native Electron- oder Cross-Platform-
Zertifizierung. Reale Cloud-Synchronisation, Figma-API-Zugriff, Git-Schreibzugriff,
Datei-Parser, Plugin-Ausführung/Isolation, Konten, E-Mail, Synapse-Inferenz und
Persistenz wurden weder implementiert noch durch die Demos nachgewiesen.
Nichtfarbige Tokenwerte haben derzeit nur eine Prüfung auf nichtleeren Inhalt.
Die Dokumentvorschau ist ein kleiner Überschriften-/Absatzrenderer.

Die lokale, an Loopback gebundene Vorschau wird für die weitere Screen-Prüfung
bereitgehalten. Sie ist keine Veröffentlichung. Die task-eigene QA-Ansicht wurde
auf den Ausgangsstand zurückgesetzt und als aktualisierte Designvorschau offen
gehalten. Die bestehenden Benutzertabs bleiben erhalten. Ein Git-Repository oder Remote
wurde für den lokalen Designentwurf nicht angelegt; Resonanz wurde nicht verändert.
