"""Setzt die HTML-Seiten in docs/ aus quelle/seiten/*.html und dem gemeinsamen Rahmen zusammen."""
import pathlib, re
W = pathlib.Path(__file__).resolve().parent.parent
MENUE = [('index.html', 'Start'), ('anleitung.html', 'Anleitung'), ('bauraum.html', 'Bauraum'), ('sortierliste.html', 'Sortierliste'), ('teileliste.html', 'Teileliste'),
         ('sehenswertes.html', 'Sehenswertes'), ('zeitreise.html', 'Zeitreise'), ('skyline.html', 'Skylines'), ('projekt.html', 'Projekt')]
quellen = {p.name: p.read_text() for p in (W / 'quelle/seiten').glob('*.html')}
licht = (W / 'werkzeuge/licht.html').read_text().strip()
horizont = (W / 'werkzeuge/horizont.html').read_text().strip()
stile = {'anleitung': 'anleitung', 'bauraum': 'bauraum', 'teileliste': 'listen', 'sortierliste': 'listen',
         'index': 'rundgang', 'sehenswertes': 'rundgang', 'zeitreise': 'leseseite',
         'skyline': 'leseseite', 'projekt': 'leseseite'}

for name, text in quellen.items():
    titel, beschreibung, koerper = re.match(r'<!-- (.*?) \| (.*?) -->\n(.*)', text, re.S).groups()
    nav = ''.join(f'<a href="{d}"{" aria-current=page" if d == name else ""}>{t}</a>' for d, t in MENUE if d in quellen)
    seite = pathlib.Path(name).stem
    stil = stile[seite]
    koerper = koerper.replace('<main id="inhalt"', '<main id="inhalt" tabindex="-1"')
    klassen = f'seite {seite}' + (' tour' if stil == 'rundgang' else '')
    if '<header class="auftakt">' in koerper:
        koerper = koerper.replace('<header class="auftakt">', '<header class="auftakt">' + horizont)
    kopf = f'''<a class="marke" href="index.html"><svg viewBox="0 0 42 46" aria-hidden="true"><path d="M13 34l3-17h10l3 17M13 17h16m-13-1V9h10v7m-12-7 7-5 7 5M21 1v3M5 8l6 3M3 16l8-2M37 8l-6 3m8 5-8-2M2 36q5-4 10 0t10 0 10 0 8 0M5 42q4-3 8 0t9 0 9 0 6 0M20 22v3"/></svg>JUIST</a>
<nav id="seiten" aria-label="Seiten">{nav}</nav>
<div class="kopfrechts"><button id="zeit" hidden aria-controls="licht" aria-expanded="false"><svg viewBox="0 0 24 24" aria-hidden="true"><path id="phase"/></svg><span><time></time><small></small></span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></button>
<button hidden id="menue" aria-label="Menü" aria-expanded="false" aria-controls="seiten"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 5h18M3 12h18M3 19h18"/></svg></button></div>'''
    (W / 'docs' / name).write_text(f'''<!doctype html>
<html lang="de">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>{titel}</title>
<meta name="description" content="{beschreibung}">
<link rel="icon" href="bilder/zeichen.svg" type="image/svg+xml">
<link rel="stylesheet" href="stil.css">
<link rel="stylesheet" href="kueste.css">
<link rel="stylesheet" href="{stil}.css">
<script type="module" src="js/kueste.js"></script>
</head>
<body class="{klassen}" id="oben">
<a class="sprung" href="#inhalt">Zum Inhalt springen</a>
<header class="kopf">{kopf}</header>
{licht}
{koerper.strip()}
<footer class="fuss">
<div class="fussweg"><a href="index.html">Juist im Modell</a><a href="projekt.html#dateien">Dateien</a><a href="sehenswertes.html#methode">Modell und Licht</a><a href="#oben">Nach oben ↑</a></div>
<p>LEGO® ist eine Marke der LEGO Gruppe, die dieses Projekt weder sponsert noch autorisiert oder unterstützt.</p>
<p>Küste © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap-Mitwirkende</a> (ODbL 1.0) · Höhen © LGLN (dl-de/by-2-0) · Teileformen: <a href="https://www.ldraw.org/">LDraw Parts Library</a> (CC BY 2.0 / CC BY 4.0) · <a href="projekt.html">Quellen und Lizenzen</a></p>
</footer>
<script src="js/offline.js"></script>
</body>
</html>
''')
print(len(quellen), 'Seiten')
