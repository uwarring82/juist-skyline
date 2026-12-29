// Unabhängige Prüfung der veröffentlichten Daten in docs/. Bricht bei jedem Fehler mit Code 1 ab.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import * as K from '../docs/js/baukern.js';
const W = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const lies = f => fs.readFileSync(path.join(W, f), 'utf8');
let fehler = 0;
const pruefe = (name, ok, info = '') => { if (!ok) fehler++; console.log((ok ? 'ok     ' : 'FEHLER ') + name + (info !== '' ? ': ' + info : '')); };
const { seiten, teile } = JSON.parse(lies('docs/daten/plan.json')), quelle = JSON.parse(lies('quelle/plan.json')), lagen = JSON.parse(lies('docs/daten/lagen.json'));
const farbcodes = JSON.parse(lies('werkzeuge/skyline/ldrawfarben.json'));
const ldr = [[]];
for (const z of lies('docs/daten/juist.ldr').split(/\r?\n/)) { if (z.startsWith('0 STEP')) ldr.push([]); else if (z.startsWith('1 ')) ldr.at(-1).push(z.trim().split(/\s+/)); }
const alle = seiten.flatMap(g => g.items.map(i => ({ s: g.s, i })));
pruefe('1803 Teile im Plan', alle.length === 1803, alle.length);
pruefe('193 Schritte, lückenlos', JSON.stringify([...new Set(seiten.map(g => g.s))]) === JSON.stringify([...Array(193)].map((_, i) => i + 1)));
pruefe('220 Blätter, 12 Abschnitte', seiten.length === 220 && new Set(seiten.map(g => g.name)).size === 12);
pruefe('Teile je Blatt wie im Original', seiten.every((g, i) => JSON.stringify(g.items) === JSON.stringify(quelle.pages[i].items) && g.s === quelle.pages[i].s && g.n === quelle.pages[i].n));
pruefe('193 Schritte und 1803 Teile im LDraw-Modell', ldr.length === 193 && ldr.flat().length === 1803);
// Teil + Lage beider Datensätze müssen je Schritt als Mengen übereinstimmen
const a = alle.map(({ s, i }, k) => [s, teile[i[0]][3], farbcodes[quelle.parts[i[0]][1]], ...lagen[k]].join(' ')).sort();
const b = ldr.flatMap((st, i) => st.map(f => [i + 1, f.slice(14).join(' ').replace('.dat', ''), Number(f[1]), ...f.slice(2, 14).map(Number)].join(' '))).sort();
pruefe('3D-Lagen und Farben = LDraw-Zeilen, jedes Teil genau einmal', a.length === 1803 && JSON.stringify(a) === JSON.stringify(b));
pruefe('keine doppelte Lage', new Set(a).size === 1803);
const zahl = f => lies('docs/daten/' + f).trim().split(/\r?\n/).slice(1).reduce((s, z) => s + Number(z.slice(z.lastIndexOf(';') + 1)), 0);
pruefe('Sortierliste ergibt 1803', zahl('sortierliste.csv') === 1803);
pruefe('Teileliste ergibt 1803 in 195 Positionen', zahl('teileliste.csv') === 1803 && Object.keys(teile).length === 195);
const formen = JSON.parse(lies('docs/daten/formen.json'));
pruefe('Form für jedes Teil', Object.values(teile).every(t => formen[t[3]]?.[3] > 0));
const seitenHtml = fs.readdirSync(path.join(W, 'docs')).filter(f => f.endsWith('.html'));
pruefe('Neun Seiten', seitenHtml.length === 9);
const MARKE = 'LEGO® ist eine Marke der LEGO Gruppe, die dieses Projekt weder sponsert noch autorisiert oder unterstützt.';
for (const f of seitenHtml) {
  const t = lies('docs/' + f);
  pruefe(f + ': deutsch, Markenhinweis', t.includes('<html lang="de">') && t.includes(MARKE));
  const menue = t.match(/<nav id="seiten".*?<\/nav>/)?.[0] ?? '';
  const ids = [...t.matchAll(/\sid="([^"]+)"/g)].map(m => m[1]);
  pruefe(f + ': gemeinsame Navigation, Licht und eindeutige IDs',
    seitenHtml.every(z => menue.includes('href="' + z + '"')) && menue.includes('href="' + f + '" aria-current=page') &&
    t.includes('href="kueste.css"') && t.includes('src="js/kueste.js"') &&
    ['zeit','licht','stunden','inhalt'].every(id => ids.includes(id)) && new Set(ids).size === ids.length);
  const tot = [...t.matchAll(/(?:href|src)="([^"#:]+?)(?:#[^"]*)?"/g)].map(m => m[1]).filter(z => !fs.existsSync(path.join(W, 'docs', z)));
  pruefe(f + ': interne Verweise', tot.length === 0, tot.join(', '));
}
pruefe('Bauabschnitt steht in der festen Kopfzeile', /<div class="baustand">.*<h1 id="titel">.*<\/div>\n<main/.test(lies('docs/anleitung.html')) && /\.baustand\{position:sticky;top:0/.test(lies('docs/stil.css')));
const zeilen = [...lies('docs/teileliste.html').matchAll(/<tr data-n="([\d ]+)"><td><span>(\d+)<\/span>.*?Element (\d+)<\/small>.*?<a href="([^"]+)" target="_blank" rel="noopener noreferrer"/g)];
const csvZeilen = new Map(lies('docs/daten/teileliste.csv').trim().split(/\r?\n/).slice(1).map(z => [z.split(';')[0], Number(z.slice(z.lastIndexOf(';') + 1))]));
pruefe('Teileliste: 195 Zeilen, 1803 Teile, Mengen wie CSV und je Abschnitt', zeilen.length === 195 && zeilen.reduce((s, z) => s + Number(z[2]), 0) === 1803 && zeilen.every(z => csvZeilen.get(z[3]) === Number(z[2]) && z[1].split(' ').length === 12 && z[1].split(' ').reduce((s, v) => s + Number(v), 0) === Number(z[2])));
const gruppen = [...new Set(seiten.map(g => g.name))];
const jeGruppe = gruppen.map(name => {
  const mengen = new Map();
  for (const seite of seiten.filter(g => g.name === name))
    for (const [id] of seite.items) mengen.set(id, (mengen.get(id) || 0) + 1);
  return mengen;
});
pruefe('Teileliste: jede Elementnummer im richtigen Abschnitt',
  zeilen.every(z => z[1] === jeGruppe.map(m => m.get(z[3]) || 0).join(' ')));
pruefe('Teileliste: Bestell-CSV verlinkt und offline verfügbar',
  lies('docs/teileliste.html').includes('href="daten/pick-a-brick.csv"') && lies('docs/sw.js').includes('"daten/pick-a-brick.csv"'));
pruefe('Teileliste: 195 Links mit passender Elementnummer', new Set(zeilen.map(z => z[3])).size === 195 && zeilen.every(z => z[4] === 'https://www.lego.com/de-de/pick-and-build/pick-a-brick?query=' + z[3]));
const kurz = JSON.parse(lies('docs/daten/kurz.json')), ohne = ['Blaue Grundplatte', 'Unterseite'];
pruefe('Kurztext mit Quelle für jeden Ort-Abschnitt', JSON.stringify([...new Set(seiten.map(g => g.name))].filter(n => !ohne.includes(n)).sort()) === JSON.stringify(Object.keys(kurz).sort()) && Object.values(kurz).every(t => t.includes('<small>(<a href="https://')));
pruefe('Kurztexte: Sprungziele vorhanden', Object.values(kurz).every(t => [...t.matchAll(/href="(\w+\.html)#(\w+)"/g)].length === 2 && [...t.matchAll(/href="(\w+\.html)#(\w+)"/g)].every(m => lies('docs/' + m[1]).includes(`id="${m[2]}"`))));
const tour = lies('docs/sehenswertes.html');
const orte = [...tour.matchAll(/<section id="(\w+)" class="ort">/g)].map(t => t[1]);
pruefe('Rundgang: acht Orte mit Bild, Quelle und Einstieg in die Anleitung', new Set(orte).size === 8 &&
  orte.every(k => tour.includes('data-ort="' + k + '"') && tour.includes('zeitreise.html#' + k + '"')) &&
  tour.match(/class="wissen"/g)?.length === 8 && tour.match(/class="foto"/g)?.length === 8 &&
  tour.match(/anleitung.html#blatt-/g)?.length === 8);
pruefe('Rundgang: alle Fragmente vorhanden', [...tour.matchAll(/href="#([^"]+)"/g)].every(t=>tour.includes('id="' + t[1] + '"')));
const archiv = lies('docs/zeitreise.html'), start = lies('docs/index.html');
pruefe('Orte auf Startseite, im Rundgang und in der Zeitreise stimmen überein',
  orte.every(k => start.includes('href="sehenswertes.html#' + k + '"') &&
    archiv.includes('id="' + k + '" class="ort"') && archiv.includes('href="sehenswertes.html#' + k + '"')));
pruefe('Zeitreise: alle Bildnachweise', JSON.parse(lies('quelle/bilder.json')).every(b =>
  archiv.includes('bilder/historisch/' + b.datei) && archiv.includes(b.seite.replaceAll('&','&amp;'))));
const sw = lies('docs/sw.js');
const offline = JSON.parse(/DATEIEN = (\[.*\]);/.exec(sw)[1]);
pruefe('Offline: alle Seiten, Skripte und Stile', [...seitenHtml,
  ...fs.readdirSync(path.join(W,'docs')).filter(f=>f.endsWith('.css')),
  ...fs.readdirSync(path.join(W,'docs/js')).map(f=>'js/'+f)].every(f=>offline.includes(f)));
pruefe('Service Worker: Dateien vorhanden', offline.every(f => fs.existsSync(path.join(W, 'docs', f))));
const kopie = ['docs/daten/juist.ldr', 'quelle/juist.ldr'].map(f => crypto.createHash('sha256').update(lies(f)).digest('hex'));
pruefe('LDraw-Datei = Quelle', kopie[0] === kopie[1]);
const bau = lies('docs/bauraum.html');
pruefe('Bauraum: Seite und Navigation', seitenHtml.includes('bauraum.html') && seitenHtml.every(f => /href="anleitung.html"[^>]*>Anleitung<\/a><a href="bauraum.html"[^>]*>Bauraum<\/a>/.test(lies('docs/' + f))));
pruefe('Bauraum: Links von Start und Anleitung', ['index', 'anleitung'].every(f => lies('docs/' + f + '.html').replace(/<nav id="seiten".*?<\/nav>/, '').includes('href="bauraum.html"')));
const ids = ['stand', 'titel', 'abschnitt', 'rueckkehr', 'raum', 'raummeldung', 'ablage', 'zeig', 'zurueck', 'vonvorn', 'frage', 'frage-ja', 'frage-nein', 'blick', 'meldung', 'ohne3d'];
pruefe('Bauraum: Vertrags-IDs genau einmal', ids.every(id => bau.split(`id="${id}"`).length === 2) && /id="meldung" role="status"/.test(bau));
pruefe('Bauraum: offline enthalten', ['bauraum.html', 'js/bauraum.js', 'js/baukern.js', 'js/raum.js'].every(f => offline.includes(f)));
let zustand = K.start(), gesetzt = new Set(), doppelt = false, gespeichert = true;
while (!zustand.fertig) {
  const frei = K.offen(zustand, seiten);
  if (!frei.length) { zustand = K.weiter(zustand, seiten); continue; }
  // Absichtlich rückwärts setzen, damit die Reihenfolge innerhalb eines Blatts frei bleibt.
  const item = frei.at(-1), key = zustand.blatt + ':' + item;
  if (gesetzt.has(key)) doppelt = true;
  gesetzt.add(key); zustand = K.setze(zustand, seiten, item);
  gespeichert &&= JSON.stringify(K.lade(K.speichere(zustand, seiten), seiten)) === JSON.stringify(zustand);
  gespeichert &&= JSON.stringify(K.setze(zustand, seiten, item)) === JSON.stringify(zustand);
}
pruefe('Bauraum: alle 1803 Teile genau einmal, Speichern und doppelte Eingaben', gesetzt.size === 1803 && !doppelt && gespeichert);
let schritte = 0;
while ((zustand.blatt || zustand.gesetzt.length) && schritte < 1804) { zustand = K.zurueck(zustand, seiten); schritte++; }
pruefe('Bauraum: 1803-mal Zurück ergibt leeren Anfang', schritte === 1803 && JSON.stringify(zustand) === JSON.stringify(K.start()));
const kaputt = [null, [], {}, { ...K.start(), v: 2 }, { ...K.start(), blatt: -1 }, { ...K.start(), blatt: 220 }, { ...K.start(), blatt: .5 },
  { ...K.start(), gesetzt: [0, 0] }, { ...K.start(), gesetzt: [-1] }, { ...K.start(), gesetzt: [999] }, { ...K.start(), gesetzt: ['0'] },
  { ...K.start(), gesetzt: null }, { ...K.start(), fertig: true }, { ...K.start(), fertig: 0 }, { ...K.start(), fremd: true }];
pruefe('Bauraum: beschädigte und fremde Speicherstände abgewiesen', kaputt.every(z => !K.gueltig(z, seiten) && JSON.stringify(K.lade(JSON.stringify(z), seiten)) === JSON.stringify(K.start())) && JSON.stringify(K.lade('{', seiten)) === JSON.stringify(K.start()));
pruefe('Bauraum: Sprung und austauschbare Teile', seiten.every((g, blatt) => {
  const z = K.springe(blatt, seiten), id = g.items[0][0], frei = K.offen(z, seiten, id), neu = K.setze(z, seiten, frei.at(-1));
  return z.blatt === blatt && !z.gesetzt.length && K.offen(neu, seiten, id).length === frei.length - 1;
}));
process.exit(fehler ? 1 : 0);
