"""Vergleich der bereitgestellten Dateien mit den einzelnen Verbaupositionen."""

from collections import Counter
import csv
from pathlib import Path

from .bestand import _zahl, bedarf, bestell_csv, importiere, lesen, summen


def vergleiche(quelle, soll, ist):
    if soll != ist:
        details = [f"{k} erwartet {soll.get(k, 0)}, gefunden {ist.get(k, 0)}"
                   for k in sorted(set(soll) | set(ist)) if soll.get(k) != ist.get(k)]
        raise ValueError(f"{quelle} weicht ab\n" + "\n".join(details))


def pruefe_ldraw(plan, modell, farben):
    """Unabhängig von der Reihenfolge pro Schritt und der Elementnummer zählen."""
    soll, ist = Counter(), Counter()
    for seite in plan["pages"]:
        for e, *_ in seite["items"]:
            _, farbe, _, nr = plan["parts"][e]
            soll[seite["s"], nr, farben[farbe]] += 1
    s = 1
    for nummer, zeile in enumerate(modell.splitlines(), 1):
        f = zeile.split()
        if not f:
            continue
        if f == ["0", "STEP"]:
            s += 1
        elif f[0] == "0":
            continue
        elif f[0] == "1" and len(f) == 15 and f[-1].endswith(".dat"):
            ist[s, f[-1][:-4], int(f[1])] += 1
        else:
            raise ValueError(f"LDraw-Zeile {nummer} ist keine direkte Teilezeile oder Metainformation")
    vergleiche("LDraw (Schritt, Teil, Farbcode)", soll, ist)
    if s != plan["pages"][-1]["s"]:
        raise ValueError("Anzahl der LDraw-Schritte weicht vom Plan ab")


def pruefe_csv(datei, teile, soll, grenzen=None):
    """Auch falsche Beschriftungen, doppelte Zeilen und Abschnittstausch finden."""
    kopf = ["Elementnummer", "Teil", "Farbe", "Bezeichnung", "Anzahl"]
    if grenzen is not None:
        kopf = ["Abschnitt", "Erster Schritt", "Letzter Schritt"] + kopf
    ist = {}
    with datei.open(encoding="utf-8-sig", newline="") as f:
        zeilen = csv.reader(f, delimiter=";", strict=True)
        if next(zeilen, []) != kopf:
            raise ValueError(f"{datei.name} hat eine falsche Kopfzeile")
        for z in zeilen:
            ort = f"{datei.name}, Zeile {zeilen.line_num}"
            if len(z) != len(kopf):
                raise ValueError(f"{ort} hat eine falsche Spaltenzahl")
            e, nr, farbe, name, n = z[-5:]
            if e not in teile or [name, farbe, nr] != [teile[e][k] for k in (0, 1, 3)]:
                raise ValueError(f"{ort} hat falsche Stammdaten für Element {e}")
            key = e
            if grenzen is not None:
                gruppe, von, bis = z[:3]
                if (von, bis) != grenzen.get(gruppe):
                    raise ValueError(f"{ort} hat einen falschen Abschnitt oder Schrittbereich")
                key = (gruppe, e)
            if key in ist:
                raise ValueError(f"{ort} wiederholt {key}")
            ist[key] = _zahl(n, ort)
    vergleiche(datei.name, soll, ist)


def pruefe_juist(wurzel):
    quelle, daten = wurzel / "quelle", wurzel / "docs/daten"
    plan, web = lesen(quelle / "plan.json"), lesen(daten / "plan.json")
    soll = summen(bedarf(plan))
    farben = lesen(Path(__file__).with_name("ldrawfarben.json"))
    pruefe_ldraw(plan, (quelle / "juist.ldr").read_text(encoding="utf-8"), farben)
    if set(web["teile"]) != set(plan["parts"]):
        raise ValueError("Teilekatalog im Webplan weicht ab")
    for e, (_, _, hexwert, nr) in plan["parts"].items():
        if web["teile"][e][2:] != [hexwert, nr]:
            raise ValueError(f"Farbwert oder Form von {e} im Webplan weicht ab")
    abschnitte, grenzen = Counter(), {}
    for original, seite in zip(plan["pages"], web["seiten"], strict=True):
        if original["items"] != seite["items"] or original["s"] != seite["s"]:
            raise ValueError(f"Webplan weicht in Schritt {original['s']} ab")
        name, s = seite["name"], str(seite["s"])
        grenzen[name] = (grenzen.get(name, (s,))[0], s)
        abschnitte.update((name, e) for e, *_ in original["items"])
    pruefe_csv(daten / "teileliste.csv", web["teile"], soll)
    pruefe_csv(daten / "sortierliste.csv", web["teile"], abschnitte, grenzen)
    text = (daten / "pick-a-brick.csv").read_text(encoding="utf-8")
    vergleiche("Pick a Brick", soll, importiere(text))
    if text != bestell_csv(soll):
        raise ValueError("Pick-a-Brick-CSV weicht vom erwarteten Uploadformat ab")
    return plan
