"""Planare Zusammenlegungen im Noppenraster. Die Vorschläge ändern den Plan nicht."""

from collections import defaultdict
import re
from typing import NamedTuple


class _Teil(NamedTuple):
    element: str
    schritt: int
    blatt: int
    position: int
    x: int
    y: int
    breite: int
    tiefe: int


_HOEHE = {"Plate": 1, "Brick": 3}


def _format(name):
    # Keine Fliesen, Jumper, Rundteile, Dachsteine oder Platten mit Sonderunterseite.
    m = re.fullmatch(r"(Plate|Brick) ([1-9][0-9]*) [×x] ([1-9][0-9]*)", name)
    if m:
        return m[1], int(m[2]), int(m[3])


def _angebote(stamm, katalog):
    angebote = defaultdict(list)
    for element, daten in {**stamm, **katalog}.items():
        if element in stamm and daten != stamm[element]:
            raise ValueError(f"Widersprüchliche Katalogdaten für Element {element}")
        name, farbe, _, _ = daten
        form = _format(name)
        if form:
            art, b, t = form
            angebote[art, farbe].append((b, t, element))
            if b != t:
                angebote[art, farbe].append((t, b, element))
    return angebote


def _zellen(x, y, b, t):
    for i in range(x, x + b):
        for j in range(y, y + t):
            yield i, j


def _raster(plan):
    # Pro Gruppe nur in sich austauschbare Teile. Der gemeinsame Rauminhalt
    # erlaubt dagegen den Blick auf Fugen in andersfarbigen Nachbarlagen.
    gruppen = defaultdict(dict)
    raum = {}
    anzahl = geprueft = 0
    for blatt, seite in enumerate(plan["pages"], 1):
        for pos, item in enumerate(seite["items"], 1):
            anzahl += 1
            element, x, y, b, t, oben, *details = item
            name, farbe, _, _ = plan["parts"][element]
            form = _format(name)
            if not form or seite.get("roof") or any(v != int(v) for v in (x, y, b, t, oben)):
                continue
            art, b0, t0 = form
            x, y, b, t, oben = map(int, (x, y, b, t, oben))
            if (b, t) not in ((b0, t0), (t0, b0)):
                raise ValueError(f"Falsches Maß für {element} auf Blatt {blatt}, Position {pos}")
            if details:
                noppen = {(i + .5, j + .5) for i, j in _zellen(0, 0, b, t)}
                if (any(details[1:]) or len(details[0]) != b * t
                        or set(map(tuple, details[0])) != noppen):
                    continue
            teil = _Teil(element, seite["s"], blatt, pos, x, y, b, t)
            feld = gruppen[seite["name"], art, farbe, oben]
            for i, j in _zellen(x, y, b, t):
                feld[i, j] = teil
                for z in range(oben - _HOEHE[art], oben):
                    if (i, j, z) in raum:
                        raise ValueError(f"Überlappende Standardteile bei ({i}, {j}, {z})")
                    raum[i, j, z] = teil
            geprueft += 1
    return gruppen, raum, geprueft, anzahl - geprueft


def _inhalt(feld, x, y, b, t):
    teile = set()
    for punkt in _zellen(x, y, b, t):
        if punkt not in feld:
            return
        teile.add(feld[punkt])
    # Die Fläche ist lückenlos und überschneidungsfrei. Gleiche Gesamtfläche
    # schließt auch aus, dass ein berührtes Teil über den Rand hinausragt.
    if len(teile) > 1 and sum(p.breite * p.tiefe for p in teile) == b * t:
        return sorted(teile, key=lambda p: (p.blatt, p.position))


def _fugen(feld, raum, rand, oben, hoehe):
    """Länge entfallender Innenfugen, davon direkt oben oder unten fortgesetzt."""
    x, y, b, t = rand
    fugen = durchgehend = 0
    for i, j in _zellen(*rand):
        for u, v in ((i + 1, j), (i, j + 1)):
            if u >= x + b or v >= y + t or feld[i, j] == feld[u, v]:
                continue
            fugen += 1
            for z in (oben - hoehe - 1, oben):
                a, c = raum.get((i, j, z)), raum.get((u, v, z))
                if a and c and a != c:
                    durchgehend += 1
                    break  # Auch bei zwei Nachbarfugen nur eine entfernte Kante.
    return fugen, durchgehend


def _kandidaten(gruppen, raum, angebote):
    for (abschnitt, art, farbe, oben), feld in gruppen.items():
        # Jede exakte Vereinigung hat ein Originalteil in der Startecke.
        for start in dict.fromkeys(feld.values()):
            x, y = start.x, start.y
            for b, t, ersatz in angebote[art, farbe]:
                if (b < start.breite or t < start.tiefe or b * t > len(feld)
                        or b * t == start.breite * start.tiefe):
                    continue
                rand = (x, y, b, t)
                teile = _inhalt(feld, *rand)
                if not teile:
                    continue
                fugen, durchgehend = _fugen(feld, raum, rand, oben, _HOEHE[art])
                schritte = sorted({p.schritt for p in teile})
                # Nur belegte Noppen auf bereits gesetzten Standardteilen zählen.
                # Die Reihenfolge innerhalb eines Schrittes ist nicht garantiert.
                schicht = oben - _HOEHE[art] - 1
                unten = (raum.get((i, j, schicht)) for i, j in _zellen(*rand))
                auflage = sum(1 for p in unten if p and p.schritt < schritte[0])
                yield {
                    "abschnitt": abschnitt, "schritte": schritte, "auflage": auflage,
                    "farbe": farbe, "art": art, "x": x, "y": y, "oben": oben,
                    "breite": b, "tiefe": t, "ersatz": ersatz,
                    "teile": [p._asdict() for p in teile],
                    "fugen": fugen, "durchgehend": durchgehend,
                }


def _rang(k):
    return (-k["durchgehend"], -len(k["teile"]), -k["fugen"], -k["breite"] * k["tiefe"],
            k["schritte"], k["oben"], k["x"], k["y"], k["ersatz"])


def analysiere(plan, katalog=None, *, ohne=()):
    """Liefert alle Treffer und eine gierige Auswahl ohne doppelt genutzte Teile.

    katalog ergänzt plan["parts"] um weitere zulässige Ersatzteile. Die Auswahl
    enthält nullbasierte Indizes in kandidaten. Schrittübergreifende Treffer
    müssen separat geplant werden. Die Fugen sind ein geometrisches Indiz,
    keine Festigkeitsmessung. Benachbarte Lagen beziehen sich auf das Original.
    """
    angebote = _angebote(plan["parts"], katalog or {})
    gesperrt = set(ohne)
    unbekannt = gesperrt.difference(plan["parts"], katalog or {})
    if unbekannt:
        raise ValueError(f"Unbekannte Ausschlüsse {sorted(unbekannt)}")
    for key in angebote:
        angebote[key] = [a for a in angebote[key] if a[2] not in gesperrt]
    gruppen, raum, geprueft, uebersprungen = _raster(plan)
    kandidaten = sorted(_kandidaten(gruppen, raum, angebote), key=_rang)
    belegt, auswahl = set(), []
    for index, k in enumerate(kandidaten):
        if len(k["schritte"]) != 1:
            continue
        quellen = {(p["blatt"], p["position"]) for p in k["teile"]}
        if belegt.isdisjoint(quellen):
            auswahl.append(index)
            belegt.update(quellen)
    return {
        "kandidaten": kandidaten, "auswahl": auswahl,
        "eingespart": len(belegt) - len(auswahl),
        "geprueft": geprueft, "uebersprungen": uebersprungen,
    }
