"""Stückzahlen immer nach Elementnummer (Form und Farbe) vergleichen."""

from collections import Counter, defaultdict
import csv
import io
import json
from pathlib import Path
import re


def _eindeutig(paare):
    ergebnis = {}
    for k, v in paare:
        if k in ergebnis:
            raise ValueError(f"Doppelter JSON-Schlüssel {k!r}")
        ergebnis[k] = v
    return ergebnis


def lesen(pfad):
    return json.loads(Path(pfad).read_text(encoding="utf-8-sig"), object_pairs_hook=_eindeutig)


def _zahl(text, ort):
    if not isinstance(text, str) or not re.fullmatch(r"[1-9][0-9]*", text):
        raise ValueError(f"{ort} erwartet eine positive ganze Zahl, erhalten {text!r}")
    if int(text) > 2**53 - 1:
        raise ValueError(f"{ort} ist für den Browser zu groß")
    return int(text)


def bedarf(plan):
    """Erfasst jedes Vorkommen im Plan, auch auf Folgeblättern eines Schritts."""
    je_schritt = defaultdict(Counter)
    letzter = 0
    for blatt, seite in enumerate(plan["pages"], 1):
        s = seite["s"]
        if type(s) is not int or s < 1 or s not in (letzter, letzter + 1):
            raise ValueError(f"Blatt {blatt} hat unerwartete Schrittnummer {s}")
        letzter = s
        for element, *_ in seite["items"]:
            _zahl(element, f"Blatt {blatt}, Elementnummer")
            if element not in plan["parts"]:
                raise ValueError(f"Blatt {blatt}, Element {element} fehlt im Katalog")
            je_schritt[element][s] += 1
    if not je_schritt:
        raise ValueError("Leerer Bauplan")
    return dict(je_schritt)


def summen(je_schritt):
    return Counter({e: sum(s.values()) for e, s in je_schritt.items()})


def importiere(text):
    """Eine tatsächliche Liste je Datei. Keine Fehlerlisten oder Mehrdeutigkeiten."""
    text = text.removeprefix("\ufeff").strip()
    kopf = text.partition("\n")[0]
    zeilen = csv.reader(io.StringIO(text, newline=""), delimiter=";" if ";" in kopf else ",", strict=True)
    spalten = [s.strip().lower() for s in next(zeilen, [])]
    if spalten not in (["elementid", "quantity"], ["elementnummer", "anzahl"]):
        raise ValueError("Erwartet elementId,quantity oder Elementnummer;Anzahl. Keine Fehlerliste einlesen.")
    bestand = Counter()
    for z in zeilen:
        ort = f"Zeile {zeilen.line_num}"
        if len(z) != 2:
            raise ValueError(f"{ort} erwartet genau zwei Spalten")
        e, n = (feld.strip() for feld in z)
        _zahl(e, f"{ort}, Elementnummer")
        if e in bestand:
            raise ValueError(f"{ort}, doppeltes Element {e}. Mengen je Datei vorher zusammenfassen.")
        bestand[e] = _zahl(n, f"{ort}, Anzahl")
    if not bestand:
        raise ValueError("Liste enthält keine Positionen")
    return bestand


def bestell_csv(mengen):
    """Ein Pick-a-Brick-Auftrag. Bei Überschreitung nie stillschweigend kürzen."""
    if len(mengen) > 200:
        raise ValueError("Mehr als 200 Sorten. Auf getrennte Bestellungen aufteilen.")
    zeilen = ["elementId,quantity"]
    for e, n in sorted(mengen.items()):
        _zahl(e, "Elementnummer")
        if type(n) is not int or not 1 <= n <= 999:
            raise ValueError(f"Element {e} hat {n} Stück, erlaubt sind 1 bis 999 je Bestellung")
        zeilen.append(f"{e},{n}")
    return "\n".join(zeilen) + "\n"


def bestellungen(mengen):
    """Große Modelle verlustfrei auf mehrere vollständige Aufträge verteilen."""
    if not mengen:
        return {}
    if any(type(n) is not int or n <= 0 for n in mengen.values()):
        raise ValueError("Alle Bestellmengen müssen positive ganze Zahlen sein")
    lose = [(n + 998) // 999 for n in mengen.values()]
    anzahl = max(max(lose), (sum(lose) + 199) // 200)
    auftraege = [{} for _ in range(anzahl)]
    # Aufeinanderfolgende Lose desselben Elements landen in verschiedenen
    # Aufträgen. Der Rundlauf balanciert zugleich die Anzahl der Positionen.
    index = 0
    for e, n in sorted(mengen.items()):
        for start in range(0, n, 999):
            auftraege[index % anzahl][e] = min(999, n - start)
            index += 1
    dateien, gelesen = {}, Counter()
    for i, auftrag in enumerate(auftraege, 1):
        name = "pick-a-brick.csv" if anzahl == 1 else f"pick-a-brick-{i:03d}.csv"
        dateien[name] = bestell_csv(auftrag)
        gelesen.update(importiere(dateien[name]))
    if gelesen != mengen:
        raise ValueError("Gesamtbedarf nach Aufteilung nicht vollständig")
    return dateien


def abgleich(plan, ist):
    """Bei einer Teilmenge die vorhandenen Stücke in Baureihenfolge zuweisen."""
    je = bedarf(plan)
    soll = summen(je)
    ergebnis = []
    for e in sorted(set(soll) | set(ist)):
        n = ist.get(e, 0)
        if n == soll[e]:
            continue
        name, farbe, _, teil = plan["parts"].get(e, ("?", "?", "", "?"))
        rest = n
        fehlt_ab = None
        for s, anzahl in je.get(e, {}).items():
            rest -= anzahl
            if rest < 0:
                fehlt_ab = s
                break
        ergebnis.append(dict(element=e, teil=teil, farbe=farbe, name=name,
                              soll=soll[e], ist=n, fehlt=max(0, soll[e]-n),
                              uebrig=max(0, n-soll[e]), fehlt_ab=fehlt_ab))
    return sorted(ergebnis, key=lambda a: (a["fehlt_ab"] or float("inf"), a["element"]))
