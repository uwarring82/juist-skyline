#!/usr/bin/env bash
# Lokaler Prüflauf und GitHub Actions verwenden dieselben Schritte.
set -euo pipefail
cd "$(dirname "$0")/.."
toolset=${SKYLINE_TOOLSET:-../skyline-toolset}
if [[ ! -f "$toolset/skyline/__init__.py" ]]; then
  echo "skyline-toolset fehlt in $toolset. Siehe README.md oder SKYLINE_TOOLSET setzen." >&2
  exit 2
fi
export SKYLINE_TOOLSET="$(cd "$toolset" && pwd)"
export PYTHONPATH="$SKYLINE_TOOLSET${PYTHONPATH:+:$PYTHONPATH}"
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT

# Erst die unveränderten Ausgaben prüfen. Ein Neubau könnte einen Fehler verdecken.
diff -u "$SKYLINE_TOOLSET/web/bestellung.mjs" docs/js/bestellung.mjs
python3 -m werkzeuge.skyline pruefen | tee "$tmp/befund"
if [[ -n ${GITHUB_STEP_SUMMARY:-} ]]; then
  cat "$tmp/befund" >> "$GITHUB_STEP_SUMMARY"
fi
node werkzeuge/pruefen.mjs
python3 -m unittest discover -s tests -v
node --test tests/*.test.mjs
node werkzeuge/sonnentest.mjs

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
