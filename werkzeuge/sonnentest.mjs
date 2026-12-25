import assert from 'node:assert/strict';
import { sonne, tageszeiten } from '../docs/js/sonne.mjs';

// Unabhängige Referenzwerte für Juist (UTC, geometrische Höhe, Azimut in Grad).
// NREL SPA mit https://github.com/pvlib/pvlib-python/blob/v0.13.1/pvlib/spa.py
// solar_position(unix_s, 53.67787, 6.99575, 6, 0, 15, 69, 0)[3:5]
const referenz = [
  ['2024-02-29T08:13:59Z',  14.35517, 125.63668],
  ['2026-03-20T05:40:00Z',  -0.05368,  90.18317],
  ['2026-06-21T11:34:00Z',  59.75881, 180.07722],
  ['2026-06-21T19:58:00Z',   0.04614, 312.09354],
  ['2026-06-21T23:33:00Z', -12.88763, 359.77897],
  ['2026-09-23T16:30:00Z',   7.77612, 258.82986],
  ['2026-12-21T00:00:00Z', -59.22735,  13.61241],
  ['2026-12-21T11:30:00Z',  12.88285, 179.98324],
  ['2026-12-25T15:15:00Z',  -0.77644, 229.33112],
];
let maxH = 0, maxA = 0;
for (const [utc, h, a] of referenz) {
  const { hoehe, azimut } = sonne(new Date(utc));
  assert(azimut >= 0 && azimut < 360, utc);
  const dh = Math.abs(hoehe - h);
  const da = Math.abs((azimut - a + 540) % 360 - 180);
  assert(dh < 0.03 && da < 0.03, `${utc} Abweichung Höhe ${dh}°, Azimut ${da}°`);
  maxH = Math.max(maxH, dh);
  maxA = Math.max(maxA, da);
}
assert.deepEqual(sonne(new Date('2026-06-21T13:34:00+02:00')), sonne(new Date('2026-06-21T11:34:00Z')));
console.log(`Sonne Juist · ${referenz.length} Vergleiche mit NREL SPA · maximale Abweichung Höhe ${maxH.toFixed(5)}°, Azimut ${maxA.toFixed(5)}°`);

// Gerundete Ereigniszeiten an jedem UTC-Tag des Jahres. Höhenwinkel am
// Standardhorizont und Meridiandurchgang jeweils ±30 s um die Anzeige prüfen.
for (let d=Date.UTC(2026,0,1); d<Date.UTC(2027,0,1); d+=86400000) {
  const [auf,mittag,unter] = tageszeiten(new Date(d));
  assert(0 < auf && auf < mittag && mittag < unter && unter < 1440);
  const lage = m => sonne(new Date(d+m*60000));
  assert(lage(auf-.51).hoehe < -50/60 && lage(auf+.51).hoehe > -50/60);
  assert(lage(mittag-.51).azimut < 180 && lage(mittag+.51).azimut > 180);
  assert(lage(unter-.51).hoehe > -50/60 && lage(unter+.51).hoehe < -50/60);
}
console.log('Aufgang, Sonnenmittag und Untergang an 365 Tagen geprüft.');
