Document status: Binding target architecture. Recovered from the agreed plan; implementation evidence belongs in the feature documentation. The owner confirmed Strivio on 2026-11-05. The local design milestone is complete; database, backend and frontend follow in that order.

# Design-System-Verwaltung für Browser und Desktop

## Zielbild

Eine eigenständige Anwendung, in der ihr Design-System-Projekte importiert, untersucht, bearbeitet und versioniert – manuell oder mit KI.

Browser und Desktop verwenden dieselbe Oberfläche und ein gemeinsames lokales Backend. Cloud, Produktkonten und öffentlicher Plugin-Store folgen später.

[Tokens Studio](https://tokens.studio/studio-platform) dient als Referenz für Token-Verwaltung, Themes und Abhängigkeiten. Unser Produkt umfasst zusätzlich Komponenten, Assets, Dokumentation und deren Beziehungen.

## Architektur und Speicherung

- **Strivio ist die verbindliche Vorlage:** Nx/Yarn, Angular/Mosaik, leere Views mit Presentern, Commands und Signal Forms; NestJS/Archipel mit Feature-Modulen, Services, Repositories und Query-Factories.
- Frontend und Backend bleiben getrennt. OpenAPI erzeugt die featurebezogenen Frontend-Clients; es gibt keine globale `libs/shared`-Schicht. Grundlage ist der [Strivio-Architekturvertrag](https://github.com/RueDeRennes/strivio/blob/dev/docs/architecture/workspace-and-project-boundaries/README.md).
- Electron lädt dieselbe Angular-Anwendung wie der Browser. Ein gemeinsamer Runtime-Owner startet beziehungsweise verwendet genau ein lokales Backend pro Datenverzeichnis.
- Lokal verwenden wir **PGlite hinter Prisma und Archipel**. Die [Weasel-Komposition](https://github.com/RueDeRennes/weasel/blob/dev/libs/backend/runtime/src/embedded/startEmbeddedBackend.ts) ist die technische Referenz. Nutzer benötigen dadurch keinen separat installierten PostgreSQL-Server.
- Das Backend speichert Projekte, Revisionen, Originalimporte und Assets. Ein versioniertes Projekt-ZIP ermöglicht Sicherung und Austausch.
- **User-requested storage clarification:** PGlite remains authoritative. Desktop must let the user choose a repository parent and persist a private per-project binding to its managed `design-system` child, outside the portable design document. Saved revisions project as a readable native package; pending work survives restart, and external edits cause a conflict rather than automatic import. Browser clients can inspect/synchronize an existing binding; selecting a new destination requires the native picker. Detaching preserves written files. This is a saved-revision projection, not a bidirectional folder-backed project or a relocation of the runtime database and assistant profiles.
- Jede Änderung erhält eine Ausgangsrevision. Veraltete Änderungen erzeugen einen sichtbaren Konflikt. Browser und Desktop erhalten Aktualisierungen über einen gemeinsamen Ereigniskanal.
- Der lokale Dienst besitzt eine technische Zugriffssicherung über Loopback, erlaubte Origins und lokale Sitzungen. Dafür entsteht kein Produktlogin.

## Projektverwaltung und Visualisierungen

Ein Projekt bündelt ein Design-System mit seinen Marken, Themes, Komponenten, Dokumenten und Quellen.

Die Projektverwaltung umfasst Anlegen, Öffnen, Umbenennen, Duplizieren, Archivieren, Importieren und Exportieren sowie gespeicherte Versionsstände.

| Bereich                               | Darstellung                                                                         |
| ------------------------------------- | ----------------------------------------------------------------------------------- |
| Projektübersicht                      | Projekte mit Quellen, Änderungsstand und erkannten Problemen                        |
| Tokens                                | Suchbarer Baum beziehungsweise Tabelle, typgerechte Vorschau und Detailansicht      |
| Farben und Typografie                 | Farbflächen, Transparenz, Farbräume und echte Schriftmuster                         |
| Abstände, Radien, Schatten und Motion | Beschriftete Skalen, Anwendungsbeispiele und gezielt gestartete Bewegungsvorschauen |
| Themes und Marken                     | Vergleichsmatrix derselben Tokens über ausgewählte Kontexte                         |
| Abhängigkeiten                        | Fokussierter Graph mit Referenzen und betroffenen Folgeelementen                    |
| Komponenten                           | Katalog mit Varianten, Dokumentation, Token-Bezügen und vorhandenen Vorschauen      |
| Änderungen                            | Fachlicher Diff einschließlich abgeleiteter Auswirkungen                            |

Die Ansichten zeigen sowohl Originaldefinitionen als auch aufgelöste Werte. Fehlende Schriften, ungültige Referenzen und unbekannte Werte bleiben erkennbar. Komponentenbezüge werden nur angezeigt, wenn entsprechende Bindungsdaten vorliegen.

Komponenten bleiben zunächst ein Katalog mit Vorschauen; ein Komponenten-Quellcodeeditor gehört nicht zur ersten Version.

## Import, Bearbeitung, KI und Plugins

**Datenmodell und Import**

- Tokens und Theme-Kontexte orientieren sich an [DTCG Format und Resolver 2025.10](https://www.designtokens.org/tr/2025.10/resolver/). `@terrazzo/parser` übernimmt hinter einer kleinen Backend-Schnittstelle Parsing und Auflösung; die zugesagten Funktionen werden gezielt geprüft.
- Erste Importprofile: **Claude Design, DTCG, Tokens Studio und Mosaik**.
- Claude-Pakete werden einschließlich Tokens, Komponentenbeschreibungen, Richtlinien und Assets übernommen. Die [dokumentierte Paketstruktur](https://academy.claude.com/tutorials/create-a-design-system-with-claude) wird nicht mit einem universellen, stabilen Austauschformat gleichgesetzt.
- Mosaik-Importe bevorzugen strukturierte Theme-Daten. `DESIGN.md` und `COMPONENTS.md` ergänzen Dokumentation und KI-Kontext; erkannte Markdown-Profile lassen sich auch einzeln importieren.
- Jeder Import zeigt Zuordnungen, Konflikte und Übertragungsverluste vor der Übernahme. Originaldaten und unbekannte Erweiterungen bleiben erhalten. Importierter Code wird dabei nicht ausgeführt.
- Figma erhält anschließend ein eigenes Transfer-Plugin für Variablen, Modes, Styles, Komponentenmetadaten und Vorschaubilder. Der erste Weg verwendet Dateien und benötigt keine eigene Produktcloud.

**Ein gemeinsamer Bearbeitungsweg**

Manuelle Eingaben, KI und Plugins erzeugen Änderungen, die das Backend prüft und revisionsgebunden übernimmt. KI- und Importvorschläge erhalten vor der Übernahme einen Diff.

Die KI kann Systeme erklären, Token-Strukturen ergänzen, Themes vorschlagen, Inkonsistenzen finden und Dokumentation bearbeiten.

**KI-Anbindung**

- Synapse besitzt native Assistenten sowie API-Key-Authentisierung im lokalen Backend.
- API-Inferenz verwendet Archipel Intelligence und dessen vorhandene AI-SDK-Anbindung.
- Beide Oberflächen bieten dieselben verfügbaren Verbindungen an. Native Anmeldung wird ausdrücklich gestartet; API-Keys werden über die Oberfläche eingegeben.
- API-Keys bleiben zunächst für die Backend-Sitzung im Arbeitsspeicher. Sie gelangen nicht in Projekte, Exporte oder Plugin-Eingaben.
- Streaming verändert keine gespeicherten Projektdaten. Erst vollständige, geprüfte Ergebnisse werden übernehmbar.

**Lokale Plugins**

Ein versioniertes SDK unterstützt zunächst Importer, Exporter, Prüfungen und Token-Transformationen. Pakete deklarieren Identität, Version, Fähigkeiten und unterstützte Formate.

Externe Plugins laufen in einem isolierten Worker innerhalb eines abgeschotteten Frames. Sie erhalten ausgewählte Daten und liefern Vorschläge oder Exportdateien zurück. Das Backend prüft sämtliche Ergebnisse. Store, automatische Updates und frei erweiterbare Produktoberflächen folgen später.

## Umsetzung und Abnahme

1. **Lokalen Grundablauf herstellen:** gemeinsames Backend, PGlite, Browser und Electron; Projekte anlegen, speichern, nach Neustart öffnen und als ZIP übertragen.
2. **Projektverwaltung und Visualisierungen umsetzen:** ein durchgängiges Testprojekt mit mehreren Themes, Aliasen, Komponenten, Dokumentation und Assets.
3. **Import und Bearbeitung vervollständigen:** Claude Design, DTCG, Tokens Studio und Mosaik; Änderungen, Versionsstände und nachvollziehbare Importberichte.
4. **KI und lokale Plugins anbinden:** denselben Prüf- und Übernahmeweg verwenden; anschließend Figma-Transfer ergänzen.

Zur Abnahme gehören:

- Derselbe Projektstand ist in Browser und Desktop sichtbar und überlebt einen Backend-Neustart.
- Aliasauflösung, Theme-Vergleich und Änderungsfolgen stimmen mit den gespeicherten Daten überein.
- ZIP-Roundtrips erhalten Inhalte und Originalquellen.
- Abbruch, ungültige Plugin-Ausgabe und konkurrierende Änderungen beschädigen keinen Projektstand.
- Echte Claude-Exporte und ein tatsächlicher Figma-Plugin-Durchlauf belegen die jeweilige Kompatibilität.
- Reale KI-Aufrufe werden getrennt von kontrollierten Testantworten nachgewiesen.
- PGlite/Prisma, Runtime-Lebenszyklus und native Paketierung erhalten eigene Prüfungen.

**Festgelegte Grenzen:** zunächst eigene Projekte und Teamnutzung; lokale Datenhaltung ohne Produktkonto; Aufgabenverwaltung, Cloud-Zusammenarbeit und öffentlicher Store kommen später. Externe KI-Anbieter und Figma können weiterhin Internet und eigene Zugänge benötigen.
