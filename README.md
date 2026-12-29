# Juist als Skyline-Modell

Bauanleitung für ein Modell der Insel Juist aus 1.803 Klemmbausteinen: 193 Schritte mit Teilelisten, Draufsicht und
drehbarer 3D-Ansicht des Modells nach jedem Schritt. Privates, nicht-kommerzielles Fanprojekt.

**Seite:** <https://uwarring82.github.io/juist-skyline/>

## Bestellen und prüfen

Die [Bestell-CSV für Pick a Brick](docs/daten/pick-a-brick.csv) enthält den Gesamtbedarf. Auf der Teileliste lässt sich eine bestätigte Bestellung oder der tatsächlich gezählte Bestand lokal abgleichen. Für Juist werden 24 grüne Platten 1 × 8 benötigt (Element 346028).

Der [Prüfbericht](berichte/juist.md) verlinkt die betroffenen Bauschritte und gibt Vorschläge für größere Platten und Steine. Die [Werkzeuganleitung](werkzeuge/skyline/README.md) zeigt den Abgleich mehrerer Lieferungen und erklärt die Auswahl der Varianten. [Ibiza](https://github.com/open-brick-atlas/ibiza-skyline) verwendet dieselben Modellwerkzeuge in einem eigenen Repository.

Für den lokalen Prüflauf mit Python 3.12 und Node.js 24 das [Skyline-Toolset](https://github.com/open-brick-atlas/skyline-toolset) neben diesem Projekt auschecken. Die folgenden Befehle im Juist-Projekt verwenden dieselbe Version wie die [CI](.github/workflows/skyline.yml).

```sh
git clone https://github.com/open-brick-atlas/skyline-toolset.git ../skyline-toolset
git -C ../skyline-toolset checkout --detach "$(awk '/^ +ref:/ {print $2; exit}' .github/workflows/skyline.yml)"
bash werkzeuge/ci.sh
```

Ist das Toolset bereits vorhanden, genügt der letzte Befehl. Über `SKYLINE_TOOLSET` lässt sich ein anderer Pfad angeben. Die veröffentlichte Website funktioniert eigenständig und behält den lokalen Bestellabgleich auch offline.

## [Virtueller Bauraum](https://uwarring82.github.io/juist-skyline/bauraum.html)

Baut das Modell im Browser in der Reihenfolge der Anleitung: Teil in der Ablage wählen, Platz antippen oder das Teil dorthin ziehen. „Zeig es mir“ setzt ein Teil von selbst. Der Stand bleibt im lokalen Speicher des Browsers. Ohne WebGL führt die Seite zur Anleitung.

## [Juist im Modell](https://uwarring82.github.io/juist-skyline/sehenswertes.html)

Das Modell lässt sich drehen und vergrößern. Ein Klick auf eine Sehenswürdigkeit oder ein Foto öffnet die Nahansicht mit Geschichte, Bildnachweis und Einstieg in die Anleitung. Die UTC-Uhr öffnet die Lichtvorschau. „Jetzt“ kehrt zum aktuellen Sonnenstand zurück.

Alle neun Seiten folgen dem Sonnenstand. Die Lichtvorschau bleibt beim Seitenwechsel im gleichen Tab bis zum nächsten UTC-Tag erhalten. Der Bautisch und die Vorschaubilder der Steine sind für den Farbvergleich neutral beleuchtet. Ohne WebGL zeigen die Listen Farbfelder. In der Zeitreise öffnet ein Klick auf ein Bild die Großansicht. Die Pfeiltasten blättern im Album, Escape schließt es.

Die Sonnenrichtung bezieht sich auf Juist. Das Modell ist quer gedehnt, die Fassaden stehen in Schauansicht. Die Schattensimulation gilt für dieses Modell. Die Nordsee, das Himmelsbild und die Beleuchtung bei Nacht sind illustrativ. Alle Berechnungen laufen lokal. Bei fehlendem WebGL bleibt die Bildkarte verfügbar.

## Aufbau

| Ordner | Inhalt |
|---|---|
| `docs/` | die veröffentlichte Seite (GitHub Pages) |
| `quelle/` | Bauplan, LDraw-Modell und Seitentexte |
| `werkzeuge/` | Skripte zum Erzeugen und Prüfen |

```sh
python3 werkzeuge/geschichte.py  # Start, Sehenswertes und Zeitreise aus Vorlagen und Bilddaten
python3 werkzeuge/seiten.py      # HTML-Seiten
node werkzeuge/bauen.mjs         # Plan, 3D-Lagen, Listen, Service Worker (immer zuletzt)
node werkzeuge/pruefen.mjs       # jedes Teil genau einmal, 193 Schritte, Verweise, Markenhinweis
node werkzeuge/sonnentest.mjs   # Sonnenstand gegen NREL SPA und Tageszeiten prüfen
python3 werkzeuge/rundgang_test.py  # optional, mit Python Playwright und Chromium, --live für Pages
python3 werkzeuge/seiten_test.py    # alle neun Seiten bei 390 und 1280 px, auch mit --live
python3 -m http.server -d docs   # Vorschau
```

## Lizenzen

- Programmcode: MIT ([LICENSE](LICENSE)). Eigene Texte und Computerbilder: [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.de).
- Küste: © OpenStreetMap-Mitwirkende, ODbL 1.0. Höhen und Gebäude: © LGLN, dl-de/by-2-0, bearbeitet.
- `docs/daten/formen.bin`: aus der [LDraw Parts Library](https://www.ldraw.org/) (CC BY 2.0 / CC BY 4.0) umgerechnet.
- `docs/vendor/`: three.js, MIT ([Lizenztext](docs/vendor/LICENSE.three)).
- Fremde Bilder behalten ihre eigene Lizenz, die jeweils am Bild steht.

LEGO® ist eine Marke der LEGO Gruppe, die dieses Projekt weder sponsert noch autorisiert oder unterstützt.
