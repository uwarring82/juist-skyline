"""Vergleiche Ausgabe, Raster, Maßstäbe und den unveränderten Juister Bestand."""

import json
import re
import unittest

from juist_plan import ROOT, OUT, KARTE, ausgabe, massstab, pruefe


class Karte(unittest.TestCase):
    def test_ausgabe(self):
        for name, erwartet in ausgabe():
            with self.subTest(datei=name):
                datei = OUT / name
                if isinstance(erwartet, str):
                    self.assertEqual(datei.read_bytes(), erwartet.encode())
                else:
                    self.assertEqual(json.loads(datei.read_bytes()), erwartet)

    def test_einheiten(self):
        meta = KARTE["meta"]
        self.assertEqual((meta["crs"], meta["x0"], meta["y0"]), ("EPSG:32632", 357660, 5951400))
        self.assertEqual(meta["meter"], 180)
        self.assertEqual(meta["ausdehnung_m"], [17010, 2910])
        self.assertEqual(meta["pixel_m"], 10)
        self.assertEqual(meta["max_dm"], 227)
        self.assertEqual(len(KARTE["farbe"]), 24)
        self.assertEqual([len(s) for s in KARTE["farbe"]], [98]*24)
        self.assertEqual([len(s) for s in KARTE["dm"]], [98]*24)
        land = sum(c != "M" for s in KARTE["farbe"] for c in s)
        self.assertEqual(land, meta["landzellen"])
        self.assertEqual(land, 482)
        self.assertEqual(land * 180**2 + meta["land_m2"] - meta["schnitt_m2"], meta["vereinigung_m2"])
        self.assertEqual(round(100*meta["schnitt_m2"]/meta["vereinigung_m2"], 2), 89.26)
        self.assertTrue(all(0 <= h < 360 for row in KARTE["dm"] for h in row))
        self.assertTrue(all(r[0] == r[-1] and len(r) >= 4 for r in KARTE["ufer"]))
        self.assertEqual(massstab.lagen_ueber_meer(220, 180), 0)
        self.assertEqual(massstab.lagen_ueber_meer(360, 180), 1)
        plan = json.loads((OUT/"plan.json").read_bytes())
        self.assertEqual(len(plan["pages"]), 65)
        self.assertEqual(len(plan["parts"]), 49)
        bericht = pruefe(plan)
        self.assertEqual(bericht["gesamt"]["teile"], 314)
        self.assertLessEqual(len(bericht["gesamt"]["engstellen"]), 38)
        self.assertLessEqual(sum(f["durchgehend"] for f in bericht["gesamt"]["fugen"]), 71)
        plan["massstab"]["meter_pro_platte"] = 36
        with self.assertRaises(ValueError):
            massstab.pruefe(plan)

    def test_seite(self):
        sw = (ROOT/"docs/sw.js").read_text()
        pfade = json.loads(re.search(r"const DATEIEN = (\[.*\]);", sw)[1])
        self.assertIn("1x/", pfade)
        self.assertTrue(all("1x/"+f.name in pfade for f in OUT.iterdir() if f.is_file()))
        for datei in ("docs/index.html", "docs/projekt.html"):
            self.assertIn('href="1x/"', (ROOT/datei).read_text())
        self.assertEqual((ROOT/"docs/daten/juist.ldr").read_bytes(), (ROOT/"quelle/juist.ldr").read_bytes())
        plan = json.loads((ROOT/"quelle/plan.json").read_bytes())
        self.assertEqual(sum(len(s["items"]) for s in plan["pages"]), 1803)
        html = (OUT/"index.html").read_text()
        self.assertIn("314 Teile", html)
        self.assertIn("65 Schritte", html)
        for link in re.findall(r'(?:href|src)="(1x/[^"]+)"', html):
            self.assertTrue((ROOT/"docs"/link).is_file(), link)


if __name__ == "__main__":
    unittest.main()
