import type { IImportGuide } from '../models/IImportGuide';

/** Export instructions describe verified file workflows, not universal vendor export menus. */
export const importGuidesDe: readonly IImportGuide[] = [
  {
    format: 'claude',
    label: 'Claude Design',
    where:
      'Im Claude-Webportal das eigene Design-System-Artefakt öffnen. Der aktuelle Weg beginnt dort mit „Chat starten mit Claude“.',
    steps: [
      'Claude um einen vollständigen Export der Original-Projektdateien und aller binären Assets bitten. Dafür ausschließlich die offiziellen lesenden Artefakt-Werkzeuge verwenden lassen.',
      'Ein ZIP je Design-System sowie eine Dateiliste mit Pfaden, Größen und SHA-256-Prüfsummen anfordern. Fehlende Dateien oder Assets müssen ausdrücklich benannt werden.',
      'Die erzeugten ZIP-Dateien herunterladen. Falls Chrome mehrere Downloads blockiert, für diesen Download „Mehrere Dateien herunterladen“ erlauben.',
    ],
    files:
      'Das vollständige Original-ZIP einschließlich project/tokens.json, project/design-system.json, Komponenten-Dokumentation und vorhandener Assets. Unterstützte ältere CSS-Pakete oder bereits vorhandene Claude-Design-ZIP-Exporte sind ebenfalls möglich.',
    importSteps:
      '„Claude Design“ wählen, ein ZIP auswählen und „Importvorschau prüfen“ öffnen. Tokens, Kontexte, Komponenten und Diagnosen prüfen; erst „Import übernehmen“ speichert.',
    availability:
      'Dieser aktuelle Webportal-Weg wurde mit echten Systemen geprüft. Es gibt keinen hier vorausgesetzten universellen „Alles exportieren“-Knopf. Ältere Sammeldownloads können neuere Systeme auslassen. HTML, JavaScript und mitgelieferte Anweisungsdateien bleiben erhaltene Quelldaten.',
    prompt:
      'Exportiere dieses Design-System vollständig mit allen Original-Projektdateien und binären Assets. Nutze ausschließlich offizielle lesende Artefakt-Werkzeuge. Erstelle ein ZIP pro System und eine Dateiliste mit vollständigen Pfaden, Dateigrößen und SHA-256-Prüfsummen. Bewahre die Originalbytes und Ordnerstruktur. Ändere keine Dateien und führe keinen enthaltenen Quellcode aus. Benenne fehlende oder nicht zugängliche Dateien und Assets ausdrücklich.',
    sources: [
      {
        label: 'Claude Design: offizieller Einstieg',
        href: 'https://support.claude.com/en/articles/14604416-get-started-with-claude-design',
      },
      {
        label: 'Wechsel von eigenständigem Claude Design zu Claude',
        href: 'https://support.claude.com/en/articles/17440474-move-from-standalone-claude-design-to-claude',
      },
    ],
  },
  {
    format: 'tokens-studio',
    label: 'Tokens Studio',
    where:
      'Im Tokens-Studio-Plugin für Figma. Je nach Version können Menünamen und Positionen abweichen.',
    steps: [
      'Im Plugin unten links „Tools“ öffnen und „Export to file/folder“ wählen.',
      'Für den dokumentierten ZIP-Weg „Multiple Files“ wählen und Tokens.zip herunterladen.',
      'Alle benötigten Token-Sets sowie $themes.json und $metadata.json zusammenhalten. Alternativ ist ein unterstütztes kombiniertes Token-JSON möglich.',
    ],
    files:
      'Tokens.zip oder zusammengehörige Token-JSON-Dateien einschließlich Theme- und Metadaten. Relative Referenzen und Set-Reihenfolge erhalten; erzeugte CSS-Dateien ersetzen die Tokenquellen nicht.',
    importSteps:
      '„Tokens Studio“ wählen, Paket oder JSON-Dateien auswählen und die Vorschau prüfen. Theme-Auswahl, Referenzen und Warnungen vor „Import übernehmen“ kontrollieren.',
    availability:
      'Unterstützt erkannte Einzel- und Mehrdateiprofile. Nicht unterstützte Ausdrücke bleiben als Diagnosen sichtbar; eine Dateiauswahl stellt keine laufende Verbindung zu Tokens Studio her.',
    sources: [
      {
        label: 'Tokens Studio: offizielle Exportanleitung',
        href: 'https://documentation.tokens.studio/guides/migrating-from-tokens-studio-for-figma-plugin-to-the-tokens-studio-platform',
      },
    ],
  },
  {
    format: 'dtcg',
    label: 'DTCG',
    where: 'Im Quellwerkzeug oder Repository, das die Design-Tokens als DTCG-Daten bereitstellt.',
    steps: [
      'Die Token-JSON-Dateien im unterstützten DTCG-Format bereitstellen. Bei einem Resolver den Stand 2025.10 verwenden.',
      'Den optionalen Resolver und sämtliche lokal referenzierten Sets mitnehmen. Relative Pfade und Ordnerstruktur erhalten.',
      'Zusammengehörige Dateien als ein ZIP verpacken oder die JSON-Dateien gemeinsam auswählen. Es gibt dafür keinen einheitlichen Exportknopf in allen Quellwerkzeugen.',
    ],
    files:
      'DTCG-Token-JSON und optional ein Resolver 2025.10 samt lokalen Quelldateien. Ein ZIP bewahrt verschachtelte Pfade zuverlässiger als eine lose Dateiauswahl.',
    importSteps:
      '„DTCG / Resolver 2025.10“ wählen. In der Vorschau Sets, Kontexte und Alias-Ziele prüfen, Fehler beheben und anschließend „Import übernehmen“ wählen.',
    availability:
      'Referenzen werden innerhalb des ausgewählten Pakets aufgelöst. Fehlende Quellen oder nicht unterstützte Tokenwerte werden gemeldet; externe URLs werden nicht nachgeladen.',
    sources: [],
  },
  {
    format: 'mosaik',
    label: 'Mosaik',
    where:
      'Im eigenen Mosaik-Projekt vorhandene Theme-Daten oder bereits generierte Design-Dokumentation verwenden.',
    steps: [
      'Für JSON die reinen strukturierten Theme-Daten mit name, layout, scheme und palette bereitstellen; scheme und palette benötigen Light und Dark.',
      'Alternativ eine bereits mit mosaik-design-md erzeugte DESIGN.md und optional die zugehörige COMPONENTS.md auswählen.',
      'Zusammengehörige Dateien unverändert als ZIP oder Dateiauswahl übernehmen. TypeScript-Konfigurationen werden beim Import nicht ausgeführt.',
    ],
    files:
      'Ein unterstütztes Theme-JSON oder die erkennbar generierte DESIGN.md mit optionaler COMPONENTS.md. Beliebiges Markdown allein ist kein Mosaik-Theme-Profil.',
    importSteps:
      '„Mosaik Theme / DESIGN.md“ wählen. Die erkannten Grundlagen und gegebenenfalls dokumentierten Bindungen in der Vorschau prüfen, dann „Import übernehmen“.',
    availability:
      'Die JSON-Projektion übernimmt bekannte Layout-, Schrift-, Scheme- und Palettenwerte. Weitere Theme- oder CSS-Eigenschaften bleiben in den Originalen; ausführbare Komponenten entstehen daraus nicht.',
    sources: [],
  },
  {
    format: 'figma',
    label: 'Figma',
    where:
      'In Figma Design über das vorbereitete lokale Varynth-Transferplugin. Installation und echter Figma-Durchlauf sind derzeit noch nicht abgenommen; dafür ist eine echte Figma-Entwicklungsplugin-ID erforderlich.',
    steps: [
      'Im vorbereiteten Entwicklungsweg die gewünschten Komponenten auswählen und im Plugin „Datei und Auswahl lesen“ wählen.',
      'Lokale Collections und explizite Modus-Profile wählen. Styles und Komponentenmetadaten sowie begrenzte PNG-Vorschauen sind optional.',
      '„Transfer-ZIP erstellen“ wählen, Exportwarnungen prüfen und anschließend „Transfer-ZIP speichern“.',
    ],
    files:
      'Das versionierte Transfer-ZIP mit varynth.figma.json und vorhandenen Vorschauen. Eine einzelne varynth.figma.json ist möglich, wenn keine fehlenden Vorschaudateien referenziert werden. Allgemeine .fig-Dateien sind dieses Profil nicht.',
    importSteps:
      '„Figma-Transferdatei“ wählen und die Vorschau prüfen. Collections, Profile und unterstützte Werte kontrollieren; „Import übernehmen“ speichert die geprüfte Übertragung.',
    availability:
      'Der Dateiimport und die vorbereitete Plugin-Implementierung sind vorhanden. Es gibt keinen veröffentlichten Store-Plugin-Nachweis oder allgemeinen Figma-Sync. Transfer v1: maximal 2.048 Variablen, 256 Styles, 24 Komponenten und 4 MiB entpackte Daten.',
    sources: [],
  },
  {
    format: 'varynth',
    label: 'Varynth',
    where: 'Im gespeicherten Varynth-Projekt oder in dessen Versionsansicht.',
    steps: [
      '„Projekt-ZIP exportieren“ wählen, um den aktuellen gespeicherten Stand herunterzuladen.',
      'Für einen älteren Stand unter „Versionen“ die Revision ansehen und „Diesen Stand exportieren“ wählen.',
      'Das vollständige .varynth.zip einschließlich der erhaltenen Originale und Assets aufbewahren.',
    ],
    files:
      'Ein vollständiges Varynth-Projekt-ZIP. Es enthält den gewählten Stand und zugehörige Dateien; Projektname, Namespace und die gesamte frühere Revisionshistorie werden nicht als Projektkatalog übertragen.',
    importSteps:
      'Ein neues empfangendes Projekt anlegen, „Varynth Projekt-ZIP“ wählen, die ZIP-Datei auswählen und die Vorschau prüfen. Erst „Import übernehmen“ speichert eine neue Revision im Zielprojekt.',
    availability:
      'Der native Dateiaustausch erhält Definitionen und Originalbytes. Ein Import ersetzt die aktuelle Definition des Zielprojekts; für eine unabhängige Kopie ein eigenes Projekt verwenden.',
    sources: [],
  },
];
