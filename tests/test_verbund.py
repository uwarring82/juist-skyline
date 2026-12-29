"""Verbundprüfung am vollständigen Juist-Plan."""

import json
from pathlib import Path
import unittest

from skyline.verbund import analysiere


class VerbundTest(unittest.TestCase):
    def test_juist(self):
        pfad = Path(__file__).resolve().parents[1] / "quelle/plan.json"
        p = json.loads(pfad.read_text(encoding="utf-8"))
        r = analysiere(p)
        self.assertEqual(r["geprueft"] + r["uebersprungen"], 1803)
        auswahl = [r["kandidaten"][index] for index in r["auswahl"]]
        self.assertTrue(all(len(k["schritte"]) == 1 for k in auswahl))
        original = [(t["blatt"], t["position"]) for k in auswahl for t in k["teile"]]
        self.assertEqual(len(original), len(set(original)))
        self.assertEqual(r["eingespart"], len(original) - len(auswahl))
        for k in r["kandidaten"]:
            # Unabhängiger Abgleich mit den Noppenpositionen des Bauplans.
            noppen = set()
            for t in k["teile"]:
                seite = p["pages"][t["blatt"] - 1]
                id_, x, y, _, _, oben, raster, _ = seite["items"][t["position"] - 1]
                self.assertFalse(seite["roof"])
                self.assertEqual((seite["name"], id_, oben), (k["abschnitt"], t["element"], k["oben"]))
                self.assertEqual(p["parts"][id_][1], p["parts"][k["ersatz"]][1])
                noppen.update((x + u, y + v) for u, v in raster)
            self.assertEqual(noppen, {(k["x"] + x + .5, k["y"] + y + .5)
                                       for x in range(k["breite"]) for y in range(k["tiefe"])})
        self.assertTrue(any(k["schritte"] == [33] and k["ersatz"] == "4113988"
                            and k["durchgehend"] == 4 for k in auswahl))
        self.assertTrue(any(k["schritte"] == [43, 44] and k["ersatz"] == "303428"
                            and k["auflage"] == 16
                            and [t["element"] for t in k["teile"]] == ["346028", "346028"]
                            for k in r["kandidaten"]))
