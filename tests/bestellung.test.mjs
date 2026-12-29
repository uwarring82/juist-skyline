import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { abgleichen, bestellungLesen, fehlendeCsv } from '../docs/js/bestellung.mjs';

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
