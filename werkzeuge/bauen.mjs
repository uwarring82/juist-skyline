// Erzeugt docs/daten/ und docs/sw.js aus quelle/plan.json und quelle/juist.ldr.
//   node werkzeuge/bauen.mjs                          Plan, Lagen, Listen, Service Worker
//   node werkzeuge/bauen.mjs --bibliothek <ordner>    zusätzlich die Teileformen (LDraw-Bündel mit index.json)
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const wurzel = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const docs = path.join(wurzel, 'docs');
const lies = p => fs.readFileSync(path.join(wurzel, p), 'utf8');
const schreib = (p, t) => fs.writeFileSync(path.join(docs, p), t);

const ABSCHNITTE = {
  'Blue base': 'Blaue Grundplatte', 'Underside': 'Unterseite', 'Landscape': 'Landschaft', 'JUIST': 'Schriftzug JUIST',
  'Domäne Bill': 'Domäne Bill', 'Terminal': 'Flughafengebäude', 'Plane': 'Flugzeug', 'Ferry': 'Fähre',
  'Memmertfeuer': 'Memmertfeuer', 'Seezeichen': 'Seezeichen', 'Wasserturm': 'Wasserturm', 'Kurhaus': 'Kurhaus',
};
const FARBEN = {
  'Black': 'Schwarz', 'Blue': 'Blau', 'Dark Azure': 'Dunkles Azurblau', 'Dark Blue': 'Dunkelblau',
  'Dark Bluish Grey': 'Dunkelgrau', 'Dark Green': 'Dunkelgrün', 'Dark Red': 'Dunkelrot', 'Dark Tan': 'Dunkelbeige',
  'Green': 'Grün', 'Light Bluish Grey': 'Hellgrau', 'Medium Azure': 'Mittleres Azurblau', 'Red': 'Rot',
  'Reddish Brown': 'Rotbraun', 'Sand Blue': 'Sandblau', 'Sand Green': 'Sandgrün', 'Tan': 'Beige',
  'Trans Clear': 'Transparent', 'White': 'Weiß', 'Yellow': 'Gelb',
};
const LDRAWFARBE = JSON.parse(lies('werkzeuge/skyline/ldrawfarben.json'));
const SONDERNAMEN = {
  'Brick 1 × 1 Round with Hollow Stud': 'Rundstein 1 × 1, hohle Noppe',
  'Brick 1 × 1 × 0.667 with Curved Top': 'Stein 1 × 1 × ⅔, oben gerundet',
  'Cone 1 × 1 with Stop': 'Kegel 1 × 1',
  'Dish 2 × 2 Inverted': 'Schirm 2 × 2',
  'Dome 4 × 4 Smooth': 'Kuppel 4 × 4, glatt',
  'Plate 1 × 1 Round': 'Rundplatte 1 × 1',
  'Plate 16 × 16 with Underside Ribs': 'Platte 16 × 16, unten verrippt',
  'Plate 2 × 2 Round with 1 Centre Stud': 'Rundplatte 2 × 2, eine Noppe in der Mitte',
  'Plate 2 × 2 with Groove with 1 Centre Stud': 'Platte 2 × 2, eine Noppe in der Mitte',
  'Plate 4 × 4 Round with Hole and Snapstud': 'Rundplatte 4 × 4 mit Loch',
  'Slope Brick 31 1 × 1 × 0.667': 'Dachstein 31°, 1 × 1 × ⅔',
  'Slope Brick 31 1 × 2 × 0.667': 'Dachstein 31°, 1 × 2 × ⅔',
  'Slope Brick 45 2 × 2': 'Dachstein 45°, 2 × 2',
  'Tile 1 × 1 Round with Pin and Pin Hole': 'Rundfliese 1 × 1 mit Stift',
  'Tile 1 × 2 Grille with Groove': 'Gitterfliese 1 × 2',
};
function teilname(name) {
  if (SONDERNAMEN[name]) return SONDERNAMEN[name];
  const m = /^(Brick|Plate|Tile) (\d+ × \d+)( with Groove)?$/.exec(name);
  if (!m) throw new Error('Keine Übersetzung für ' + name);
  return { Brick: 'Stein', Plate: 'Platte', Tile: 'Fliese' }[m[1]] + ' ' + m[2];
}
const muss = (tabelle, k) => { if (!(k in tabelle)) throw new Error('Keine Übersetzung für ' + k); return tabelle[k]; };

// --- Plan übersetzen
const plan = JSON.parse(lies('quelle/plan.json'));
const teile = {};
for (const [id, [name, farbe, hex, nr]] of Object.entries(plan.parts)) teile[id] = [teilname(name), muss(FARBEN, farbe), hex, nr];
const seiten = plan.pages.map(g => ({ ...g, name: muss(ABSCHNITTE, g.name) }));

// --- Jedes Planteil genau einer LDraw-Zeile desselben Schritts zuordnen
const schritte = [[]];
for (const zeile of lies('quelle/juist.ldr').split(/\r?\n/)) {
  if (zeile.startsWith('0 STEP')) schritte.push([]);
  else if (zeile.startsWith('1 ')) {
    const f = zeile.trim().split(/\s+/);
    schritte.at(-1).push({ farbe: +f[1], lage: f.slice(2, 14).map(Number), nr: f.slice(14).join(' ').replace(/\.dat$/, ''), frei: true });
  }
}
// Bei diesen Teilen liegt der LDraw-Ursprung tiefer als die im Plan genannte Oberkante (in Plattenhöhen)
const TIEFER = { 20482: 1, 49307: 2, 54200: 1.95, 85984: 1.95, 86500: 5 };
// Teil 3039: Ursprung eine halbe Noppe neben der Mitte, entlang der eigenen z-Achse
const VERSATZ = { 3039: 0.5 };
const lagen = [];
let groessteAbweichung = 0;
for (const g of plan.pages) for (const [id, x, r, w, h, oben] of g.items) {
  const [, farbe, , nr] = plan.parts[id];
  let bester = null, abstand = Infinity;
  for (const z of schritte[g.s - 1]) {
    if (!z.frei || z.nr !== nr || z.farbe !== LDRAWFARBE[farbe]) continue;
    const v = VERSATZ[nr] || 0;
    const d = Math.hypot(z.lage[0] / 20 + 1 - v * z.lage[5] - x - w / 2, z.lage[2] / 20 + 3 - v * z.lage[11] - r - h / 2, -z.lage[1] / 8 + (TIEFER[nr] || 0) - oben);
    if (d < abstand) { abstand = d; bester = z; }
  }
  if (!bester) throw new Error(`Schritt ${g.s}: keine LDraw-Zeile für ${id}`);
  bester.frei = false;
  groessteAbweichung = Math.max(groessteAbweichung, abstand);
  lagen.push(bester.lage);
}
const rest = schritte.flat().filter(z => z.frei).length;
if (rest) throw new Error(rest + ' LDraw-Zeilen ohne Planteil');
if (groessteAbweichung > 0.1) throw new Error('Zuordnung unsicher, Abweichung ' + groessteAbweichung);
console.log(`Zugeordnet: ${lagen.length} Teile, größte Abweichung ${groessteAbweichung.toFixed(2)} Noppen`);
schreib('daten/plan.json', JSON.stringify({ seiten, teile }));
schreib('daten/lagen.json', JSON.stringify(lagen));

// --- Sortierliste (je Abschnitt) und Teileliste (gesamt)
const csv = zeilen => '\ufeff' + zeilen.map(z => z.map(v => /[;"\n]/.test(v) ? '"' + String(v).replaceAll('"', '""') + '"' : v).join(';')).join('\r\n') + '\r\n';
const jeAbschnitt = new Map();
for (const g of seiten) {
  if (!jeAbschnitt.has(g.name)) jeAbschnitt.set(g.name, { von: g.s, bis: g.s, n: new Map() });
  const a = jeAbschnitt.get(g.name);
  a.bis = g.s;
  for (const [id] of g.items) a.n.set(id, (a.n.get(id) || 0) + 1);
}
const ordnung = (a, b) => teile[a[0]][1].localeCompare(teile[b[0]][1], 'de') || teile[a[0]][0].localeCompare(teile[b[0]][0], 'de', { numeric: true });
const sortier = [['Abschnitt', 'Erster Schritt', 'Letzter Schritt', 'Elementnummer', 'Teil', 'Farbe', 'Bezeichnung', 'Anzahl']];
for (const [name, a] of jeAbschnitt) for (const [id, n] of [...a.n].sort(ordnung)) sortier.push([name, a.von, a.bis, id, teile[id][3], teile[id][1], teile[id][0], n]);
schreib('daten/sortierliste.csv', csv(sortier));
const gesamt = new Map();
for (const g of seiten) for (const [id] of g.items) gesamt.set(id, (gesamt.get(id) || 0) + 1);
schreib('daten/teileliste.csv', csv([['Elementnummer', 'Teil', 'Farbe', 'Bezeichnung', 'Anzahl'], ...[...gesamt].sort(ordnung).map(([id, n]) => [id, teile[id][3], teile[id][1], teile[id][0], n])]));

// Eigene maschinenlesbare Bestellliste, unabhängig von Such- und Abschnittsfiltern.
if (gesamt.size > 200 || [...gesamt.values()].some(n => n > 999))
  throw new Error('Bestellung aufteilen (max. 200 Sorten, je 999 Stück)');
schreib('daten/pick-a-brick.csv', 'elementId,quantity\n' +
  [...gesamt.keys()].sort().map(id => `${id},${gesamt.get(id)}\n`).join(''));

// --- Seite teileliste.html: eine Zeile je Element, data-n = Anzahl je Bauabschnitt
const h = t => String(t).replace(/[&<>"]/g, z => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[z]);
const namen = [...jeAbschnitt.keys()];
const zeilen = [...gesamt].sort(ordnung).map(([id, n]) => {
  const [name, farbe, hex, nr] = teile[id], je = namen.map(a => jeAbschnitt.get(a).n.get(id) || 0).join(' ');
  return `<tr data-n="${je}"><td><span>${n}</span>×</td><td><i style="background:${hex}"></i>${h(name)}<small>${h(farbe)} · Teil ${nr} · Element ${id}</small></td><td><a href="https://www.lego.com/de-de/pick-and-build/pick-a-brick?query=${id}" target="_blank" rel="noopener noreferrer" aria-label="Element ${id} bei Pick a Brick suchen, neuer Tab">Suchen</a></td></tr>`;
}).join('\n');
const seite = path.join(docs, 'teileliste.html');
fs.writeFileSync(seite, fs.readFileSync(seite, 'utf8').replace('<!--ABSCHNITTE-->', () => namen.map((a, k) => `<option value="${k}">${h(a)}</option>`).join('')).replace('<!--ZEILEN-->', () => zeilen));

// --- Teileformen: Eckpunkte in 1/100 LDraw-Einheit, Dreiecke indiziert
const i = process.argv.indexOf('--bibliothek');
if (i > 0) {
  const bib = process.argv[i + 1];
  const { teilflaechen } = await import('./ldraw.mjs');
  const flaechen = teilflaechen(bib);
  const stuecke = [], formen = {};
  let ort = 0;
  for (const nr of [...new Set(Object.values(teile).map(t => t[3]))].sort()) {
    const punkte = [], schluessel = new Map(), index = [];
    for (const d of flaechen(nr + '.dat')) {
      const drei = [0, 3, 6].map(k => {
        const p = d.slice(k, k + 3).map(v => Math.round(v * 100));
        if (p.some(v => Math.abs(v) > 32767)) throw new Error('Zu groß: ' + nr);
        const s = p.join();
        if (!schluessel.has(s)) { schluessel.set(s, punkte.length / 3); punkte.push(...p); }
        return schluessel.get(s);
      });
      if (new Set(drei).size === 3) index.push(...drei);
    }
    if (punkte.length / 3 > 65535) throw new Error('Zu viele Punkte: ' + nr);
    const a = Buffer.from(Int16Array.from(punkte).buffer), b = Buffer.from(Uint16Array.from(index).buffer);
    formen[nr] = [ort, punkte.length, ort + a.length, index.length];
    stuecke.push(a, b);
    ort += a.length + b.length;
  }
  fs.writeFileSync(path.join(docs, 'daten/formen.bin'), Buffer.concat(stuecke));
  schreib('daten/formen.json', JSON.stringify(formen));
  console.log(`Formen: ${Object.keys(formen).length}, ${(ort / 1e6).toFixed(2)} MB`);
}

// --- Service Worker mit Prüfsumme über alle Dateien
const dateien = fs.readdirSync(docs, { recursive: true, withFileTypes: true }).filter(e => e.isFile())
  .map(e => path.relative(docs, path.join(e.parentPath, e.name)).split(path.sep).join('/'))
  .filter(f => f !== 'sw.js' && !path.basename(f).startsWith('.')).sort();
// Historische Fotos werden erst beim Ansehen gespeichert, damit die Anleitung schnell offline bereit ist.
const vorab = dateien.filter(f => !f.startsWith('bilder/historisch/'));
const summe = crypto.createHash('sha256').update(lies('werkzeuge/sw.vorlage.js'));
for (const f of dateien) summe.update(f).update(fs.readFileSync(path.join(docs, f)));
const version = summe.digest('hex').slice(0, 12);
schreib('sw.js', lies('werkzeuge/sw.vorlage.js').replace('__VERSION__', version).replace('__DATEIEN__', JSON.stringify(['./', ...vorab])));
console.log(`Service Worker ${version}: ${vorab.length} Dateien vorab`);
