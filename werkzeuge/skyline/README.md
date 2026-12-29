# Werkzeuge für Skyline-Modelle

Die Befehle laufen lokal im Hauptverzeichnis des Repositorys. Python 3.12 und Node.js 24 genügen. Der Bauplan bleibt beim Prüfen unverändert.

## Vor dem Einkauf

1. [Prüfbericht](../../berichte/juist.md) und Bauplan gemeinsam ansehen. Bei einem geänderten Modell zuerst die Listen neu erzeugen.
2. Die [Bestell-CSV](../../docs/daten/pick-a-brick.csv) enthält den **Gesamtbedarf**. Vorhandene Teile lassen sich wie unten beschrieben abziehen. Die ausführliche [Teileliste](../../docs/daten/teileliste.csv) ist zum Lesen und Sortieren gedacht.
3. Bei [Pick a Brick](https://www.lego.com/de-de/pick-and-build/pick-a-brick) die Liste hochladen. Abgewiesene Positionen prüfen. Erst die bestätigten Mengen mit dem Plan abgleichen. Nach dem Auspacken separat mit den gelieferten Mengen wiederholen.

Eine Elementnummer bezeichnet eine bestimmte Ausführung einschließlich Farbe. Für die grüne Platte 1 × 8 braucht Juist **24 Stück des Elements 346028** ab [Schritt 35](https://uwarring82.github.io/juist-skyline/anleitung.html#blatt-59). Die Form 3460 kommt in acht Farben vor. [LEGO](https://www.lego.com/de-de/pick-and-build/pick-a-brick?appearsIn=77981) nennt dieses Grün „Dark Green“, der Bauplan „Green“ und LDraw verwendet Farbcode 2. Beim Einkauf ist deshalb die Elementnummer entscheidend.

Der Export verwendet das [zweispaltige CSV-Format](https://brickset.com/article/114652). Die [Bestellgrenzen](https://www.lego.com/de-de/service/help-topics/article/buying-individual-lego-parts) sind mit 200 verschiedenen Elementen und 999 Stück je Element hinterlegt. Bei Überschreitung stoppt der Export in eine einzelne Datei. `python3 -m werkzeuge.skyline export --pakete ausgabe/einkauf` legt bei Bedarf mehrere nummerierte Bestellungen an, liest sie wieder ein und prüft die Summen je Element. Beim Abgleich steht `--pakete privat/nachkauf` als Alternative zu `--fehlteile` zur Verfügung. Die Dateien stehen für getrennte Bestellungen. Ein erfolgreicher Dateitest belegt weder die Lieferbarkeit noch den tatsächlichen Inhalt eines Pakets.

## Bestand abgleichen

Auf der [Teileliste](../../docs/teileliste.html) den Bereich „Bestellung prüfen“ öffnen. Eine vollständige bestätigte Bestellung oder einen gezählten Bestand inklusive bereits verbauter Teile einlesen. Die Seite rechnet lokal. Der Suchfilter hat keinen Einfluss auf das Ergebnis. Die Schaltfläche für die Fehlteile erzeugt nur die positiven Differenzen.

Alternativ zwei Spalten als UTF-8-CSV unter `privat/` ablegen. Die Elementnummer erscheint pro Datei einmal, Mengen sind positive ganze Zahlen. Bei null Stück die Zeile weglassen. Auch die Kopfzeile `Elementnummer;Anzahl` ist möglich. Zusatzspalten, Fehlerlisten, leere Listen und doppelte Positionen führen zum Abbruch. Ein Ausschnitt mit zwei Positionen sieht so aus.

```csv
elementId,quantity
346028,24
6250216,13
```

```sh
python3 -m werkzeuge.skyline abgleich privat/bestaetigt.csv --fehlteile privat/nachkauf.csv
python3 -m werkzeuge.skyline abgleich privat/paket1.csv privat/paket2.csv
```

Der zweite Aufruf addiert getrennte Pakete. Nur disjunkte Bestände kombinieren. Die Bestellung und ihre Lieferung würden dieselben Teile doppelt zählen. Fehlende Zeilen gelten als null. Der gemeldete erste Engpass setzt eine Verwendung in Schrittfolge voraus. Eine fehlende grüne Platte lässt sich bei der Prüfung nicht durch eine zusätzliche blaue ausgleichen.

Rückgabecode 0 bedeutet exakte Übereinstimmung, 1 eine Abweichung einschließlich Überschuss und 2 ungültige Daten oder einen Aufruffehler. Ohne Fehlmengen enthält die Ausgabedatei nur die Kopfzeile. Für neue Ergebnisse einen freien Dateinamen wählen. Die Verzeichnisse `privat/` und `ausgabe/` sind in Git ignoriert. Belege und private Daten gehören weder in den öffentlichen Branch noch in die CI-Protokolle.

## Größere Platten und Steine finden

```sh
python3 -m werkzeuge.skyline verbund --json ausgabe/varianten.json
python3 -m werkzeuge.skyline verbund --ohne 346028 --json ausgabe/ohne-gruene-1x8.json
```

Der zweite Aufruf sperrt das Element als **neuen Ersatz**. Sein bisheriger Bedarf bleibt erhalten. Mehrere Ausschlüsse sind möglich. Mit `--katalog` lassen sich zusätzliche Form-Farb-Kombinationen aus einem Plan oder einer Elementtabelle zulassen. Ohne Angabe stammen alle Ersatzteile aus dem Bauplan. Ein Katalogeintrag ist keine Lagerzusage.

- Die Suche testet beide Ausrichtungen jedes zulässigen Rechtecks. Die Fläche muss exakt die Vereinigung ganzer Teile derselben Farbe, Höhe, Art und desselben Abschnitts sein. Lücken, Teilüberdeckungen und überlappende Standardteile sind unzulässig.
- Berücksichtigt werden reguläre Platten und Steine mit vollem Noppenraster. Fliesen, Sonderformen, schräge oder versetzte Teile ohne passendes Raster und Dachgruppen bleiben ausgenommen. Es gibt keinen Ersatz dreier Plattenlagen durch einen Stein.
- Vorrang haben entfallende Fugen, die sich in der direkt angrenzenden Lage oben oder unten fortsetzen. Jede Kante zählt höchstens einmal. Danach entscheiden die Zahl der ersetzten Teile, die gesamte entfernte Fugenlänge und die Fläche. Die Auswertung bezieht sich auf das Ausgangsmodell.
- `auflage` zählt, an wie vielen Rasterstellen ein geprüftes Standardteil direkt darunter liegt und vor dem frühesten betroffenen Schritt verbaut wurde. Ein kleinerer Wert kann auf Aussparungen, nicht erfasste Sonderteile oder die Montagefolge hinweisen. Volle Auflage sagt allein wenig über die Biegesteifigkeit aus.
- `kandidaten` enthält auch konkurrierende und schrittübergreifende Varianten. `auswahl` enthält ihre ab null gezählten Indizes für eine konfliktfreie Auswahl im selben Schritt. Die Auswahl erfolgt nacheinander in Rangfolge. Sie garantiert kein globales Optimum. `--streng` liefert bei mindestens einem ausgewählten Vorschlag Code 1.
- In JSON beginnen x und y bei null. Für die Spalte und die Reihe der Juister Anleitung jeweils eins addieren. Die Reihen beginnen auf der Hafenseite. Die Höhe wird in Platten gemessen. Blatt und Position im Blatt beginnen bei eins.

### Beispiel für einen Probebau

In [Schritt 33](https://uwarring82.github.io/juist-skyline/anleitung.html#blatt-57) können zwei beige Platten 1 × 8 durch eine 2 × 8 ersetzt werden. Vier der acht entfallenden Noppenlängen liegen über oder unter einer weiteren Fuge. Für den Engpass bei den grünen Platten gibt es eine eigene Variante. In [Schritt 43](https://uwarring82.github.io/juist-skyline/anleitung.html#blatt-67) und [44](https://uwarring82.github.io/juist-skyline/anleitung.html#blatt-68) belegen zwei grüne 1 × 8 die Spalten 75–82 und Reihen 22–23. Eine **zusätzlich verfügbare** grüne 2 × 8 (303428) deckt diese Fläche ab. Die 16 Auflagepunkte sind ab Schritt 32 vorhanden. Diese Variante verändert die Schrittfolge.

Vor der Übernahme die Auflage, Montage, sichtbare Teilung und Verwindung des Probebaus kontrollieren. Die Fugenwerte sind geometrische Hinweise. Das Verfahren simuliert keine Kräfte, Klemmwirkung oder Durchbiegung. Nach einer Änderung müssen Modell, Plan und Bestellmenge gemeinsam angepasst und erneut geprüft werden.

## Neues Inselmodell entwerfen

```sh
python3 -m werkzeuge.skyline entwurf beispiele/ibiza.json --ziel ausgabe/ibiza
python3 -m werkzeuge.skyline verbund --plan ausgabe/ibiza/plan.json --katalog quelle/plan.json
python3 -m werkzeuge.skyline abgleich --plan ausgabe/ibiza/plan.json ausgabe/ibiza/pick-a-brick.csv
```

[Ibiza](../../beispiele/ibiza.json) ist eine synthetische Skizze mit Bucht, Pinien und weißen Häusern auf 10 × 6 Noppen. Sie demonstriert vier Lagen mit 16 Teilen. Für ein geografisches Modell müssen Küstenlinie, Höhenprofil, Maßstab und Landmarken eigens festgelegt werden.

Jedes Zeichen steht für die in `farben` angegebene Katalogfarbe, ein Punkt für freien Raum. Die gleich großen Raster unter `lagen` beginnen unten. Eine Lage enthält ausschließlich Platten (`Plate`) oder Steine (`Brick`). Jede Noppe über der ersten Lage braucht volle Auflage. Jeweils ab der ersten freien Zelle wählt der Entwurf das größte passende Rechteck. Bei gleicher Fläche bevorzugt er mehr überbrückte Fugen, dann die kompaktere Form. Ohne passende Restform bricht er mit einer Ortsangabe ab. Das kann auch bei grundsätzlich lösbaren Rastern ohne 1 × 1 vorkommen. Eine durchgehende Verbindung aller Baugruppen ist zusätzlich zu prüfen.

Der neue Zielordner enthält `plan.json`, `modell.ldr` und `pick-a-brick.csv` oder mehrere nummerierte Bestelldateien. Der Export verwendet den Juister Katalog oder die mit `--katalog` angegebene Tabelle. Er setzt für rechteckige Standardteile die lange Kante entlang der lokalen X-Achse voraus. Für weitere Farben die [Farbzuordnung](ldrawfarben.json) erweitern. Ein anderer Plan kann direkt mit `python3 -m werkzeuge.skyline export --plan PFAD` als Bestell-CSV auf der Standardausgabe ausgegeben werden.

## Automatische Abnahme

```sh
bash werkzeuge/ci.sh
```

Der Lauf prüft zuerst die eingecheckten Daten. Er zählt je Element und Bauabschnitt, vergleicht LDraw nach Schritt, Form, Farbcode und Lage, kontrolliert die HTML-Mengen sowie alle drei CSV-Dateien und prüft den Verbundbericht. Danach folgen Gegenbeispiele und der eigenständige Entwurf. Die Website wird in einem temporären Verzeichnis neu erzeugt und mit dem eingecheckten Stand verglichen. Die Browserprüfung mit Playwright ist zusätzlich lokal möglich.

Bei beabsichtigten Modelländerungen zuerst die Seite gemäß [Projektanleitung](../../README.md) erzeugen. Danach aktualisiert `python3 -m werkzeuge.skyline pruefen --aktualisieren` den Bericht. Geänderte Vorschläge und Mengen im Diff prüfen. Für ein neues Projekt sind nur der Juister Veröffentlichungsvergleich und dessen Referenzzahlen projektspezifisch. Der Katalog ordnet Formen und Farben den Elementnummern zu. Fehler, die bereits in allen Quellen identisch vorliegen, erfordern einen externen Katalogabgleich oder einen Probebau.
