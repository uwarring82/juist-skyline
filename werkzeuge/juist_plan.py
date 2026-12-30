"""Ein eigener, maßstäblicher Bauplan mit den Standardplatten der Juister Teileauswahl."""

from itertools import accumulate
import json
from pathlib import Path
import re

from belegung import belegen
import skyline
from skyline import baufolge, bestand, entwurf, massstab, stabilitaet, verbund
from skyline.pruefung import pruefe_ldraw

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "docs/1x"
KARTE = bestand.lesen(ROOT / "docs/1x/karte.json")
KATALOG = {
    eid: teil for eid, teil in bestand.lesen(ROOT / "quelle/plan.json")["parts"].items()
    if re.fullmatch(r"Plate [0-9]+ × [0-9]+", teil[0])
}
FARBE = {"M": "Dark Blue", "A": "Light Bluish Grey", "T": "Tan", "G": "Green",
         "D": "Dark Green", "F": "Dark Tan"}
QUELLE = ("© ESA WorldCover project 2021 / Contains modified Copernicus Sentinel data (2021) "
          "processed by ESA WorldCover consortium · CC BY 4.0 · DOI 10.5281/zenodo.7254221 · "
          "produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence "
          "and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; "
          "all rights reserved.")


def sockel():
    # 98 × 24 Noppen. Alle inneren Teilungspunkte unterscheiden sich auf beiden Achsen.
    ids = {tuple(map(int, t[0].split()[1::2])): e for e, t in KATALOG.items() if t[1] == "Dark Blue"}

    def kreuz(breiten, tiefen):
        return [(ids[min(b,t), max(b,t)], x, y, b, t)
                for y, t in zip(accumulate(tiefen, initial=0), tiefen)
                for x, b in zip(accumulate(breiten, initial=0), breiten)]

    return (
        kreuz([6]*4 + [4,6]*5 + [6]*4, [8]*3),
        kreuz([10]*7 + [8,10,10], [6]*4),
    )


def karte(darunter):
    feld = KARTE["farbe"]
    formen = {
        code: [(eid, *map(int, teil[0].split()[1::2]))
               for eid, teil in KATALOG.items() if teil[1] == farbe]
        for code, farbe in FARBE.items()
    }
    roh = belegen(feld, formen, darunter)
    # Eventuelle rechteckige Restgruppen gemeinsam betrachten, ehe Bauschritte sie trennen.
    teile = [[*t, 1] for t in roh]
    while True:
        zus = verbund.analysiere({"parts": KATALOG, "pages": [
            {"s": 1, "name": "Karte", "items": teile}]})
        if not zus["auswahl"]:
            return sorted([t[:5] for t in teile], key=lambda t: (t[1] // 8, t[2], t[1]))
        alt, neu = set(), []
        for i in zus["auswahl"]:
            k = zus["kandidaten"][i]
            alt.update(t["position"]-1 for t in k["teile"])
            neu.append([k["ersatz"], k["x"], k["y"], k["breite"], k["tiefe"], 1])
        teile = [t for i,t in enumerate(teile) if i not in alt] + neu


def plan_erstellen():
    meta = KARTE["meta"]
    m = meta["meter"]
    stufe = massstab.plattenstufe(m)
    if (m, stufe, meta["breite"], meta["tiefe"]) != (180, 72, 98, 24):
        raise ValueError("Ausschnitt oder Maßstab prüfen")
    if any(massstab.lagen_ueber_meer(dm, m) for row in KARTE["dm"] for dm in row):
        raise ValueError("Für dieses Raster wäre ein mehrstufiges Relief nötig")
    seiten, teile = [], {}

    def schritt(name, items):
        for eid, *_ in items:
            teile[eid] = KATALOG[eid]
        seiten.append({"s": len(seiten)+1, "name": name, "items": items})

    for grund, deck in baufolge.verriegeln(*sockel(), lose=5):
        schritt("Sockel", [[*g, 1] for g in grund] + [[*deck, 2]])
    oben = karte(sockel()[1])
    for i in range(0, len(oben), 9):
        schritt("Insel und Wasser", [[*t, 3] for t in oben[i:i+9]])
    return {"pages": seiten, "parts": teile, "credit": QUELLE,
            "massstab": {"meter_pro_noppe": m, "meter_pro_platte": stufe, "meer": 3}}


def pruefe(plan):
    m = massstab.pruefe(plan)
    assert m["faktor"] == 1 and m["nenner"] == 22500
    raster = {}
    for seite in plan["pages"]:
        for eid, x, y, b, t, z in seite["items"]:
            for i in range(x,x+b):
                for j in range(y,y+t):
                    assert 0 <= i < 98 and 0 <= j < 24 and 1 <= z <= 3
                    assert (i,j,z) not in raster
                    assert z == 1 or (i,j,z-1) in raster
                    raster[i,j,z] = KATALOG[eid][1]
    assert len(raster) == 3*98*24
    for y, row in enumerate(KARTE["farbe"]):
        for x, c in enumerate(row):
            assert raster[x,y,3] == FARBE[c]
    assert not verbund.analysiere(plan, KATALOG)["kandidaten"]
    basis = stabilitaet.analysiere(plan)
    alles = stabilitaet.analysiere(plan, bis=None)
    assert basis["gruppen"] == alles["gruppen"] == 1
    assert not basis["engstellen"] and basis["fugen"][0]["durchgehend"] == 0
    assert not any(f["ohne_auflage"] for f in alles["fugen"])
    assert alles["max_abtrennbar"] <= 1
    return {"sockel": basis, "gesamt": alles}


def ausgabe():
    plan = plan_erstellen()
    pruefung = pruefe(plan)
    farben = bestand.lesen(Path(skyline.__file__).with_name("ldrawfarben.json"))
    ldr = ("0 Juist 1x - 1:22500 - Open Brick Atlas\n0 Name: juist-1x.ldr\n0 Author: uwarring82\n"
           "0 !LDRAW_ORG Unofficial_Model\n0 // 180 m/stud, 72 m/plate above layer 3\n"
           "0 // " + QUELLE + "\n" + entwurf.ldraw(plan, farben).split("\n", 1)[1])
    pruefe_ldraw(plan, ldr, farben)
    mengen = bestand.summen(bestand.bedarf(plan))
    csv = bestand.bestell_csv(mengen)
    assert bestand.importiere(csv) == mengen
    yield "plan.json", plan
    yield "juist-1x.ldr", ldr
    yield "pick-a-brick.csv", csv
    yield "stabilitaet.json", pruefung
    print(len(plan["pages"]), "Schritte ·", sum(mengen.values()), "Teile ·", len(mengen), "Sorten")
    for p in pruefung.values():
        print(p["teile"], sum(f["durchgehend"] for f in p["fugen"]), len(p["engstellen"]), p["max_abtrennbar"])


if __name__ == "__main__":
    if not __debug__:
        raise RuntimeError("Die Prüfungen erfordern aktivierte Assertions")
    for datei, daten in ausgabe():
        if isinstance(daten, dict):
            daten = json.dumps(daten, ensure_ascii=False, separators=(",", ":")) + "\n"
        (OUT / datei).write_bytes(daten.encode())
