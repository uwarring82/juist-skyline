import { teilbilder } from './teilbilder.js';
import { abgleichen, bestellungLesen, fehlendeCsv } from './bestellung.mjs';

// Die vollständige Tabelle funktioniert auch ohne JavaScript.
const $ = id => document.getElementById(id);
const suche = $('suche'), filter = $('filter');
const normal = text => text.toLowerCase().replaceAll('ß', 'ss').replaceAll('ä', 'ae')
  .replaceAll('ö', 'oe').replaceAll('ü', 'ue').replace(/\s*[x×]\s*/g, 'x');
const zeilen = [...$('zeilen').rows].map(z => {
  const feld = z.cells[1], info = feld.querySelector('small').textContent;
  feld.querySelector('i').dataset.teil = info.match(/Teil (\w+)/)?.[1];
  const name = feld.textContent.replace(info, '');
  return { z, anzahl: z.querySelector('span'), je: z.dataset.n.split(' ').map(Number),
    id: info.match(/Element (\d+)$/)[1], titel: name + ' · ' + info.split(' · ')[0],
    text: normal(name + ' ' + info) };
});
function aktualisieren(ereignis) {
  const begriffe = normal(suche.value.trim()).split(/\s+/);
  let teile = 0, sorten = 0;
  for (const { z, anzahl, je, text } of zeilen) {
    const n = filter.value === '' ? je.reduce((a, b) => a + b, 0) : je[filter.value];
    // „1 × 1“ darf nicht auch „1 × 10“ oder „1 × 12“ treffen.
    z.hidden = !n || !begriffe.every(wort => /^\d+x\d+$/.test(wort)
      ? text.match(/\d+x\d+/g)?.includes(wort) : text.includes(wort));
    if (!z.hidden) {
      anzahl.textContent = n;
      teile += n;
      sorten++;
    }
  }
  $('summe').textContent = teile.toLocaleString('de-DE') + (teile === 1 ? ' Teil' : ' Teile') +
    ' in ' + sorten + (sorten === 1 ? ' Sorte' : ' Sorten');
  $('leer').hidden = sorten > 0;
  $('zuruecksetzen').hidden = !suche.value && !filter.value;
  // Die Suche bleibt beim Scrollen sichtbar. Bei einer neuen Suche die ersten Treffer zeigen.
  const treffer = $('summe').parentElement;
  if (ereignis && treffer.getBoundingClientRect().top < 0) treffer.scrollIntoView();
}
$('zuruecksetzen').onclick = () => {
  filter.value = suche.value = '';
  aktualisieren();
  suche.focus();
};
suche.oninput = filter.onchange = aktualisieren;
$('suchfelder').hidden = false;
aktualisieren();
teilbilder();

// Ganze Stückliste aus allen Abschnitten. Die Suche verändert nur die sichtbaren Mengen.
const soll = new Map(zeilen.map(({ id, je }) => [id, je.reduce((a, b) => a + b, 0)]));
const titel = new Map(zeilen.map(z => [z.id, z.titel]));
const datei = $('datei'), eingabe = $('eingabe'), ergebnis = $('ergebnis');
const download = $('fehlteile'), ausgabe = $('abweichungen'), vergleichen = $('vergleichen');
function leeren() {
  vergleichen.disabled = false;
  ergebnis.textContent = '';
  ausgabe.replaceChildren();
  if (download.href) URL.revokeObjectURL(download.href);
  download.removeAttribute('href');
  download.hidden = true;
}
function verwerfen() {
  leeren();
  datei.value = eingabe.value = '';
}
function gruppe(name, mengen, ist) {
  if (!mengen.size) return;
  const kopf = document.createElement('h2'), liste = document.createElement('ul');
  kopf.textContent = name;
  for (const [id, n] of mengen) {
    const eintrag = document.createElement('li'), detail = document.createElement('small');
    eintrag.textContent = `${n} × ${titel.get(id) ?? 'Element ' + id}`;
    if (soll.has(id)) {
      detail.textContent = `Element ${id} · ${soll.get(id)} benötigt · ${ist.get(id) ?? 0} erfasst`;
      eintrag.append(detail);
    }
    liste.append(eintrag);
  }
  ausgabe.append(kopf, liste);
}
datei.onchange = async () => {
  leeren();
  eingabe.value = '';
  const quelle = datei.files[0];
  if (!quelle) return;
  vergleichen.disabled = true;
  try {
    const text = await quelle.text();
    if (quelle === datei.files[0]) eingabe.value = text;
  } catch {
    if (quelle === datei.files[0]) ergebnis.textContent = 'Datei konnte nicht gelesen werden.';
  } finally {
    if (quelle === datei.files[0]) vergleichen.disabled = false;
  }
};
eingabe.oninput = () => { leeren(); datei.value = ''; };
$('verwerfen').onclick = verwerfen;
window.addEventListener('pagehide', verwerfen);
vergleichen.onclick = () => {
  leeren();
  let ist;
  try { ist = bestellungLesen(eingabe.value); }
  catch (fehler) { ergebnis.textContent = fehler.message; return; }
  const { fehlt, uebrig, fremd } = abgleichen(soll, ist);
  const n = [...fehlt.values()].reduce((a, b) => a + b, 0);
  ergebnis.textContent = (n === 1 ? 'Ein Teil fehlt.' : n ? `${n} Teile fehlen.` : 'Alle benötigten Teile sind erfasst.') +
    (uebrig.size || fremd.size ? ' Bitte prüfe auch die zusätzlichen Mengen.' : '');
  if (n) {
    download.href = URL.createObjectURL(new Blob([fehlendeCsv(fehlt)], { type: 'text/csv;charset=utf-8' }));
    download.hidden = false;
  }
  gruppe('Fehlteile', fehlt, ist);
  gruppe('Überschuss', uebrig, ist);
  gruppe('Nicht im Modell', fremd, ist);
};
$('abgleich').hidden = false;
