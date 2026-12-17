# Screen-Übersicht

Der klickbare Varynth-Entwurf enthält **16 Ansichten in Hell und Dunkel**.
Er startet ohne Fragment in der Projektübersicht. Alle Daten sind Beispiele und
leben nur in der aktuellen Browser-Sitzung; Neuladen stellt den Ausgangsstand her.

| Ansicht               | Route            | Screenshots                                                                                          | Aufgabe                                                               |
| --------------------- | ---------------- | ---------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| Projektübersicht      | `#overview`      | [Hell](previews/screens/overview-light.jpg) · [Dunkel](previews/screens/overview-dark.jpg)           | Status, Beziehungen und Einstieg in die Projektbereiche               |
| Projekte              | `#projects`      | [Hell](previews/screens/projects-light.jpg) · [Dunkel](previews/screens/projects-dark.jpg)           | Projektkarten, Suche und Start eines neuen Systems                    |
| Neues Projekt         | `#new-project`   | [Hell](previews/screens/new-project-light.jpg) · [Dunkel](previews/screens/new-project-dark.jpg)     | Name, Namespace, Kontexte, Validierung und leerer Projektstart        |
| Token-Workspace       | `#tokens`        | [Hell](previews/screens/tokens-light.jpg) · [Dunkel](previews/screens/tokens-dark.jpg)               | Definition, Auflösung, Entwurf, Verwendung und Beziehungen            |
| Themes                | `#themes`        | [Hell](previews/screens/themes-light.jpg) · [Dunkel](previews/screens/themes-dark.jpg)               | Light/Dark wählen und semantische Werte vergleichen                   |
| Komponenten           | `#components`    | [Hell](previews/screens/components-light.jpg) · [Dunkel](previews/screens/components-dark.jpg)       | Button, Link und Badge mit Zuständen und Tokenbindungen               |
| Assets                | `#assets`        | [Hell](previews/screens/assets-light.jpg) · [Dunkel](previews/screens/assets-dark.jpg)               | Dateiraster, Suche, Leerzustand und Herkunftsdetails                  |
| Dokumentation         | `#documentation` | [Hell](previews/screens/documentation-light.jpg) · [Dunkel](previews/screens/documentation-dark.jpg) | Richtlinien lesen, Markdown-Entwurf bearbeiten und übernehmen         |
| Versionen & Freigaben | `#versions`      | [Hell](previews/screens/versions-light.jpg) · [Dunkel](previews/screens/versions-dark.jpg)           | Vergleich, Kommentar, Freigabe und Demo-Release                       |
| Import                | `#import`        | [Hell](previews/screens/import-light.jpg) · [Dunkel](previews/screens/import-dark.jpg)               | Quelle wählen, Inhalte zuordnen und Ergebnis prüfen                   |
| Plugins               | `#plugins`       | [Hell](previews/screens/plugins-light.jpg) · [Dunkel](previews/screens/plugins-dark.jpg)             | Lokale Erweiterungen, Store-Vorschau und Berechtigungsprüfung         |
| Verbindungen          | `#connections`   | [Hell](previews/screens/connections-light.jpg) · [Dunkel](previews/screens/connections-dark.jpg)     | Figma, Cloud, Git und Synapse mit Einrichtungs- und Konfliktzuständen |
| KI-Arbeitsbereich     | `#assistant`     | [Hell](previews/screens/assistant-light.jpg) · [Dunkel](previews/screens/assistant-dark.jpg)         | Vorschläge für Tokens, Komponenten und Dokumente prüfen               |
| Einstellungen         | `#settings`      | [Hell](previews/screens/settings-light.jpg) · [Dunkel](previews/screens/settings-dark.jpg)           | Workspace-Name, Web/Desktop-Ansicht und Rollenübersicht               |
| Konto & Workspace     | `#account`       | [Hell](previews/screens/account-light.jpg) · [Dunkel](previews/screens/account-dark.jpg)             | Demo-Anmeldelink, Bestätigung und Workspace-Auswahl                   |
| Varynth Design-System | `#foundations`   | [Hell](previews/screens/foundations-light.jpg) · [Dunkel](previews/screens/foundations-dark.jpg)     | Soho, Typografie, Palette, Komponenten und Formsystem                 |

## Zusammenhängende Abläufe

- **Projektstart:** Formular mit Fehlerzustand → leerer Projektentwurf → Karte in
  der Projektübersicht. Mehrere leere Entwürfe lassen sich in derselben Sitzung
  anlegen und wieder öffnen. Sie enthalten Metadaten; der befüllte Arbeitsbereich
  bleibt das gemeinsame Orbit-Beispiel.
- **System bearbeiten:** Token auswählen → Definition und Auflösung prüfen → Wert
  als Entwurf ändern → Auswirkungen im gebundenen Beispiel ansehen → übernehmen
  oder verwerfen. Entwürfe bleiben je Token und Kontext erhalten.
- **Komponenten verstehen:** Baustein auswählen → Default/Disabled ansehen →
  Tokenbindungen prüfen → Dokumentation öffnen. Alle drei Komponenten haben ein
  gerendertes, explizit gebundenes Mosaik-Beispiel.
- **Dokumentation pflegen:** Richtlinie lesen → Markdown-Entwurf bearbeiten →
  übernehmen. Überschriften und Absätze werden als Vorschau gerendert.
- **Version freigeben:** historischen Vergleich wählen → Auswirkungen ansehen →
  Kommentar ergänzen → Demofreigabe erteilen → Demo-Release erstellen. Eine Freigabe
  ist ein eigener Schritt vor dem Release; es findet keine Veröffentlichung statt.
- **Plugin ergänzen:** Installiert/Entdecken wechseln → Beispielpaket auswählen →
  Herkunft und Berechtigungen prüfen → für die Demo aktivieren → deaktivieren oder
  aus der Beispielsitzung entfernen.
- **Quelle anbinden:** Verbindung vorbereiten → Umfang prüfen → Demoverbindung
  bestätigen. Figma zeigt zusätzlich einen Konflikt mit expliziter Entscheidung
  zwischen lokalem und Quellwert. Eine übernommene Beispielentscheidung ändert den
  Light-Wert im gemeinsamen Tokenmodell.
- **Cloud-Einstieg:** Demo-Anmeldelink anfordern → Bestätigung ansehen →
  Beispiel-Workspace wählen → zur vorbereiteten Cloud-Verbindung zurückkehren.
  Die E-Mail wird weder versendet noch für eine Anmeldung verwendet.
- **KI-Vorschlag:** Tokens, Komponenten oder Dokumentation als Aufgabe wählen →
  feste Beispielausgabe ansehen → Vorschlag bewusst übernehmen. Ein manueller
  Tokenentwurf blockiert eine kollidierende Übernahme; ein veränderter Ausgangswert
  erfordert einen neuen Vorschlag. Dokumentvorschläge landen zunächst im Editor.
- **Web/Desktop:** Die Ansicht in Einstellungen wechseln. Synapse zeigt in der
  Web-Ansicht den Desktop-Einstieg; es wird keine native Anwendung gestartet.

## Zusätzliche Zustandsbilder

| Zustand                               | Vorschau                                                         |
| ------------------------------------- | ---------------------------------------------------------------- |
| Neuer, leerer Projektentwurf          | [Projektstart](previews/screens/project-empty.jpg)               |
| Bearbeitete Richtlinie                | [Dokument](previews/screens/documentation-edited.jpg)            |
| KI-Vorschlag als Dokumententwurf      | [Editor](previews/screens/documentation-ai-draft.jpg)            |
| Freigabe mit Kommentar                | [Review](previews/screens/version-review.jpg)                    |
| Plugin-Berechtigungen vor Aktivierung | [Berechtigungen](previews/screens/plugin-permissions.jpg)        |
| Erweiterte lokale Plugin-Liste        | [Installiert](previews/screens/plugins-installed.jpg)            |
| Figma-Konfliktentscheidung            | [Konflikt](previews/screens/figma-conflict.jpg)                  |
| Synapse in der Web-Ansicht            | [Desktop-Einstieg](previews/screens/synapse-web-unavailable.jpg) |
| Demo-Anmeldelink vorbereitet          | [Bestätigung](previews/screens/account-link-ready.jpg)           |
| Arbeitsbereich auswählen              | [Workspace-Auswahl](previews/screens/workspace-selection.jpg)    |
| Cloud-Demoverbindung                  | [Verbindungsdetails](previews/screens/cloud-connected.jpg)       |
| KI trifft auf manuellen Entwurf       | [Entwurfsschutz](previews/screens/assistant-draft-conflict.jpg)  |
| KI im Token-Inspector                 | [Inspector](previews/screens/token-inspector-ai.jpg)             |
| Übernommene Workspace-Einstellung     | [Einstellungen](previews/screens/settings-saved.jpg)             |

## Gemeinsamer Rahmen

Der Header bleibt sichtbar, während die Inhaltsfläche scrollt. Navigation und
Token-Inspector verwenden echte `mosaik-split`-Komponenten. Ziehen, Pfeiltasten und
Home/End verändern die Breiten innerhalb ihrer Grenzen. Die Größen bleiben beim
Ansichts- und App-Themewechsel erhalten.

Oberhalb des Sidebar-Fußbereichs erscheint eine zufällig ausgewählte
Mosaik-Komponente. Die Karte öffnet deren Mosaik-Webseite in einem neuen Tab.
Schließen entfernt sie aus der Ansicht; nach zufällig zwei bis fünf Minuten
erscheint eine andere Karte. Navigation und Themewechsel setzen diesen Zeitraum
nicht zurück. Ein Wiedererscheinen übernimmt keinen Fokus.

## Aussagegrenzen

Dieser Entwurf macht die Kernbereiche und ausgewählte Abläufe überprüfbar. Er ist
kein implementiertes Cloud-/Desktop-Produkt. Der Import verwendet dasselbe feste
Orbit-Paket für seine vier Quellszenarien; er liest keine Benutzerdatei. Konto,
Verbindungen, Plugin-Pakete und KI-Ausgaben bleiben klar beschriftete Simulationen.
Die Dokumentvorschau unterstützt Überschriften und Absätze, keinen vollständigen
Markdown-Editor. Nichtfarbige Tokenwerte werden bisher nur auf leeren Inhalt geprüft.

Reale Adapter, native Ausführung, Plugin-Isolation, Persistenz, Konflikte mehrerer
Personen und tatsächliche Berechtigungsdurchsetzung gehören in die spätere
Implementierung. Die genaue Prüfung und bekannte Mosaik-Befunde stehen in
[verification.md](verification.md).
