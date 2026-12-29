"""Regressionen aus dem Probebau und manipulierter Stücklistenexport."""

from pathlib import Path
import subprocess
import sys
import tempfile
import unittest

from skyline.bestand import abgleich, bedarf, bestell_csv, bestellungen, importiere, lesen, summen
from skyline.pruefung import pruefe_csv, pruefe_ldraw
from skyline.verbund import analysiere
from werkzeuge.skyline.pruefung import FARBEN, pruefe_juist

W = Path(__file__).resolve().parents[1]
PLAN = lesen(W / "quelle/plan.json")
JE = bedarf(PLAN)
SOLL = summen(JE)
DATEN = W / "docs/daten"


def cli(befehl, *args):
    return subprocess.run([sys.executable, "-m", "skyline", befehl, "--plan", "quelle/plan.json", *args],
                          cwd=W, text=True, capture_output=True)


class BestandTest(unittest.TestCase):
    def test_juist_mit_allem(self):
        pruefe_juist(W)
        self.assertEqual((len(SOLL), SOLL.total()), (195, 1803))
        self.assertEqual(PLAN["parts"]["346028"], ["Plate 1 × 8", "Green", "#00852b", "3460"])
        self.assertEqual((SOLL["346028"], len(JE["346028"]), JE["346028"][35]), (24, 17, 3))
        self.assertEqual(importiere(bestell_csv(SOLL)), SOLL)
        self.assertEqual(bestellungen(SOLL), {"pick-a-brick.csv": bestell_csv(SOLL)})
        self.assertFalse(abgleich(PLAN, SOLL))

    def test_falsche_farbe_bei_richtiger_summe(self):
        ist = SOLL.copy()
        ist["6250216"] += ist.pop("346028")
        self.assertEqual(ist.total(), SOLL.total())
        a, b = abgleich(PLAN, ist)
        self.assertEqual((a["element"], a["fehlt"], a["fehlt_ab"]), ("346028", 24, 35))
        self.assertEqual((b["element"], b["uebrig"]), ("6250216", 24))
        self.assertEqual(a["teil"], b["teil"])

    def test_teilbestand_und_fremde_elemente(self):
        ist = SOLL.copy()
        ist.update({"346028": -21, "9999999": 1})
        a, b = abgleich(PLAN, ist)
        self.assertEqual((a["fehlt"], a["fehlt_ab"]), (21, 36))
        self.assertEqual((b["soll"], b["uebrig"]), (0, 1))

    def test_farbaenderung_in_ldraw(self):
        text = (W / "quelle/juist.ldr").read_text().replace("1 272 ", "1 2 ", 1)
        with self.assertRaisesRegex(ValueError, "Farbcode"):
            pruefe_ldraw(PLAN, text, lesen(FARBEN))

    def test_abschnittstausch_und_doppelte_zeile(self):
        with tempfile.TemporaryDirectory() as tmp:
            pfad = Path(tmp) / "liste.csv"
            teile = lesen(DATEN / "plan.json")["teile"]
            kopf = "Abschnitt;Erster Schritt;Letzter Schritt;Elementnummer;Teil;Farbe;Bezeichnung;Anzahl\n"
            zeile = ";346028;3460;Grün;Platte 1 × 8;"
            grenzen = {"A": ("1", "1"), "B": ("2", "2")}
            soll = {("A", "346028"): 1, ("B", "346028"): 23}
            for faelschung in [f"A;1;1{zeile}23\nB;2;2{zeile}1", f"A;1;1{zeile}1\nA;1;1{zeile}23",
                               f"A;1;1{zeile}1\nB;2;2{zeile.replace('Grün', 'Weiß')}23"]:
                pfad.write_text(kopf + faelschung, encoding="utf-8")
                with self.assertRaises(ValueError):
                    pruefe_csv(pfad, teile, soll, grenzen)

    def test_gesperrter_ersatz_ohne_aenderung_am_original(self):
        r = analysiere(PLAN, ohne=["346028"])
        self.assertTrue(all(k["ersatz"] != "346028" for k in r["kandidaten"]))
        self.assertTrue(any(k["ersatz"] == "303428" and k["schritte"] == [43, 44]
                            for k in r["kandidaten"]))
        self.assertEqual(summen(bedarf(PLAN)), SOLL)

    def test_konsole_und_teillieferungen(self):
        with tempfile.TemporaryDirectory() as tmp:
            a, b, delta = [Path(tmp) / f"{n}.csv" for n in ("a", "b", "delta")]
            ist = SOLL.copy()
            del ist["346028"]
            a.write_text(bestell_csv(ist))
            b.write_text(bestell_csv({"346028": 24}))
            r = cli("abgleich", a, "--fehlteile", delta)
            self.assertEqual(r.returncode, 1)
            self.assertIn("24 ab Schritt 35", r.stdout)
            self.assertEqual(delta.read_text(), "elementId,quantity\n346028,24\n")
            self.assertEqual(cli("abgleich", a, b).returncode, 0)
            self.assertEqual(cli("abgleich", a, a).returncode, 2)
            self.assertEqual(cli("abgleich", a, "--fehlteile", a).returncode, 2)
            self.assertEqual(cli("verbund", "--streng").returncode, 1)
            self.assertEqual(cli("export").stdout, (DATEN / "pick-a-brick.csv").read_text())
