"""Veröffentlichung prüfen und auf Wunsch den Juister Bericht erneuern."""

import argparse
import csv
from pathlib import Path
import sys

from skyline.bericht import kurzbericht
from skyline.bestand import lesen
from skyline.verbund import analysiere

from .bericht import juist_bericht
from .pruefung import pruefe_juist

W = Path(__file__).resolve().parents[2]


def main():
    parser = argparse.ArgumentParser(description="Juister Listen und Verbundbericht prüfen")
    parser.add_argument("befehl", choices=["pruefen"])
    parser.add_argument("--aktualisieren", action="store_true", help="Verbundbericht neu schreiben")
    args = parser.parse_args()
    plan = pruefe_juist(W)
    r = analysiere(plan)
    bericht = juist_bericht(plan, lesen(W / "docs/daten/plan.json"), r)
    datei = W / "berichte/juist.md"
    print("Juist · Bauplan, LDraw, Webplan und alle drei CSV-Listen stimmen überein.")
    print(kurzbericht(r))
    if args.aktualisieren:
        datei.parent.mkdir(parents=True, exist_ok=True)
        datei.write_text(bericht, encoding="utf-8")
    elif not datei.exists() or datei.read_text(encoding="utf-8") != bericht:
        raise ValueError("Verbundbericht weicht ab. Mit pruefen --aktualisieren neu erzeugen und Änderungen prüfen.")


if __name__ == "__main__":
    try:
        main()
    except (ValueError, KeyError, TypeError, OSError, csv.Error) as fehler:
        print(f"Fehler · {fehler}", file=sys.stderr)
        sys.exit(2)
