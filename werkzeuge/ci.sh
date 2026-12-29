#!/usr/bin/env bash
# Lokaler Prüflauf und GitHub Actions verwenden dieselben Schritte.
set -euo pipefail
cd "$(dirname "$0")/.."
programm=(python3 -m werkzeuge.skyline)
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT

# Erst die unveränderten Ausgaben prüfen. Ein Neubau könnte einen Fehler verdecken.
"${programm[@]}" pruefen | tee "$tmp/befund"
if [[ -n ${GITHUB_STEP_SUMMARY:-} ]]; then
  cat "$tmp/befund" >> "$GITHUB_STEP_SUMMARY"
fi
node werkzeuge/pruefen.mjs
python3 -m unittest discover -s tests -v
node --test tests/*.test.mjs
node werkzeuge/sonnentest.mjs

# Kleiner, eigenständiger Entwurf ohne feste Juist-Zahlen.
"${programm[@]}" entwurf beispiele/ibiza.json --ziel "$tmp/ibiza"
"${programm[@]}" verbund --plan "$tmp/ibiza/plan.json" --katalog quelle/plan.json --streng
"${programm[@]}" abgleich --plan "$tmp/ibiza/plan.json" "$tmp/ibiza/pick-a-brick.csv"

# Auch lokal keine noch nicht eingecheckten Dateien überschreiben.
cp -R docs quelle werkzeuge "$tmp/"
(
  cd "$tmp"
  python3 werkzeuge/geschichte.py
  python3 werkzeuge/seiten.py
  node werkzeuge/bauen.mjs
)
diff -qr quelle "$tmp/quelle"
diff -qr docs "$tmp/docs"
