// Bewusst nur zwei numerische Spalten. Keine Zusatzspalten (z. B. Fehlerberichte),
// Tausendertrennzeichen oder mehrzeiligen Felder als Bestellpositionen deuten.
export function bestellungLesen(text) {
  const zeilen = text.trim().split(/\r\n?|\n/);
  const trenner = zeilen[0].includes(';') ? ';' : ',';
  const felder = z => z.split(trenner).map(f => f.trim().replace(/^"([^"]*)"$/, '$1'));
  const kopf = felder(zeilen[0]).join(',').toLowerCase();
  if (!['elementid,quantity', 'elementnummer,anzahl'].includes(kopf)) {
    throw new Error('Die Kopfzeile muss genau elementId,quantity oder Elementnummer;Anzahl enthalten.');
  }
  if (zeilen.length === 1) throw new Error('Unter der Kopfzeile fehlen die Mengen.');
  const ist = new Map();
  for (let i = 1; i < zeilen.length; i++) {
    const werte = felder(zeilen[i]);
    if (werte.length !== 2 || !werte.every(w => /^[1-9]\d*$/.test(w) && Number.isSafeInteger(Number(w)))) {
      throw new Error(`Zeile ${i + 1} muss eine Elementnummer und eine positive ganze Anzahl enthalten.`);
    }
    const [id, n] = werte;
    if (ist.has(id)) throw new Error(`Zeile ${i + 1} wiederholt Element ${id}. Bitte Mengen je Element zusammenfassen.`);
    ist.set(id, Number(n));
  }
  return ist;
}

export function abgleichen(soll, ist) {
  const fehlt = new Map(), uebrig = new Map(), fremd = new Map();
  for (const [id, n] of soll) {
    const delta = n - (ist.get(id) ?? 0);
    if (delta > 0) fehlt.set(id, delta);
    if (delta < 0) uebrig.set(id, -delta);
  }
  for (const [id, n] of ist) if (!soll.has(id)) fremd.set(id, n);
  return { fehlt, uebrig, fremd };
}

export function fehlendeCsv(fehlt) {
  return 'elementId,quantity\r\n' + Array.from(fehlt, ([id, n]) => `${id},${n}\r\n`).join('');
}
