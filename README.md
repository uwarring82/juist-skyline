# Juist als Skyline-Modell

[Inselkarte 1× öffnen](https://uwarring82.github.io/juist-skyline/1x/) · [Bestandsmodell](https://uwarring82.github.io/juist-skyline/) · [Bestandsanleitung](https://uwarring82.github.io/juist-skyline/anleitung.html)

## Inselkarte

**1× bedeutet gleicher horizontaler und vertikaler Maßstab.** Juist behält die 98 Noppen Gesamtbreite des ersten Entwurfs. Die neue Inselkarte verwendet dafür auf allen Achsen 1 ∶ 22.500. Die Küstenform, die geografischen Höhen und die Plattenrundung sind separat dokumentiert. Die übergroßen Gebäude und die künstlerisch bearbeiteten Dünen des ersten Entwurfs bleiben im Bestandsmodell.

| Größe | Juist 1× | Bei 1 ∶ 50.000 zum Vergleich |
|---|---:|---:|
| 8 mm Noppenabstand | 180 m | 400 m |
| 3,2 mm Plattenhöhe | 72 m | 160 m |
| West-Ost-Ausdehnung der Landmaske, 17.010 m | 94,5 Noppen | 42,525 Noppen |
| [22 m hohe Düne am Wasserturm](https://www.juist.de/auf-der-insel/poi/detail/wasserturm) | 0,98 mm | 0,44 mm |
| Platten über Meer für diese Düne | 0 | 0 |

Die Vergleichsspalte mit 1 ∶ 50.000 dient dem Vergleich mit [Ibiza](https://open-brick-atlas.github.io/ibiza-skyline/) und [Vancouver](https://open-brick-atlas.github.io/vancouver-skyline/). Es gibt einen maßstäblichen Juist-Bauplan.

**314 Teile aus 49 Sorten, 65 Schritte, 78,4 × 19,2 cm.** Bei 1× bleibt Juist eine flache Karte. Die Oberseite der dritten Lage definiert den Meeresspiegel. Die ersten beiden Lagen bilden einen Sockel aus 94 Platten, in dem alle 604 unteren und alle 510 oberen Fugenabschnitte überbrückt sind. Im Gesamtmodell hängt an jedem der 38 kritischen Noppenkontakte eine einzelne Platte. Der Prüfbericht erfasst Verbindungen, keine realen Klemmkräfte oder Bruchlasten. Ein Probebau steht aus.

[Bestellliste](docs/1x/pick-a-brick.csv) · [LDraw](docs/1x/juist-1x.ldr) · [Bauplan](docs/1x/plan.json) · [Verbundprüfung](docs/1x/stabilitaet.json) · [Raster](docs/1x/karte.json)

### Datengrundlage

- Die [Rekonstruktion](werkzeuge/juist_geo.py) projiziert eine ESA-WorldCover-Kachel und zwei Copernicus-DEM-Kacheln auf ein gemeinsames 10-m-Raster in WGS 84 / UTM 32N (EPSG:32632). Nordwestecke 357.660 m Ost, 5.951.400 m Nord. Der Ausschnitt umfasst 17.640 × 4.320 m. Dateinamen, Quellen und SHA-256-Prüfsummen stehen in [karte.json](docs/1x/karte.json) unter `meta.quellen`.
- Die Insel ist die größte über gemeinsame Kanten verbundene Fläche außerhalb der dauerhaften Wasserklasse 80. Mindestens 162 Landpixel von 324 ergeben eine Landnoppe. Ihre häufigste Landklasse bestimmt die Farbe, bei Gleichstand die kleinere Klassenkennung. Die eingezeichnete Uferlinie enthält Ringe mit mindestens 100 m Umfang nach Vereinfachung mit 15 m Toleranz. Der Zeitpunkt der Gezeiten und die Wanderung der Sandbänke beeinflussen den tatsächlichen Uferverlauf.
- Die Landmaske von 15,5011 km² und die 482 Landnoppen mit zusammen 15,6168 km² überlappen sich auf 14,6762 km². Das entspricht 89,26 % ihrer Vereinigungsfläche. Die Quote beschreibt die Rasterung derselben Quelle. Sie ist kein Vergleich mit einer unabhängigen Küstenvermessung.
- Die Höhen stammen aus [Copernicus GLO-30](https://copernicus-dem-30m.s3.amazonaws.com/readme.html). Die bilineare Interpolation der Oberfläche auf das 10-m-Raster erhöht die Messauflösung der Quelldaten nicht. Das Oberflächenmodell umfasst auch Gebäude und Bäume. Der höchste interpolierte Wert auf Juist beträgt rund 22,7 m. Das höchste 180-m-Landzellenmittel beträgt 12,4 m. Die Rechnung verwendet das Mittel der Landpixel, gerundet auf Dezimeter und auf mindestens 0 m begrenzt. Der nächste Schritt rundet auf ganze Platten, bei halben Stufen aufwärts. Die erste zusätzliche Platte über Meer beginnt bei 36 m.

### Reproduzieren und prüfen

Die [CI](.github/workflows/inselkarte.yml) verwendet Python 3.12 und das [Skyline Toolset](https://github.com/open-brick-atlas/skyline-toolset) aus der angegebenen Revision. Die [Plattenbelegung](werkzeuge/belegung.py) stammt aus dem [Ibiza-Projekt](https://github.com/open-brick-atlas/ibiza-skyline/blob/2e28aeb967c5eed8ea95ee5ba8654bae76360a0b/insel/belegung.py), ebenfalls MIT, © 2026 uwarring82. Der Katalog stammt aus dem ursprünglichen Juister Plan. Die Prüfung umfasst LDraw, CSV, korrekte Höhenrundung, Fugen, vollständige Auflage und unveränderte Bestandsdateien.

```sh
python3 -m pip install "skyline-toolset @ git+https://github.com/open-brick-atlas/skyline-toolset.git@10bf923bfba0f1caafb5c3788b31eb5302546de5"
python3 werkzeuge/juist_test.py -v
python3 -m skyline massstab --plan docs/1x/plan.json
# Nur nach Entwurfsänderungen die vier Modelldateien neu schreiben
python3 werkzeuge/juist_plan.py
node werkzeuge/bauen.mjs
```

Der lokale Bauplan nutzt das gespeicherte Raster. Für die optionale Rekonstruktion aus den drei GeoTIFFs gilt folgender Aufruf.

```sh
python3 -m pip install numpy==2.3.5 rasterio==1.5.2 shapely==2.2.0
python3 werkzeuge/juist_geo.py --cache /tmp/juist-geotiffs --check
```

Der Browser-Test `python3 werkzeuge/juist_browser.py` prüft die Navigation, den Wechsel zwischen Draufsicht und 3D, die Bauschritte und alle vier Downloads. Er benötigt Playwright mit Chromium und unterstützt `--live` für GitHub Pages.

### Quellen der Inselkarte

[Zanaga et al. (2022), ESA WorldCover 2021 v200](https://doi.org/10.5281/zenodo.7254221), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Bearbeitet für Juist.

© ESA WorldCover project 2021 / Contains modified Copernicus Sentinel data (2021) processed by ESA WorldCover consortium

[WorldDEM-30-Lizenz](https://dataspace.copernicus.eu/sites/default/files/media/files/2025-06/copernicus_contributing_mission_data_access_v2_cop_dem_licenses.pdf#page=24)

produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved.

The organisations in charge of the Copernicus programme by law or by delegation do not incur any liability for any use of the Copernicus WorldDEM-30.

## Bestandsmodell

Bauanleitung für ein Modell der Insel Juist aus 1.803 Klemmbausteinen: 193 Schritte mit Teilelisten, Draufsicht und
drehbarer 3D-Ansicht des Modells nach jedem Schritt. Privates, nicht-kommerzielles Fanprojekt.

**Seite:** <https://uwarring82.github.io/juist-skyline/>

## [Virtueller Bauraum](https://uwarring82.github.io/juist-skyline/bauraum.html)

Baut das Modell im Browser in der Reihenfolge der Anleitung: Teil in der Ablage wählen, Platz antippen oder das Teil dorthin ziehen. „Zeig es mir“ setzt ein Teil von selbst. Der Stand bleibt im lokalen Speicher des Browsers. Ohne WebGL führt die Seite zur Anleitung.

## [Juist im Modell](https://uwarring82.github.io/juist-skyline/sehenswertes.html)

Das Modell lässt sich drehen und vergrößern. Ein Klick auf eine Sehenswürdigkeit oder ein Foto öffnet die Nahansicht mit Geschichte, Bildnachweis und Einstieg in die Anleitung. Die UTC-Uhr öffnet die Lichtvorschau. „Jetzt“ kehrt zum aktuellen Sonnenstand zurück.

Alle neun Seiten des Bestandsmodells folgen dem Sonnenstand. Die Lichtvorschau bleibt beim Seitenwechsel im gleichen Tab bis zum nächsten UTC-Tag erhalten. Der Bautisch und die Vorschaubilder der Steine sind für den Farbvergleich neutral beleuchtet. Ohne WebGL zeigen die Listen Farbfelder. In der Zeitreise öffnet ein Klick auf ein Bild die Großansicht. Die Pfeiltasten blättern im Album, Escape schließt es.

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
- Bestandsmodell · Küste © OpenStreetMap-Mitwirkende, ODbL 1.0. Höhen und Gebäude: © LGLN, dl-de/by-2-0, bearbeitet.
- `docs/daten/formen.bin`: aus der [LDraw Parts Library](https://www.ldraw.org/) (CC BY 2.0 / CC BY 4.0) umgerechnet.
- `docs/vendor/`: three.js, MIT ([Lizenztext](docs/vendor/LICENSE.three)).
- Fremde Bilder behalten ihre eigene Lizenz, die jeweils am Bild steht.

LEGO® ist eine Marke der LEGO Gruppe, die dieses Projekt weder sponsert noch autorisiert oder unterstützt.
