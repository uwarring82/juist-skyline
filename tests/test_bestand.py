"""Regressionen aus dem Probebau und manipulierter Stücklistenexport."""

from collections import Counter
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest

from werkzeuge.skyline.bestand import abgleich, bedarf, bestell_csv, bestellungen, importiere, lesen, summen
from werkzeuge.skyline.pruefung import pruefe_csv, pruefe_juist, pruefe_ldraw
from werkzeuge.skyline.verbund import analysiere

W = Path(__file__).resolve().parents[1]
PLAN = lesen(W / "quelle/plan.json")
JE = bedarf(PLAN)
SOLL = summen(JE)
DATEN = W / "docs/daten"


def cli(*args):
    return subprocess.run([sys.executable, "-m", "werkzeuge.skyline", *args],
                          cwd=W, text=True, capture_output=True)


class BestandTest(unittest.TestCase):
    def test_juist_mit_allem(self):
        pruefe_juist(W)
        self.assertEqual((len(SOLL), SOLL.total()), (195, 1803))
        self.assertEqual(PLAN["parts"]["346028"], ["Plate 1 × 8", "Green", "#00852b", "3460"])
        self.assertEqual((SOLL["346028"], len(JE["346028"]), JE["346028"][35]), (24, 17, 3))
        self.assertEqual(importiere(bestell_csv(SOLL)), SOLL)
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

    def test_ungueltige_dateien(self):
        self.assertEqual(importiere('\ufeff"Elementnummer";"Anzahl"\r\n"346028";24\r\n'), {"346028": 24})
        with self.assertRaises(ValueError):
            importiere("elementId,quantity,error\n346028,24,unavailable")
        for ende in ["", "346028,1\n346028,23", "346028,-3", "346028,0", "346028,1.5",
                     "346028,1e2", "346028,2,", "346028,1\n\n123456,2", "x,1", "346028,1\n123"]:
            with self.subTest(ende=ende), self.assertRaises(ValueError):
                importiere("elementId,quantity\n" + ende)
        for mengen in ({"346028": 1000}, {str(i + 100000): 1 for i in range(201)}):
            with self.assertRaises(ValueError):
                bestell_csv(mengen)

    def test_farbaenderung_in_ldraw(self):
        text = (W / "quelle/juist.ldr").read_text().replace("1 272 ", "1 2 ", 1)
        with self.assertRaisesRegex(ValueError, "Farbcode"):
            pruefe_ldraw(PLAN, text, lesen(W / "werkzeuge/skyline/ldrawfarben.json"))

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

    def test_entwurf_ueberschreibt_nichts(self):
        with tempfile.TemporaryDirectory() as tmp:
            ziel = Path(tmp) / "entwurf"
            args = ["entwurf", "beispiele/ibiza.json", "--ziel", ziel]
            self.assertEqual(cli(*args).returncode, 0)
            selbst = ziel / "plan.json"
            selbst.write_text("Manuelle Bearbeitung")
            self.assertEqual(cli(*args).returncode, 2)
            self.assertEqual(selbst.read_text(), "Manuelle Bearbeitung")

    def test_grosse_modelle_aufteilen_und_wieder_einlesen(self):
        for sorten, menge, erwartet in [(200, 999, 1), (201, 1, 2), (1, 1999, 3), (201, 1000, 3)]:
            soll = {str(100000 + i): menge for i in range(sorten)}
            auftraege = bestellungen(soll)
            self.assertEqual(len(auftraege), erwartet)
            ist = Counter()
            for inhalt in auftraege.values():
                posten = importiere(inhalt)
                self.assertLessEqual(len(posten), 200)
                self.assertLessEqual(max(posten.values()), 999)
                ist.update(posten)
            self.assertEqual(ist, soll)
        self.assertEqual(bestellungen(SOLL), {"pick-a-brick.csv": bestell_csv(SOLL)})
        self.assertEqual(bestellungen({}), {})
