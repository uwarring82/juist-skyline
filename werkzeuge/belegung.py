"""Rechteckige Katalogteile auf eine einzelne, beliebig ausgesparte Lage verteilen.

Die Suche vergleicht acht Laufrichtungen. Fugen der unteren Lage beeinflussen
auch die Wahl zwischen verschiedenen Flächen. Bei fehlenden Restformen kann die
Suche zurückgehen und bis zu 20 000 unlösbare Restflächen speichern.
"""

from functools import cache
from math import gcd


def _unterlage(breite, tiefe, darunter):
    # Ein freier Rand hält die Abfrage benachbarter Felder an den Kanten einfach.
    feld = [[0] * (breite + 2) for _ in range(tiefe + 2)]
    for nr, (_, x, y, b, t) in enumerate(darunter, 1):
        if min(x, y) < 0 or min(b, t) < 1 or x + b > breite or y + t > tiefe:
            raise ValueError(f"Teil {nr} der Unterlage außerhalb des Rasters")
        for j in range(y, y + t):
            for i in range(x, x + b):
                if feld[j][i]:
                    raise ValueError(f"Überlappende Unterlage bei ({i}, {j})")
                feld[j][i] = nr

    def fuge(a, b):
        return bool(a and b and a != b)

    @cache
    def werte(x, y, b, t):
        """Überbrückte Fugenlänge, zusätzlich verbundene Teile, Fugen am Rand."""
        beruehrt = set()
        innen = rand = 0
        for j in range(y, y + t):
            zeile = feld[j]
            rand += fuge(zeile[x - 1], zeile[x]) + fuge(zeile[x + b - 1], zeile[x + b])
            for i in range(x, x + b):
                nr = zeile[i]
                if nr:
                    beruehrt.add(nr)
                    innen += (i > x and fuge(zeile[i - 1], nr)) + (
                        j > y and fuge(feld[j - 1][i], nr)
                    )
        for i in range(x, x + b):
            rand += fuge(feld[y - 1][i], feld[y][i]) + fuge(feld[y + t - 1][i], feld[y + t][i])
        return innen, max(0, len(beruehrt) - 1), rand, tuple(sorted(beruehrt))

    return werte


def _formen(angebote, breite, tiefe):
    formen = set()
    for eid, b, t in angebote:
        if (
            not isinstance(eid, str)
            or not eid
            or type(b) is not int
            or type(t) is not int
            or min(b, t) < 1
        ):
            raise ValueError(f"Ungültiges Katalogteil {(eid, b, t)}")
        for w, h in ((b, t), (t, b)):
            if w <= breite and h <= tiefe:
                # Ein Bit pro Noppe. Jedes Rechteck hat seine erste Noppe bei Bit 0.
                maske = sum(((1 << w) - 1) << (j * breite) for j in range(h))
                formen.add((w * h, w, h, eid, maske))
    return sorted(formen, reverse=True)


def _gruppen(teile, werte):
    """Wie viele Gruppen bleiben unter der belegten Fläche voneinander getrennt?"""
    eltern = {}

    def wurzel(i):
        eltern.setdefault(i, i)
        while eltern[i] != i:
            eltern[i] = eltern[eltern[i]]
            i = eltern[i]
        return i

    for _, x, y, b, t in teile:
        beruehrt = werte(x, y, b, t)[3]
        if beruehrt:
            anker = wurzel(beruehrt[0])
            for nr in beruehrt[1:]:
                eltern[wurzel(nr)] = anker
    return sum(k == v for k, v in eltern.items())


def _suche(frei, breite, formen, lage, werte, versatz, budget):
    """Erste freie Noppe als Ecke wählen. Falls nötig iterativ zurückgehen."""

    def varianten(rest):
        start = (rest & -rest).bit_length() - 1
        y, x = divmod(start, breite)
        lokal = rest >> start
        moeglich = []
        bestwert = 0
        for flaeche, b, t, eid, maske in formen:
            if flaeche < bestwert:
                break
            if x + b > breite or lokal & maske != maske:
                continue
            ort = lage(x, y, b, t)
            innen, verbindet, rand, _ = werte(*ort)
            wert = flaeche - versatz * rand
            rang = (wert, innen, verbindet, flaeche, min(b, t), b, eid)
            moeglich.append((rang, maske << start, (eid, *ort), innen, verbindet))
            if not budget:
                # Ohne Rückwärtssuche ist nur die bestplatzierte Variante relevant.
                bestwert = max(bestwert, wert)
        return iter(sorted(moeglich, reverse=True))

    teile, pfad, unloesbar = [], [], set()
    bruecken = verbindungen = 0
    wahl = varianten(frei)
    while frei:
        for _, maske, teil, innen, verbindet in wahl:
            if (frei ^ maske) in unloesbar:
                continue
            if budget:
                pfad.append((frei, wahl, bruecken, verbindungen))
            frei ^= maske
            teile.append(teil)
            bruecken += innen
            verbindungen += verbindet
            if frei:
                wahl = varianten(frei)
            break
        else:
            if not pfad:
                return None
            if len(unloesbar) >= budget:
                raise ValueError(
                    f"Suchgrenze von {budget} Restflächen erreicht. Kleinere Form ergänzen."
                )
            unloesbar.add(frei)
            frei, wahl, bruecken, verbindungen = pfad.pop()
            teile.pop()
    # Eine überbrückte Kante wiegt zwei Punkte, eine zusätzliche Verbindung
    # einen Punkt. Ein zusätzliches Teil kostet sechs Punkte.
    kosten = 6 * len(teile) - 2 * bruecken - verbindungen
    n = _gruppen(teile, werte)
    return (n > 1, kosten + 4 * n, len(teile), -bruecken), teile


def _richtung(punkte, breite, tiefe, drehen, sx, sy):
    """Koordinaten spiegeln und ggf. transponieren, Teile zurücktransformieren."""

    def lage(x, y, b, t):
        if drehen:
            x, y, b, t = y, x, t, b
        return (x if sx == 1 else breite - x - b, y if sy == 1 else tiefe - y - t, b, t)

    frei = 0
    for x, y in punkte:
        i = x if sx == 1 else breite - x - 1
        j = y if sy == 1 else tiefe - y - 1
        frei |= 1 << (i * tiefe + j if drehen else j * breite + i)
    return frei, lage


def belegen(raster, legende, darunter=()):
    """Belegt jedes Zeichen außer '.' genau einmal, ohne die Eingaben zu ändern.

    legende ordnet den Zeichen Listen aus (Elementnummer, Breite, Tiefe) zu.
    darunter und Ausgabe sind Folgen von (Elementnummer, x, y, Breite, Tiefe).
    Koordinaten ab null. Die Bewertung bevorzugt je Material wenige getrennte
    Gruppen der berührten Unterteile, dann geringe Kosten aus Teilezahl, Fugen
    und Verbindungen. Die Suche prüft weder die Auflage des Gesamtmodells noch
    die mechanische Festigkeit und garantiert kein globales Optimum.
    """
    if (
        not raster
        or not raster[0]
        or not all(isinstance(z, str) and len(z) == len(raster[0]) for z in raster)
    ):
        raise ValueError("Rechteckiges Raster erforderlich")
    breite, tiefe = len(raster[0]), len(raster)
    farben = {}
    for y, zeile in enumerate(raster):
        for x, farbe in enumerate(zeile):
            if farbe == ".":
                continue
            if farbe not in legende:
                raise ValueError(f"Unbekanntes Material {farbe!r} bei ({x}, {y})")
            farben.setdefault(farbe, []).append((x, y))
    werte = _unterlage(breite, tiefe, darunter) if darunter else lambda *_: (0, 0, 0, ())
    ergebnis = []
    for farbe, punkte in farben.items():
        angebote = tuple(legende[farbe])
        normal = _formen(angebote, breite, tiefe)
        if not normal or len(punkte) % gcd(*(f[0] for f in normal)):
            raise ValueError(
                f"Material {farbe!r} mit {len(punkte)} Noppen passt nicht zu den Katalogmaßen"
            )

        beste = None
        for drehen in (False, True):
            w, h = (tiefe, breite) if drehen else (breite, tiefe)
            formen = _formen(angebote, w, h) if drehen else normal
            for sx, sy in ((1, 1), (-1, 1), (1, -1), (-1, -1)):
                frei, lage = _richtung(punkte, breite, tiefe, drehen, sx, sy)
                # Auch Durchläufe, bei denen eine Fuge am Rand des neuen Teils
                # dessen Flächenvorteil um eine bzw. drei Noppen je Kante mindert.
                for versatz in (0, 1, 3) if darunter and not drehen else (0,):
                    v = _suche(frei, w, formen, lage, werte, versatz, 0)
                    if v and (beste is None or v[0] < beste[0]):
                        beste = v
        if beste is None:
            # Alle schnellen Durchläufe sind gescheitert. In der letzten
            # Orientierung auch kleinere Teile als die erste Wahl zulassen.
            try:
                beste = _suche(frei, w, formen, lage, werte, 0, 20_000)
            except ValueError as fehler:
                raise ValueError(f"Material {farbe!r}: {fehler}") from fehler
            if beste is None:
                raise ValueError(f"Material {farbe!r} ab {punkte[0]} nicht lückenlos belegbar")
        ergebnis.extend(beste[1])
    return sorted(ergebnis, key=lambda teil: (teil[2], teil[1]))
