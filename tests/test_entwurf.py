import json
from pathlib import Path
import unittest

from werkzeuge.skyline.entwurf import entwerfe, ldraw
from werkzeuge.skyline.verbund import analysiere


ROOT = Path(__file__).resolve().parents[1]
KATALOG = json.loads((ROOT / "quelle/plan.json").read_text(encoding="utf-8"))["parts"]
IBIZA = json.loads((ROOT / "beispiele/ibiza.json").read_text(encoding="utf-8"))
FARBEN = json.loads((ROOT / "werkzeuge/skyline/ldrawfarben.json").read_text(encoding="utf-8"))


def raster(*lagen):
    return {"farben": {"M": "Dark Blue"}, "lagen": [
        {"name": "Meer", "art": "Plate", "zeilen": z} for z in lagen
    ]}


class EntwurfTest(unittest.TestCase):
    def test_ibiza_deckt_jede_noppe_einmal_in_der_vorgesehenen_farbe(self):
        plan = entwerfe(IBIZA, KATALOG)
        self.assertEqual(entwerfe(IBIZA, dict(reversed(KATALOG.items()))), plan)
        self.assertEqual([p["s"] for p in plan["pages"]], [1, 2, 3, 4])
        self.assertEqual(plan["pages"][0]["items"][0][:6], ["6200659", 0, 0, 10, 6, 1])
        for page, lage, oben in zip(plan["pages"], IBIZA["lagen"], [1, 2, 5, 6]):
            soll = {(x, y): IBIZA["farben"][c] for y, row in enumerate(lage["zeilen"])
                    for x, c in enumerate(row) if c != "."}
            for nr, x, y, b, t, z, noppen, _ in page["items"]:
                self.assertEqual(plan["parts"][nr], KATALOG[nr])
                self.assertTrue(KATALOG[nr][0].startswith(lage["art"] + " "))
                self.assertEqual(z, oben)
                self.assertEqual(len(noppen), b * t)
                for i in range(x, x + b):
                    for j in range(y, y + t):
                        self.assertEqual(soll.pop((i, j)), KATALOG[nr][1])
            self.assertFalse(soll)
        self.assertEqual(analysiere(plan, KATALOG)["uebersprungen"], 0)

    def test_gleiche_flaeche_ueberbrueckt_fugen_der_unteren_lage(self):
        plan = entwerfe(raster(["MM", "MM"], ["MM", "MM"]), {"4528981": KATALOG["4528981"]})
        self.assertEqual([[t[3:5] for t in p["items"]] for p in plan["pages"]],
                         [[[2, 1], [2, 1]], [[1, 2], [1, 2]]])

    def test_ldraw_ibiza(self):
        plan = entwerfe(IBIZA, KATALOG)
        schritte = ldraw(plan, FARBEN).split("0 STEP\n")
        self.assertEqual(len(schritte), 4)
        self.assertIn("1 272 80 -8 0 1 0 0 0 1 0 0 0 1 3033.dat", schritte[0].splitlines())
        for schritt, seite in zip(schritte, plan["pages"]):
            ist = [z.split() for z in schritt.splitlines() if z.startswith("1 ")]
            self.assertEqual(len(ist), len(seite["items"]))
            for zeile, (nr, x, y, b, t, oben, *_) in zip(ist, seite["items"]):
                _, farbe, _, teil = KATALOG[nr]
                self.assertEqual((int(zeile[1]), zeile[-1]), (FARBEN[farbe], teil + ".dat"))
                self.assertEqual((int(zeile[2])/20 + 1, -int(zeile[3])/8, int(zeile[4])/20 + 3),
                                 (x + b/2, oben, y + t/2))

    def test_ldraw_drehung_und_grenzen(self):
        plan = entwerfe(raster(["M", "M", "M"]), KATALOG)
        self.assertEqual(ldraw(plan, FARBEN).splitlines()[1:],
                         ["1 272 -10 -8 -30 0 0 -1 0 1 0 1 0 0 3623.dat"])
        with self.assertRaisesRegex(ValueError, "LDraw-Farbe"):
            ldraw(plan, {})
        plan["parts"]["4177735"] = ["Tile 1 × 3", "Dark Blue", "#19325a", "63864"]
        with self.assertRaisesRegex(ValueError, "Standardteil"):
            ldraw(plan, FARBEN)

    def test_fehler_statt_unvollstaendiger_plaene(self):
        for fall in [raster(), raster([]), raster([".."]), raster(["MM", "M"]),
                     raster(["M?"]), raster([".M"], ["MM"]), raster(["MM"], ["M"])]:
            with self.subTest(raster=fall), self.assertRaises(ValueError):
                entwerfe(fall, KATALOG)
        with self.assertRaisesRegex(ValueError, "kein passendes Teil"):
            entwerfe(raster(["MMM"]), {"4528981": KATALOG["4528981"]})
