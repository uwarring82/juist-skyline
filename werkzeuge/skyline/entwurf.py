"""Farbraster lagenweise mit rechteckigen Katalogteilen auslegen."""

from .verbund import _HOEHE, _angebote, _format, _zellen


def _bruecken(unten, x, y, b, t):
    """Überdeckte Fugen in Noppenlängen, auch zwischen gleichen Elementnummern."""
    if not unten:
        return 0
    return sum((i > x and unten[i, j] != unten[i - 1, j])
               + (j > y and unten[i, j] != unten[i, j - 1])
               for i, j in _zellen(x, y, b, t))


def entwerfe(raster, katalog):
    """Ein Schritt je Lage von unten nach oben. Punkt bedeutet Freiraum.

    Zeilenweise ab der ersten freien Noppe. Bei gleicher Fläche gewinnt der
    bessere Fugenversatz, dann die kompaktere Form. Kein Zurücksetzen früherer
    Entscheidungen. Ohne 1×1 kann ein Rest trotz möglicher Lösung übrig bleiben.
    """
    if not isinstance(raster, dict) or not isinstance(katalog, dict) or not katalog:
        raise ValueError("Farbraster und Teilekatalog erforderlich")
    farben, lagen = raster.get("farben"), raster.get("lagen")
    if (not isinstance(farben, dict) or not farben or any(
            not isinstance(k, str) or len(k) != 1 or k == "." or k.isspace()
            or not isinstance(v, str) or not v for k, v in farben.items())):
        raise ValueError("Farben als einzelne Zeichen mit Katalogfarbnamen angeben")
    if not isinstance(lagen, list) or not lagen:
        raise ValueError("Mindestens eine Lage erforderlich")

    angebote = _angebote(katalog, {})
    teile, seiten, unten = {}, [], {}
    mass, oben = None, 0
    for s, lage in enumerate(lagen, 1):
        if not isinstance(lage, dict):
            raise ValueError(f"Lage {s} muss ein Objekt sein")
        name, art, zeilen = (lage.get(k) for k in ("name", "art", "zeilen"))
        if not isinstance(name, str) or not name.strip() or art not in ("Plate", "Brick"):
            raise ValueError(f"Lage {s} braucht einen Namen und die Art Plate oder Brick")
        if (not isinstance(zeilen, list) or not zeilen
                or not all(isinstance(z, str) and z and len(z) == len(zeilen[0]) for z in zeilen)):
            raise ValueError(f"Lage {s} braucht ein rechteckiges Raster")
        mass = mass or (len(zeilen[0]), len(zeilen))
        if mass != (len(zeilen[0]), len(zeilen)):
            raise ValueError(f"Lage {s} hat ein abweichendes Rastermaß")

        feld = {}
        for y, zeile in enumerate(zeilen):
            for x, zeichen in enumerate(zeile):
                if zeichen == ".":
                    continue
                if zeichen not in farben:
                    raise ValueError(f"Lage {s} bei ({x}, {y}) unbekanntes Zeichen {zeichen!r}")
                if s > 1 and (x, y) not in unten:
                    raise ValueError(f"Lage {s} bei ({x}, {y}) ohne Auflage")
                feld[x, y] = farben[zeichen]
        if not feld:
            raise ValueError(f"Lage {s} ist leer")

        oben += _HOEHE[art]
        belegt, items = {}, []
        for (x, y), farbe in feld.items():
            if (x, y) in belegt:
                continue
            passend = []
            for b, t, nr in angebote[art, farbe]:
                if all(feld.get(p) == farbe and p not in belegt for p in _zellen(x, y, b, t)):
                    passend.append((b * t, _bruecken(unten, x, y, b, t), min(b, t), b, t, nr))
            if not passend:
                raise ValueError(f"Lage {s} bei ({x}, {y}) kein passendes Teil für {art} in {farbe}")
            _, _, _, b, t, nr = max(passend)
            teile[nr] = katalog[nr]
            noppen = [[i + .5, j + .5] for i, j in _zellen(0, 0, b, t)]
            items.append([nr, x, y, b, t, oben, noppen, []])
            belegt.update(dict.fromkeys(_zellen(x, y, b, t), len(items)))
        seiten.append({"name": name, "s": s, "n": 0, "m": 1, "roof": False, "items": items})
        unten = belegt
    return {"pages": seiten, "parts": teile}


def ldraw(plan, farben) -> str:
    """Export für entwerfe(). Lange Kante der Standardteile lokal entlang X."""
    zeilen = ["0 Skyline - Rasterentwurf"]
    for s, seite in enumerate(plan["pages"], 1):
        if seite["s"] != s or seite.get("roof") or not seite["items"]:
            raise ValueError(f"Keine reguläre Rasterlage bei Schritt {s}")
        if s > 1:
            zeilen.append("0 STEP")
        for nr, x, y, b, t, oben, *_ in seite["items"]:
            name, farbe, _, teil = plan["parts"][nr]
            form = _format(name)
            if not form or sorted(form[1:]) != sorted((b, t)):
                raise ValueError(f"Kein passendes Standardteil für Element {nr}")
            if farbe not in farben:
                raise ValueError(f"Unbekannte LDraw-Farbe {farbe}")
            # Mittelpunkt der Oberseite in LDraw-Einheiten, Y zeigt abwärts.
            mx, mz = 20 * (x - 1) + 10 * b, 20 * (y - 3) + 10 * t
            matrix = "1 0 0 0 1 0 0 0 1" if b >= t else "0 0 -1 0 1 0 1 0 0"
            zeilen.append(f"1 {farben[farbe]} {mx} {-8 * oben} {mz} {matrix} {teil}.dat")
    return "\n".join(zeilen) + "\n"
