import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { abgleichen, bestellungLesen, fehlendeCsv } from '../docs/js/bestellung.mjs';

test('CSV mit BOM, CRLF, deutschen Spalten oder Pick-a-Brick-Kopf', () => {
  const soll = new Map([['346028', 24], ['6250216', 13]]);
  assert.deepEqual(bestellungLesen('\ufeff"Elementnummer";"Anzahl"\r\n"346028";24\r\n6250216;13\r\n'), soll);
  assert.deepEqual(bestellungLesen('elementId,quantity\n346028,24\n6250216,13'), soll);
});

test('Fehlerberichte, Zusatzspalten und ungültige Zeilen niemals teilweise anrechnen', () => {
  for (const text of ['', '346028,24', 'elementId,quantity', 'elementId,quantity,error\n346028,24,unavailable',
    'Elementnummer;Anzahl;Fehler\n346028;24;ausverkauft', 'elementId,quantity\n346028,24\n346028,1',
    ...['', 'a,1', '123,0', '123,-1', '123,1.5', '123,1e2', '123,9007199254740992', '123;24',
      '123,24,', '123,', '123,2"', '=1+2,1'].map(z => 'elementId,quantity\n346028,24\n' + z + '\n456,1')]) {
    assert.throws(() => bestellungLesen(text), Error, text);
  }
});

test('Gleiche Gesamtsumme und gleiche Teilenummer gleichen eine falsche Farbe nicht aus', () => {
  const soll = bestellungLesen(readFileSync(new URL('../docs/daten/pick-a-brick.csv', import.meta.url), 'utf8'));
  const ist = new Map(soll);
  assert.equal(ist.get('346028'), 24);
  ist.delete('346028');
  ist.set('6250216', ist.get('6250216') + 24);
  const { fehlt, uebrig, fremd } = abgleichen(soll, ist);
  assert.deepEqual(fehlt, new Map([['346028', 24]]));
  assert.deepEqual(uebrig, new Map([['6250216', 24]]));
  assert.equal(fremd.size, 0);
  assert.equal(fehlendeCsv(fehlt), 'elementId,quantity\r\n346028,24\r\n');
  assert.deepEqual(bestellungLesen(fehlendeCsv(fehlt)), fehlt);
});

test('Teilmenge, unbekanntes Element und exakte Abdeckung', () => {
  const soll = new Map([['346028', 24]]);
  const ist = new Map([['346028', 17], ['9999999', 7]]);
  const { fehlt, uebrig, fremd } = abgleichen(soll, ist);
  assert.deepEqual(fehlt, new Map([['346028', 7]]));
  assert.equal(uebrig.size, 0);
  assert.deepEqual(fremd, new Map([['9999999', 7]]));
  assert.deepEqual(abgleichen(soll, soll), { fehlt: new Map(), uebrig: new Map(), fremd: new Map() });
});
