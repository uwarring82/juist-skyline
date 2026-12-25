import { teilbilder } from './teilbilder.js';

const $ = id => document.getElementById(id);
const ort = $('liste'), KEY = 'juist-sortiert';
const fehler = () => { $('speicher').textContent = 'Dieser Browser kann deine Häkchen gerade nicht speichern.'; };
let fertig = new Set();
try { fertig = new Set(JSON.parse(localStorage.getItem(KEY)) || []); } catch { fehler(); }

function speichern() {
  try { localStorage.setItem(KEY, JSON.stringify([...fertig])); } catch { fehler(); }
}
function aktualisieren() {
  let bereit = 0;
  for (const gruppe of ort.children) {
    let anzahl = 0;
    for (const feld of gruppe.querySelectorAll('input:checked')) anzahl += Number(feld.dataset.n);
    gruppe.querySelector('.bereitgelegt').textContent = anzahl;
    bereit += anzahl;
  }
  $('fortschritt').value = bereit;
  $('standtext').textContent = bereit.toLocaleString('de-DE') + ' von ' +
    $('fortschritt').max.toLocaleString('de-DE') + ' Teilen bereit';
  $('leeren').disabled = bereit === 0;
}

async function ladeListe() {
  const { seiten, teile } = await (await fetch('daten/plan.json')).json();
  const abschnitte = new Map();
  seiten.forEach((g, index) => {
    if (!abschnitte.has(g.name)) abschnitte.set(g.name, { blatt: index + 1, von: g.s, summe: 0, n: new Map() });
    const a = abschnitte.get(g.name);
    a.bis = g.s;
    a.summe += g.items.length;
    for (const [id] of g.items) a.n.set(id, (a.n.get(id) || 0) + 1);
  });

  const reihe = (a, b) => teile[a[0]][1].localeCompare(teile[b[0]][1], 'de') ||
    teile[a[0]][0].localeCompare(teile[b[0]][0], 'de', { numeric: true });
  ort.innerHTML = Array.from(abschnitte, ([name, a], index) => {
    const nummer = String(index + 1).padStart(2, '0');
    $('gehezu').add(new Option(nummer + ' · ' + name, 'gruppe-' + nummer));
    return `<section aria-labelledby="gruppe-${nummer}">
      <div class="gruppenkopf">
        <div>
          <h2 tabindex="-1" id="gruppe-${nummer}"><span>${nummer}</span>${name}</h2>
          <p>Schritte ${a.von} bis ${a.bis} · <span class="bereitgelegt">0</span> von ${a.summe} Teilen bereit</p>
        </div>
        <a href="anleitung.html#blatt-${a.blatt}" aria-label="Bauanleitung für ${name} öffnen">Bauen <span aria-hidden="true">→</span></a>
      </div>
      <ul>` + [...a.n].sort(reihe).map(([id, n]) => {
        const [teil, farbe, hex, nr] = teile[id], key = name + '|' + id;
        return `<li><label><input type="checkbox" value="${key}" data-n="${n}"${fertig.has(key) ? ' checked' : ''}>
          <b>${n}×</b><i data-teil="${nr}" style="background:${hex}"></i>
          <span>${teil}<small>${farbe} · Teil ${nr} · Element ${id}</small></span></label></li>`;
      }).join('') + '</ul></section>';
  }).join('');
  $('fortschritt').max = seiten.reduce((n, g) => n + g.items.length, 0);
  $('gehezu').onchange = e => {
    if (!e.target.value) return;
    const ziel = $(e.target.value);
    ziel.focus({ preventScroll: true });
    ziel.scrollIntoView();
    e.target.value = '';
  };
  ort.onchange = e => {
    fertig[e.target.checked ? 'add' : 'delete'](e.target.value);
    speichern();
    aktualisieren();
  };
  $('leeren').onclick = () => {
    if (!confirm('Alle Häkchen in der Sortierliste entfernen?')) return;
    fertig.clear();
    speichern();
    ort.querySelectorAll('input').forEach(i => { i.checked = false; });
    aktualisieren();
  };
  $('sortierstand').hidden = false;
  aktualisieren();
  teilbilder();
}
ladeListe().catch(() => {
  ort.textContent = 'Die Sortierliste konnte nicht geladen werden. Lade die Seite erneut oder nutze die CSV-Datei.';
});
