"""Vergleich der bereitgestellten Dateien mit den einzelnen Verbaupositionen."""

from collections import Counter
from importlib.resources import files

from skyline.bestand import bedarf, bestell_csv, importiere, lesen, summen
from skyline.pruefung import pruefe_csv, pruefe_ldraw, vergleiche

FARBEN = files("skyline").joinpath("ldrawfarben.json")


def pruefe_juist(wurzel):
    quelle, daten = wurzel / "quelle", wurzel / "docs/daten"
    plan, web = lesen(quelle / "plan.json"), lesen(daten / "plan.json")
    soll = summen(bedarf(plan))
    farben = lesen(FARBEN)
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
