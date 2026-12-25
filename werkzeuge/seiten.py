"""Setzt die HTML-Seiten in docs/ aus quelle/seiten/*.html und dem gemeinsamen Rahmen zusammen."""
import pathlib, re
W = pathlib.Path(__file__).resolve().parent.parent
MENUE = [('index.html', 'Start'), ('anleitung.html', 'Anleitung'), ('sortierliste.html', 'Sortierliste'), ('teileliste.html', 'Teileliste'),
         ('sehenswertes.html', 'Sehenswertes'), ('zeitreise.html', 'Zeitreise'), ('skyline.html', 'Skylines'), ('projekt.html', 'Projekt')]
quellen = {p.name: p.read_text() for p in (W / 'quelle/seiten').glob('*.html')}
for name, text in quellen.items():
    titel, beschreibung, koerper = re.match(r'<!-- (.*?) \| (.*?) -->\n(.*)', text, re.S).groups()
    nav = ''.join(f'<a href="{d}"{" aria-current=page" if d == name else ""}>{t}</a>' for d, t in MENUE if d in quellen)
    (W / 'docs' / name).write_text(f'''<!doctype html>
<html lang="de">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>{titel}</title>
<meta name="description" content="{beschreibung}">
<link rel="icon" href="bilder/zeichen.svg" type="image/svg+xml">
<link rel="stylesheet" href="stil.css">
</head>
<body>
<a class="sprung" href="#inhalt">Zum Inhalt springen</a>
<header class="kopf"><a class="marke" href="index.html">JUIST</a><nav aria-label="Seiten">{nav}</nav></header>
{koerper.strip()}
<footer class="fuss">
<p>LEGO® ist eine Marke der LEGO Gruppe, die dieses Projekt weder sponsert noch autorisiert oder unterstützt.</p>
<p>Küste © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap-Mitwirkende</a> (ODbL 1.0) · Höhen © LGLN (dl-de/by-2-0) · Teileformen: <a href="https://www.ldraw.org/">LDraw Parts Library</a> (CC BY 2.0 / CC BY 4.0) · <a href="projekt.html">Quellen und Lizenzen</a></p>
</footer>
<script src="js/offline.js"></script>
</body>
</html>
''')
print(len(quellen), 'Seiten')
