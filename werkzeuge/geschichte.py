"""Erzeugt quelle/seiten/sehenswertes.html und zeitreise.html. Bildangaben: quelle/bilder.json (von der Commons-API geprüft)."""
import html, json, pathlib
from inselwissen import WISSEN
W = pathlib.Path(__file__).resolve().parent.parent
e = html.escape
BILDER = json.loads((W / 'quelle/bilder.json').read_text())

Q = {  # Quellen, Zugriff 25.12.2026
 'wiki': ('„Juist“, Wikipedia', 'https://de.wikipedia.org/wiki/Juist'),
 'chronik': ('Die Chronik der Insel Juist, Inselmuseum Juist', 'https://inselmuseum-juist.de/chronik/'),
 'hafen': ('Hafen, Kurverwaltung Juist', 'https://www.juist.de/auf-der-insel/poi/detail/hafen'),
 'feuer': ('Leuchtturm Memmertfeuer, Kurverwaltung Juist', 'https://www.juist.de/auf-der-insel/poi/detail/leuchtturm-memmertfeuer'),
 'leucht': ('Memmertfeuer, Deutsche Leuchtfeuer', 'https://www.deutsche-leuchtfeuer.de/nordsee/memmertfeuer.html'),
 'hotel': ('Geschichte des Hauses, Strandhotel Kurhaus Juist', 'https://www.kurhaus-juist.de/hotel.html'),
 '125': ('125 Jahre Strandhotel Kurhaus Juist, hotelier.de', 'https://www.hotelier.de/hotellerie/hotelnews/125-jahre-strandhotel-kurhaus-juist'),
 'denkmal': ('Strandhotel Kurhaus soll Denkmalschutz-Status verlieren, Juist-News, 23.04.2023', 'https://www.juistnews.de/artikel/2023/4/23/strandhotel-kurhaus-soll-denkmalschutz-status-verlieren/'),
 'nwz': ('Gebäude steht nicht mehr unter Denkmalschutz, Nordwest-Zeitung', 'https://www.nwzonline.de/norden/strandhotel-kurhaus-juist-gebaeude-steht-nicht-mehr-unter-denkmalschutz_a_4,1,3852577535.html'),
 'turm': ('Wasserturm, Kurverwaltung Juist', 'https://www.juist.de/auf-der-insel/poi/detail/wasserturm'),
 'blog': ('Der Wasserturm von Juist, juist.de-Blog (Webarchiv)', 'https://web.archive.org/web/20220217173040/https://www.juist.de/blog/wasserturm-juist/'),
 'liste': ('Liste der Baudenkmale in Juist, Wikipedia', 'https://de.wikipedia.org/wiki/Liste_der_Baudenkmale_in_Juist'),
 'see': ('Seebrücke mit Seezeichen, Kurverwaltung Juist', 'https://www.juist.de/auf-der-insel/poi/detail/seebruecke-mit-seezeichen-juist'),
 'adac': ('Seezeichen Juist, ADAC Maps', 'https://maps.adac.de/poi/seezeichen-juist-juist'),
 'umbau': ('Domäne Bill wurde durch Umbau vergrößert, Juist-News, 20.07.2011', 'https://juistnews.de/artikel/2011/7/20/domane-bill-wurde-durch-umbau-vergrosert/'),
 'flieger': ('Flugplatz Juist – EDWJ, fliegermagazin', 'https://www.fliegermagazin.de/flugplaetze/flugplatz-juist-edwj/'),
 'insel': ('Die Insel Juist, Kurverwaltung Juist', 'https://www.juist.de/auf-der-insel/die-insel-juist'),
 'hammer': ('Hammersee, Kurverwaltung Juist', 'https://www.juist.de/auf-der-insel/poi/detail/hammersee'),
 'lokal': ('Domäne Bill, Kurverwaltung Juist', 'https://www.juist.de/auf-der-insel/gastronomie/detail/domaene-bill'),
 'atlas': ('Leuchtfeuer Memmert, Stand 1985, Leuchtturm-Atlas', 'https://www.leuchtturm-atlas.de/HTML/MemmerT.html'),
 'rundgang': ('Die größten Sehenswürdigkeiten auf Juist, Kurverwaltung Juist', 'https://www.juist.de/erleben/tour/detail/die-groessten-sehenswuerdigkeiten-auf-juist'),
 'bill': ('Ein Ausflugsziel seit Zeiten: die Domäne Bill, juist-meer-und-mehr', 'https://juist-meer-und-mehr.jimdoweb.com/ut-olle-un-niege-tieden/ein-ausflugsziel-seit-zeiten-die-dom%C3%A4ne-bill/'),
 'gleis': ('Geschichte der Juister Inselbahn, juist-meer-und-mehr', 'https://juist-meer-und-mehr.jimdoweb.com/geschichte-der-juister-inselbahn/'),
}
NR = {k: i for i, k in enumerate(Q, 1)}
def q(*ks): return '<sup>' + ', '.join(f'<a href="#q{NR[k]}" aria-label="Quelle {NR[k]}">{NR[k]}</a>' for k in ks) + '</sup>'

# id, Name, Bauschritt-Blatt, Einleitung, Daten, wo sich Quellen widersprechen
ORTE = [
 ('kurhaus', 'Strandhotel Kurhaus', 'Kurhaus', 'Das „Weiße Schloss am Meer“' + q('rundgang') + ' ist das größte Bauwerk im Modell. Seine Glaskuppel ist jünger, als man denkt: Sie kam erst beim Wiederaufbau in den 1990er-Jahren dazu.', [
  ('1898', 'Das Hotel eröffnet im Juli nach rund neun Monaten Bauzeit.' + q('hotel') + ' Architekt war Johann Hermann Schatteburg.' + q('125')),
  ('1976/77', 'Die alte Kurhalle wird abgerissen, das „Haus des Kurgastes“ entsteht. Das renovierte Kurhaus öffnet 1977 wieder.' + q('chronik')),
  ('1983', 'Der Hotelbetrieb endet. Der Weiße Saal und die Fassade kommen unter Denkmalschutz.' + q('hotel')),
  ('1998', 'Wiedereröffnung, 100 Jahre nach dem Bau. Bis auf die äußere Gestalt ist das Haus weitgehend neu errichtet und trägt jetzt eine Glaskuppel.' + q('hotel')),
  ('2023', 'Das Landesamt für Denkmalpflege kündigt an, das Haus aus der Denkmalliste zu streichen; die Gemeinde widerspricht.' + q('denkmal') + ' Inzwischen steht es nicht mehr unter Schutz.' + q('nwz')),
 ], 'Für den Beginn des Denkmalschutzes nennt das Hotel 1983' + q('hotel') + ', Wikipedia 1984' + q('wiki') + '. Der Wiederaufbau begann je nach Quelle 1994' + q('wiki') + ' oder 1995' + q('hotel') + '.'),
 ('wasserturm', 'Wasserturm', 'Wasserturm', 'Der Backsteinturm steht auf einer 22 Meter hohen Düne.' + q('turm') + ' Die Juister nennen ihn „Doornkaatbuddel“, weil er an eine damals bekannte Schnapsflasche erinnert.' + q('blog'), [
  ('1926', 'Eine Wand des alten Wasserspeichers stürzt ein. Gleichzeitig wollen immer mehr Pensionen fließendes Wasser.' + q('blog')),
  ('1927/28', 'Der Wasserturm wird gebaut.' + q('turm')),
 ], 'Als Baujahr nennen die Quellen 1927' + q('blog') + ', 1928' + q('chronik') + ' oder „um 1930“' + q('liste') + ', für den Behälter 200' + q('blog') + ' oder 250 Kubikmeter' + q('wiki') + '. Die Höhe wird mit 13 Metern angegeben' + q('turm') + '. Nach den Geodaten des LGLN, die wir für das Modell ausgewertet haben, sind es bis zur Spitze rund 17 Meter.'),
 ('memmertfeuer', 'Memmertfeuer', 'Memmertfeuer', 'Ein Leuchtturm mit Vorgeschichte: Die Laterne leuchtete fast fünf Jahrzehnte auf der Nachbarinsel Memmert, bevor sie nach Juist kam.', [
  ('1939', 'Auf Memmert wird der Leuchtturm gebaut.' + q('leucht')),
  ('1985', 'Auf Memmert wiederholt sich das Lichtsignal alle 14 Sekunden.' + q('atlas')),
  ('1986', 'Am 14. Juli geht das Feuer dort außer Betrieb.' + q('leucht')),
  ('1990', 'Im November kommt die Laterne nach Juist.' + q('leucht')),
  ('1992', 'Heimatverein, Segelklub und die Gesellschaft NO.PO.NI.RE.AG lassen am Hafen einen neuen Turm für sie errichten.' + q('chronik') + ' Am 29. Dezember um 21:40 Uhr wird er eingeweiht. Auf Juist beträgt der Takt 13 Sekunden.' + q('feuer')),
  ('2002', 'Im September wird der Turmrest auf Memmert gesprengt.' + q('leucht')),
  ('2014', 'Nach einer Sanierung leuchtet das Memmertfeuer seit Mai wieder.' + q('leucht')),
 ], ''),
 ('seezeichen', 'Seezeichen', 'Seezeichen', 'Der weiße Turm in Segelform steht am Ende der Seebrücke. Von seiner Plattform blickt man auf Watt, Ort und Hafen.' + q('see'), [
  ('2005', 'Die Wahl fällt auf den Entwurf des Büros Droste aus Oldenburg.' + q('chronik')),
  ('2007', 'Am 7. Mai beginnt der Bau der Seebrücke.' + q('see')),
  ('2008', 'Am 9. April wird das Seezeichen montiert, ab 1. Mai ist es zugänglich, am 31. Mai wird der Segelhafen eingeweiht.' + q('see')),
 ], 'Die Höhe wird mit 17' + q('see') + ' oder 16,5 Metern' + q('adac') + ' angegeben, die Länge der Seebrücke mit 335' + q('adac') + ' oder rund 350 Metern' + q('wiki') + '.'),
 ('bill', 'Domäne Bill', 'Domäne Bill', 'Am Westende der Insel liegt das Ausflugslokal Domäne Bill,' + q('lokal') + ' früher ein Bauernhof.' + q('wiki') + ' Der Name erinnert an ein verschwundenes Dorf.', [
  ('1715', 'Nach einer Sturmflut verteilen sich die Juister auf die neuen Dörfer Billdorf und Loogdorf.' + q('chronik')),
  ('1717', 'Die Weihnachtsflut beschädigt Billdorf schwer. 28 Menschen sterben, das Dorf wird nicht wieder aufgebaut.' + q('chronik')),
  ('1973', 'Ein gepflasterter Fußweg führt nun bis zur Bill.' + q('chronik')),
  ('2006', 'Nach dem Orkan „Britta“ werden die Dünen an der Bill mit rund 200.000 Kubikmetern Sand verstärkt.' + q('wiki')),
  ('2010/11', 'Im Winter wird das Lokal umgebaut und bekommt rund 50 zusätzliche Plätze.' + q('umbau')),
 ], 'Seit wann das Haus ein Gasthaus ist, haben wir nicht herausgefunden.'),
 ('flugplatz', 'Flugplatz', 'Flughafengebäude', 'Im Osten der Insel landen kleine Flugzeuge. Im Modell stehen dort Tower, Landebahn und ein Inselflieger.', [
  ('1928/29', 'Im Eiswinter wird Juist aus der Luft versorgt. Kleine Flugzeuge landen am Nordstrand.' + q('chronik')),
  ('1934', 'Der Flugplatz wird eingeweiht.' + q('chronik', 'flieger')),
  ('1952', 'Nach dem Krieg wird der Platz am 14. Juli wieder zugelassen.' + q('chronik')),
  ('1973–75', 'Der Platz bekommt eine befestigte Bahn und ein Betriebsgebäude mit Tower.' + q('chronik')),
  ('1991', 'Eine neue Bahn von 700 × 20 Metern wird eingeweiht.' + q('chronik')),
  ('2025', 'Zum 1. März stellt die FLN ihre Flüge zwischen Norddeich und Juist ein. Am 14. Juli nimmt Scandinavian Air Charter die Verbindung auf.' + q('chronik')),
 ], ''),
 ('hafen', 'Fähre und Hafen', 'Fähre', 'Wer nach Juist will, richtet sich nach der Flut. Der Weg vom Schiff ins Dorf hat sich mehrmals geändert: Pferdewagen im Watt, Steg, Inselbahn, Hafen.', [
  ('1888', 'Der Dampfer „Ostfriesland“ fährt nach Juist. Die Gäste steigen vor der Insel in kleinere Boote um.' + q('chronik')),
  ('1894', 'Die erste Landungsbrücke wird gebaut.' + q('chronik', 'hafen')),
  ('1898', 'Eine Pferdebahn verbindet Anleger und Dorf.' + q('chronik')),
  ('1899', 'Statt der Pferde zieht nun eine Lokomotive mit Benzolmotor die Wagen.' + q('chronik')),
  ('1947', 'Am 17. März zerstört ein Sturm Brücke und Gleise.' + q('chronik') + ' Im Mai 1949 steht eine neue Brücke.' + q('wiki', 'chronik')),
  ('1982', 'Am 10. März fährt die Inselbahn zum letzten Mal. Die Schiffe legen jetzt im neuen, ortsnahen Hafen an.' + q('chronik')),
  ('2008', 'Der Segelhafen wird eingeweiht.' + q('chronik')),
 ], 'Die erste Brücke war nach der Chronik 800 Meter lang' + q('chronik') + ', nach Wikipedia etwa 300 Meter' + q('wiki') + '. Der Bau des neuen Hafens begann 1979' + q('wiki') + ' oder 1980' + q('chronik', 'hafen') + '.'),
 ('name', 'Der Name „Juist“', 'Schriftzug JUIST', 'Woher der Name Juist kommt, ist ungewiss. Eine Erklärung führt ihn auf das friesische Wort „güst“ für karg oder unfruchtbar zurück.' + q('insel', 'wiki'), [
  ('1398', 'Juist wird zum ersten Mal in einer Urkunde erwähnt.' + q('insel', 'chronik')),
  ('1651', 'Die Petriflut teilt die Insel in zwei Teile.' + q('hammer', 'chronik')),
  ('1928–32', 'Ein Deich verbindet die Inselteile wieder. Während des Baus bricht eine Sturmflut durch, und der Hammersee entsteht.' + q('hammer', 'chronik')),
  ('1990er', 'Die Insel wirbt mit dem Beinamen „Töwerland“, plattdeutsch für Zauberland.' + q('wiki')),
 ], ''),
]
# Kurztexte in der Anleitung: Bauabschnitt -> (Ort, Überschrift, [(Satz, Quellen)]). Jeder Satz wurde am 25.12.2026 an den genannten Seiten geprüft.
KURZQ = {'chronik': 'Inselmuseum', 'hafen': 'Kurverwaltung', 'feuer': 'Kurverwaltung', 'see': 'Kurverwaltung', 'turm': 'Kurverwaltung', 'insel': 'Kurverwaltung', 'hammer': 'Kurverwaltung', 'lokal': 'Kurverwaltung',
         'leucht': 'Deutsche Leuchtfeuer', 'hotel': 'Strandhotel Kurhaus', 'blog': 'juist.de-Blog', 'umbau': 'Juist-News', 'flieger': 'fliegermagazin'}
KURZ = {
 'Landschaft': ('name', 'Eine Insel, einmal geteilt', [
  ('1651 riss die Petriflut Juist in zwei Teile.', ['hammer', 'chronik']),
  ('Von 1928 bis 1932 entstand dort ein Deich. Während des Baus brach eine Sturmflut durch, und zurück blieb der Hammersee.', ['chronik', 'hammer']),
  ('Er ist heute der größte Süßwassersee der Ostfriesischen Inseln.', ['hammer'])]),
 'Schriftzug JUIST': ('name', 'Der Name „Juist“', [
  ('1398 wurde die Insel zum ersten Mal in einer Urkunde erwähnt.', ['insel', 'chronik']),
  ('Der Name wird auf das ostfriesische Wort „güst“ zurückgeführt. Es bedeutet karg oder unfruchtbar.', ['insel'])]),
 'Domäne Bill': ('bill', 'Domäne Bill', [
  ('Das Ausflugslokal am Westende der Insel ist für seinen Rosinenstuten bekannt.', ['lokal']),
  ('Billdorf, eines der beiden früheren Inseldörfer, wurde 1717 von der Weihnachtsflut schwer beschädigt und nicht wieder aufgebaut.', ['chronik']),
  ('Im Winter 2010/11 wurde das Lokal umgebaut und bekam rund 50 Plätze mehr.', ['umbau'])]),
 'Flughafengebäude': ('flugplatz', 'Der Flugplatz', [
  ('1934 wurde der Flugplatz eingeweiht.', ['chronik', 'flieger']),
  ('Seit 1973 hat er eine befestigte Start- und Landebahn.', ['chronik', 'flieger']),
  ('Das Betriebsgebäude mit Tower wurde 1974 und 1975 in zwei Abschnitten gebaut.', ['chronik'])]),
 'Flugzeug': ('flugplatz', 'Fliegen nach Juist', [
  ('Im strengen Winter 1928/29 wurde die Insel aus der Luft versorgt. Kleine Flugzeuge landeten am Nordstrand.', ['chronik']),
  ('Ab 1970 flog die Frisia-Luftverkehr zwischen Norddeich und Juist. Zum 1. März 2025 stellte sie den Betrieb ein, seit dem 14. Juli 2025 fliegt eine andere Gesellschaft.', ['chronik'])]),
 'Fähre': ('hafen', 'Fähre und Hafen', [
  ('Schon seit 1888 fuhr der Dampfer „Ostfriesland“ nach Juist.', ['chronik']),
  ('Eine Landungsbrücke gab es erst 1894, ab 1898 fuhr eine Pferdebahn.', ['chronik', 'hafen']),
  ('Am 10. März 1982 fuhr die Inselbahn zum letzten Mal, und die Schiffe legten nun im neuen Hafen an.', ['chronik', 'hafen'])]),
 'Memmertfeuer': ('memmertfeuer', 'Das Memmertfeuer', [
  ('Die Laterne leuchtete bis 1986 auf der Nachbarinsel Memmert.', ['leucht', 'feuer']),
  ('Am 29. Dezember 1992 wurde der neue Turm am Juister Hafen eingeweiht.', ['leucht', 'feuer']),
  ('Der Schifffahrt darf das Feuer nicht dienen. Sein Licht ist deshalb nur in Längsrichtung der Insel zu sehen.', ['feuer', 'leucht'])]),
 'Seezeichen': ('seezeichen', 'Das Seezeichen', [
  ('Der rund 17 Meter hohe Turm steht am Ende der Seebrücke.', ['see']),
  ('2005 fiel die Wahl auf den Entwurf des Oldenburger Büros Droste.', ['chronik']),
  ('Im Mai 2007 begann der Bau der Seebrücke, seit Mai 2008 ist das Seezeichen zugänglich.', ['see'])]),
 'Wasserturm': ('wasserturm', 'Der Wasserturm', [
  ('1926 stürzte eine Mauer des alten Wasserspeichers ein. Danach musste schnell ein größerer her.', ['blog']),
  ('1927/28 wurde der Turm gebaut, und er versorgt die Insel bis heute mit.', ['turm', 'blog']),
  ('Die Juister nennen ihn „Doornkaatbuddel“, weil er einer Schnapsflasche ähnelt.', ['turm', 'blog'])]),
 'Kurhaus': ('kurhaus', 'Das Strandhotel Kurhaus', [
  ('Das Haus wurde 1898 nach nur neun Monaten Bauzeit eröffnet.', ['hotel']),
  ('1983 endete der Hotelbetrieb, und das Gebäude verfiel.', ['hotel']),
  ('1998 wurde es nach aufwendigem Umbau wiedereröffnet. Die Glaskuppel kam dabei neu dazu.', ['hotel', 'chronik'])]),
}
def kurz(k, titel, saetze):
    link = lambda x: f'<a href="{e(Q[x][1])}">{KURZQ[x]}</a>'
    t = ' '.join(f'{e(s)} <small>(' + ', '.join(map(link, qs)) + ')</small>' for s, qs in saetze)
    bilder = 'Bilder der Insel' if k == 'name' else 'Bilder von früher'
    return f'<h2>{e(titel)}</h2><p>{t}</p><p class="weiter"><a class="knopf" href="sehenswertes.html#{k}">Mehr dazu</a><a class="knopf" href="zeitreise.html#{k}">{bilder}</a></p>'
(W / 'docs/daten/kurz.json').write_text(json.dumps({a: kurz(*v) for a, v in KURZ.items()}, ensure_ascii=False))

plan = json.loads((W / 'quelle/plan.json').read_text())['pages']
EN = {'Kurhaus': 'Kurhaus', 'Wasserturm': 'Wasserturm', 'Memmertfeuer': 'Memmertfeuer', 'Seezeichen': 'Seezeichen', 'Domäne Bill': 'Domäne Bill', 'Flughafengebäude': 'Terminal', 'Fähre': 'Ferry', 'Schriftzug JUIST': 'JUIST'}
blatt = lambda a: next(i for i, g in enumerate(plan, 1) if g['name'] == EN[a])

# Nicht freie Bilder: nur Verweise. Jahrzehnt, Beschriftung, Quelle
LINKS = {
 'kurhaus': [(None, 'Historische Ansichten des Hauses (ohne Jahresangabe)', 'hotel')],
 'wasserturm': [(None, 'Fotos von innen und außen (ohne Jahresangabe)', 'blog')],
 'memmertfeuer': [],
 'bill': [(1900, 'Domäne Bill 1901', 'bill'), (1910, 'Meierei Bill 1911', 'bill'), (1950, 'Domäne Bill 1959', 'bill'), (1960, 'Domäne Bill 1967', 'bill'), (1970, 'Domäne Bill 1970', 'bill'), (1980, 'Stromversorgung zur Bill, um 1985', 'bill')],
 'hafen': [(1910, 'Inselbahn um 1913', 'gleis'), (1940, 'Inselbahn um 1948', 'gleis'), (1950, 'Arbeit bei der Inselbahn 1957', 'gleis'), (1960, 'Ankunft neuer Gäste am Bahnhof 1961', 'gleis')],
}
AB = {'kurhaus': 1890, 'wasserturm': 1920, 'memmertfeuer': 1990, 'seezeichen': 2000, 'bill': 1900, 'flugplatz': 1920, 'hafen': 1890, 'name': 1800}

quellen = ''.join(f'<li id="q{NR[k]}"><a href="{e(u)}">{e(t)}</a></li>' for k, (t, u) in Q.items())
FL = {  # Klickflächen auf bilder/modell.png (2100 × 840)
 'bill': ('315,250 360,165 460,162 508,225 500,280 330,262', 405, 215), 'name': ('545,425 580,362 945,430 905,508 545,425', 735, 440),
 'kurhaus': ('775,290 805,225 850,190 862,135 1010,160 1070,140 1145,165 1362,240 1350,390 1100,335 1000,330', 930, 235),
 'hafen': ('932,495 955,428 1002,432 985,505', 966, 468), 'memmertfeuer': ('1070,445 1085,345 1125,345 1130,445', 1102, 385),
 'seezeichen': ('1160,560 1205,500 1245,455 1285,465 1320,560 1270,610 1165,585', 1250, 545),
 'wasserturm': ('1375,365 1395,225 1430,212 1470,230 1485,350 1440,375', 1430, 290), 'flugplatz': ('1530,480 1585,400 1650,375 1765,440 1835,515 1800,570 1530,505', 1660, 470)}
NAMEN = {o[0]: o[1] for o in ORTE}; nummer = {o[0]: i for i, o in enumerate(ORTE, 1)}
def karte(ort='Der Name „Juist“', nur_bild=False, ziel=''):
    name = {**NAMEN, 'name': ort}
    fl = ''.join(f'<a href="{ziel}#{k}" aria-label="{e(name[k])}"><title>{e(name[k])}</title><polygon points="{p}"/><circle cx="{x}" cy="{y}" r="25"/><text x="{x}" y="{y}">{nummer[k]}</text></a>' for k, (p, x, y) in FL.items())
    li = ''.join(f'<li><a href="{ziel}#{o[0]}"><b>{i}</b>{e(name[o[0]])}</a></li>' for i, o in enumerate(ORTE, 1))
    liste = '' if nur_bild else f'<ol>{li}</ol>'
    return f'<div class="modellkarte"><svg viewBox="130 100 1840 590" role="group" aria-label="Modell mit anklickbaren Bauwerken"><image href="bilder/modell.png" width="2100" height="840"/>{fl}</svg>{liste}</div>'

def bild(b, nur_text=False):
    u = 'Urheber unbekannt' if b['urheber'] is None else e(b['urheber'])
    lz = f'<a href="{e(b["lizenz_url"])}">{e(b["lizenz"])}</a>' if b['lizenz_url'] else e(b['lizenz'])
    if nur_text:
        return (f'<li><a href="{e(b["seite"])}">„{e(b["titel"])}“</a> · {u} · {lz} · Wikimedia Commons, '
                'verkleinert, Vorschau als Ausschnitt</li>')
    return (f'<figure class="foto"><a href="{e(b["seite"])}"><img loading="lazy" src="bilder/historisch/{b["datei"]}" width="{b["b"]}" height="{b["h"]}" alt="{e(b["alt"])}"></a>'
            f'<figcaption><strong>{e(b["jahr"])}</strong> {e(b["text"])}<small>„{e(b["titel"])}“, {u}, {lz}, <a href="{e(b["seite"])}">Wikimedia Commons</a>, verkleinert</small></figcaption></figure>')

# Bildnummern in quelle/bilder.json. Eine Aufnahme je Ort, mit vollständigem Nachweis.
FOTOS = {'kurhaus':'15', 'wasserturm':'28', 'memmertfeuer':'40', 'seezeichen':'45',
         'bill':'52', 'flugplatz':'60', 'hafen':'80', 'name':'00'}
assert list(FOTOS) == list(NAMEN) and set(WISSEN) == set(NAMEN)
motive = {k: next(b for b in BILDER if b['ort'] == k and b['datei'].endswith('-' + nr + '.jpg'))
          for k, nr in FOTOS.items()}
def kachel(k, b):
    return (f'<li><a href="#{k}" data-ort="{k}"><img width="{b["b"]}" height="{b["h"]}" '
            f'src="bilder/historisch/{b["datei"]}" alt="" loading="lazy">'
            f'<span><small>{nummer[k]:02}</small>{e(NAMEN[k])}</span></a></li>')

def abschnitt(o):
    k, n, bau, intro, daten, streit = o
    dl = ''.join(f'<dt>{e(j)}</dt><dd>{t}</dd>' for j, t in daten)
    wissen, url, quelle = WISSEN[k]
    gruppe = [g for g in plan if g['name'] in ([EN[bau], 'Plane'] if k == 'flugplatz' else [EN[bau]])]
    anzahl = sum(len(g['items']) for g in gruppe)
    schritte = f"{gruppe[0]['s']}–{gruppe[-1]['s']}"
    return (f'<section id="{k}" class="ort"><div><p class="nummer">Ort {nummer[k]:02} / 08</p><h2>{e(n)}</h2>'
            f'<p class="vorspann">{intro}</p><p class="wissen">{e(wissen)} <a href="{e(url)}">{e(quelle)}</a></p>'
            f'<div class="wege"><a href="zeitreise.html#{k}">Bilder aus den Jahrzehnten</a>'
            f'<a href="anleitung.html#blatt-{blatt(bau)}">{anzahl} Teile bauen · Schritte {schritte}</a></div>'
            f'</div>{bild(motive[k])}<div class="chronik"><h3>Aus der Geschichte</h3><dl class="daten">{dl}</dl>'
            + (f'<p class="klein"><strong>Quellenvergleich</strong> {streit}</p>' if streit else '') +
            '<a class="zurueck" href="#inhalt">Zur ganzen Insel ↑</a></div></section>')

def zeitleiste(o):
    k, n = o[:2]
    zeilen, leer = '', []
    def spuele():
        nonlocal leer
        r = ''
        if leer: r = f'<div class="jahrzehnt leer"><h3>{leer[0]}er' + (f' bis {leer[-1]}er' if len(leer) > 1 else '') + '</h3><p>Für diesen Zeitraum fehlt noch ein Bild.</p></div>'
        leer = []
        return r
    for d in range(AB[k], 2030, 10):
        bs = [b for b in BILDER if b['ort'] == k and b['jahrzehnt'] == d]; ls = [l for l in LINKS.get(k, []) if l[0] == d]
        if not bs and not ls: leer.append(d); continue
        zeilen += spuele() + f'<div class="jahrzehnt"><h3>{d}er</h3><div class="fotos">' + ''.join(map(bild, bs)) + ''.join(f'<p class="verweis"><a href="{e(Q[s][1])}">{e(t)}</a><small>Nicht frei lizenziert, daher nur als Link: {e(Q[s][0])}</small></p>' for _, t, s in ls) + '</div></div>'
    zeilen += spuele()
    rest = [l for l in LINKS.get(k, []) if l[0] is None]
    if rest: zeilen += '<p class="klein">Außerdem: ' + ', '.join(f'<a href="{e(Q[s][1])}">{e(t)}</a>' for _, t, s in rest) + '.</p>'
    titel = 'Insel und Ort' if k == 'name' else n
    return f'<section id="{k}" class="ort"><div class="archivtitel"><h2 tabindex="-1">{e(titel)}</h2><a href="sehenswertes.html#{k}">Zum Ort im Modell →</a></div>{zeilen}</section>'

buehne = (W / 'werkzeuge/buehne.html').read_text()
start = (W / 'werkzeuge/start.html').read_text()
startlinks = ('<div class="startlinks"><a href="anleitung.html">Zur Bauanleitung <span aria-hidden="true">→</span></a>'
              '<a href="sehenswertes.html">Insel erkunden</a></div>')
(W / 'quelle/seiten/index.html').write_text(start.format(anzahl=len(BILDER), buehne=buehne.format(
    titel="Juist als Skyline", untertitel="1.803 Steine · 193 Schritte", startlinks=startlinks,
    karte=karte(nur_bild=True, ziel="sehenswertes.html"))))
vorlage = (W / 'werkzeuge/rundgang.html').read_text()
(W / 'quelle/seiten/sehenswertes.html').write_text(vorlage.format(
    buehne=buehne.format(titel="Juist im Modell", untertitel="Acht Orte aus 1.803 Steinen",
                         karte=karte(nur_bild=True), startlinks=""), orte='\n'.join(map(abschnitt, ORTE)),
    motive='\n'.join(kachel(k, b) for k, b in motive.items()), quellen=quellen,
    nachweise="".join(bild(b, nur_text=True) for b in motive.values())))
register = ''.join(f'<a href="#{k}"><span>{nummer[k]:02}</span>{"Insel und Ort" if k == "name" else e(n)}</a>' for k, n in NAMEN.items())
(W / 'quelle/seiten/zeitreise.html').write_text(f'''<!-- Zeitreise: Juist durch die Jahrzehnte | Entdecke die Insel in historischen Karten, Gemälden und Fotografien. Acht Orte im Wandel der Zeit. -->
<main id="inhalt" class="text">
<header class="auftakt">
<h1>Juist im Wandel</h1>
<p>Wie sah das Kurhaus ohne Kuppel aus? Wie kamen die ersten Gäste an Land? Eine Zeitreise durch {len(BILDER)} Bilder, von der Karte um 1805 bis heute.</p>
</header>
<div class="leseraum">
  <nav class="register" aria-label="Ort für die Zeitreise">
    <strong>Orte im Modell</strong>
    {register}
  </nav>
  <div class="alben">
    {''.join(map(zeitleiste, ORTE))}
    <details id="lage"><summary>Orte auf dem Modell finden</summary>{karte('Insel und Ort', nur_bild=True)}</details>
    <p class="klein">Die Bilder stammen aus Wikimedia Commons und sind frei lizenziert oder gemeinfrei. Weitere Aufnahmen sind als externe Links aufgeführt.</p>
  </div>
</div>
<dialog id="fotofenster" aria-label="Bildansicht">
  <div class="bildleiste">
    <button id="voriges" aria-label="Vorheriges Bild">←</button>
    <span id="bildstand" aria-live="polite"></span>
    <button id="naechstes" aria-label="Nächstes Bild">→</button>
    <button id="zu" aria-label="Bildansicht schließen" autofocus>×</button>
  </div>
  <figure></figure>
</dialog>
</main>
<script type="module" src="js/archiv.js"></script>
''')
print(len(BILDER), 'Bilder,', len(Q), 'Quellen')
