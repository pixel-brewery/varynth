# Mit Orbit starten

Orbit ist ein ausdrücklich importierbares Beispiel-Design-System. Das Paket enthält
24 aufgelöste Tokens, darunter sechs semantische Aliasse, zwei Theme-Kontexte und
drei dokumentierte Komponenten.

## Gemeinsame Grundlagen

Die Palette bleibt in Light und Dark gleich. Semantische Tokens wie
`color.brand.primary`, `color.text.primary` und `color.background.canvas` wählen
ihren Ursprung über den DTCG-Resolver. Eine Änderung des verwalteten Kontexts
ändert die Tokenauflösung und die gebundene Vorschau.

## Vom Token zur Komponente

Button, Link und Badge sind Katalogeinträge mit dokumentierten Tokenbindungen.
Es wird kein Komponenten-Bundle ausgeführt. Der Markenauftritt verwendet die
beigefügte Datei `assets/orbit-mark.svg`; sie ist eine originale Beispieldatei.

## Bewusst speichern

Prüfe eine Änderung oder einen Import vor der Übernahme. Gespeicherte Revisionen
bleiben erhalten. Eine alte Revision wird durch einen neuen Kontrollpunkt
wiederhergestellt; die Historie wird dabei nicht überschrieben.

## Schrift

Der Schrift-Token nennt Inter mit einem Sans-Serif-Fallback. Dieses Beispielpaket
liefert keine Schriftdatei mit. Die tatsächliche Darstellung hängt von der
verfügbaren Schrift im betrachtenden System ab.
