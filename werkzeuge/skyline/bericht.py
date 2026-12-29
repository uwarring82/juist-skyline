"""Reproduzierbarer Prüfbericht für das Juister Modell."""

from collections import Counter

from .bestand import bedarf

URL = "https://uwarring82.github.io/juist-skyline/anleitung.html#blatt-"


def kurzbericht(r):
    quer = sum(len(k["schritte"]) > 1 for k in r["kandidaten"])
    wahl = [r["kandidaten"][i] for i in r["auswahl"]]
    if not r["kandidaten"]:
        return (f"{r['geprueft']} Standardteile geprüft, {r['uebersprungen']} ausgenommen. "
                "Keine Zusammenlegung mit dem gewählten Katalog gefunden.")
    voll = sum(k["auflage"] == k["breite"] * k["tiefe"] for k in wahl)
    return (f"{r['geprueft']} Standardteile geprüft, {r['uebersprungen']} ausgenommen. "
            f"{len(r['kandidaten'])} Möglichkeiten, davon {quer} über Schrittgrenzen. "
            f"{len(wahl)} Vorschläge im jeweiligen Schritt ohne doppelte Verwendung "
            f"von Originalteilen. Damit wären es {r['eingespart']} Teile weniger. "
            f"Bei {sum(k['durchgehend'] > 0 for k in wahl)} Vorschlägen entfällt mindestens "
            "eine Fuge, die sich in einer Nachbarlage fortsetzt. "
            f"{voll} der {len(wahl)} Vorschläge haben bereits vor dem Schritt volle Auflage auf Standardteilen.")


def _zeile(k, teile):
    schritte = " + ".join(map(str, k["schritte"]))
    blaetter = sorted({t["blatt"] for t in k["teile"]})
    links = ", ".join(f"[{b}]({URL}{b})" for b in blaetter)
    alt = Counter(t["element"] for t in k["teile"])
    vorher = " + ".join(f"{n} × {e}" for e, n in sorted(alt.items()))
    nr = k["ersatz"]
    form, farbe = teile[nr][:2]

    def bereich(start, laenge):
        return str(start + 1) if laenge == 1 else f"{start + 1}–{start + laenge}"

    flaeche = k["breite"] * k["tiefe"]
    auflage = "voll" if k["auflage"] == flaeche else f"**{k['auflage']} von {flaeche}**"
    spalten = bereich(k["x"], k["breite"])
    reihen = bereich(k["y"], k["tiefe"])
    return (f"| {schritte} | {links} | {spalten} / {reihen} / {k['oben']} | {vorher} | "
            f"{form}, {farbe} ({nr}) | {k['durchgehend']} / {k['fugen']} | {auflage} |")


def juist_bericht(plan, web, r):
    je = bedarf(plan)
    gruen = je["346028"]
    links = {}
    for blatt, seite in enumerate(plan["pages"], 1):
        links.setdefault(seite["s"], blatt)
    verbaute = ", ".join(f"[{s}]({URL}{links[s]}) ({n}×)" for s, n in gruen.items())
    wahl = [r["kandidaten"][i] for i in r["auswahl"]]
    quer = [k for k in r["kandidaten"] if len(k["schritte"]) > 1]
    vorher = sum(sum(s.values()) for s in je.values())
    platten = sum(k["art"] == "Plate" for k in wahl)
    delta = Counter(k["ersatz"] for k in wahl)
    delta.subtract(t["element"] for k in wahl for t in k["teile"])
    text = [
        "# Juist · Stückliste und Plattenverbund", "",
        f"Der [unveränderte Bauplan](../quelle/plan.json) braucht **{vorher} Teile in {len(je)} Sorten**. "
        "Die [Bestell-CSV](../docs/daten/pick-a-brick.csv) enthält den gesamten Bedarf. "
        "Die folgenden Varianten sind Vorschläge für einen Probebau.", "",
        "## Grüne Platte 1 × 8", "",
        f"**{sum(gruen.values())} Stück** · Element [346028](https://www.lego.com/de-de/pick-and-build/pick-a-brick?query=346028) "
        "· Form 3460 · LDraw 2. Die Zahlen in Klammern geben den Bedarf im jeweiligen Schritt an.", "",
        verbaute + ".", "",
        "## Mögliche Änderungen", "", kurzbericht(r), "",
        f"Die Auswahl umfasst {platten} Platten und {len(wahl) - platten} Steine als Ersatz "
        f"für {len(wahl) + r['eingespart']} Einzelteile. Der rechnerische Bedarf läge bei "
        f"{vorher - r['eingespart']} Teilen, darunter **{sum(gruen.values()) + delta['346028']}** "
        "grüne 1 × 8. Für eine Variante mit anderem Bestand müssen die Mengen neu geprüft werden.", "",
        "Die Spalte **Fugen** zeigt, wie viele Noppenlängen einer entfernten Innenfuge sich "
        "direkt ober- oder unterhalb im Original fortsetzen, gefolgt von der gesamten entfernten "
        "Fugenlänge. Die Werte einzelner Varianten lassen sich wegen gemeinsamer Nachbarlagen "
        "nicht zu einem Festigkeitsgewinn addieren. Spalten und Reihen entsprechen den Zahlen "
        "der Anleitung ab 1. Die Höhe ist die Oberkante in Plattenhöhen.", "",
        "**Auflage** zählt ausschließlich Noppen direkt unter der Ersatzfläche auf Standardteilen "
        "aus früheren Schritten. Bei einer Teilauflage können z. B. auch Dachgruppen tragen. "
        "Fett gesetzte Werte erfordern deshalb eine Sichtprüfung.", "",
        "Zuerst die Varianten mit übereinanderliegenden Fugen probebauen. Dabei Auflage, "
        "Reihenfolge, Zugänglichkeit und sichtbare Fugen prüfen. "
        "[Methode und Grenzen](../werkzeuge/skyline/README.md)", "",
    ]
    for titel, treffer in [
        ("Übereinanderliegende Fugen", [k for k in wahl if k["durchgehend"]]),
        ("Weitere Zusammenlegungen im selben Schritt", [k for k in wahl if not k["durchgehend"]]),
        ("Separate Varianten mit geänderter Schrittfolge", quer),
    ]:
        text.extend([f"### {titel}", ""])
        if treffer is quer:
            text.extend(["Diese Alternativen können dieselben Teile beanspruchen. Sie sind von der "
                         "Auswahl und der errechneten Einsparung ausgeschlossen.", ""])
        text.extend(["| Schritt | Blatt | Spalten / Reihen / Höhe | Bisherige Elemente | Ein Ersatz | Fugen | Auflage |",
                     "|---|---|---|---|---|---|---|"])
        text.extend(_zeile(k, web["teile"]) for k in treffer)
        text.append("")
    return "\n".join(text)
