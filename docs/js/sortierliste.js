const { seiten, teile } = await (await fetch('daten/plan.json')).json();
const ort = document.getElementById('liste'), KEY = 'juist-sortiert';
let fertig = new Set();
try { fertig = new Set(JSON.parse(localStorage.getItem(KEY)) || []); } catch { /* privater Modus */ }
const abschnitte = new Map();
for (const g of seiten) {
  if (!abschnitte.has(g.name)) abschnitte.set(g.name, { von: g.s, bis: g.s, summe: 0, n: new Map() });
  const a = abschnitte.get(g.name);
  a.bis = g.s; a.summe += g.items.length;
  for (const [id] of g.items) a.n.set(id, (a.n.get(id) || 0) + 1);
}
const reihe = (a, b) => teile[a[0]][1].localeCompare(teile[b[0]][1], 'de') || teile[a[0]][0].localeCompare(teile[b[0]][0], 'de', { numeric: true });
ort.innerHTML = Array.from(abschnitte, ([name, a]) => `<h2>${name}</h2><p class="klein">Schritte ${a.von} bis ${a.bis} · ${a.summe} Teile</p><ul>` +
  [...a.n].sort(reihe).map(([id, n]) => {
    const [teil, farbe, hex, nr] = teile[id], key = name + '|' + id;
    return `<li><label><input type="checkbox" value="${key}"${fertig.has(key) ? ' checked' : ''}><b>${n}×</b><i style="background:${hex}"></i><span>${teil}<br><small>${farbe} · Teil ${nr} · Element ${id}</small></span></label></li>`;
  }).join('') + '</ul>').join('');
const sichere = () => { try { localStorage.setItem(KEY, JSON.stringify([...fertig])); } catch { /* privater Modus */ } };
ort.onchange = e => { fertig[e.target.checked ? 'add' : 'delete'](e.target.value); sichere(); };
document.getElementById('leeren').onclick = () => {
  if (!confirm('Alle Häkchen in der Sortierliste entfernen?')) return;
  fertig.clear(); sichere(); ort.querySelectorAll('input').forEach(i => { i.checked = false; });
};
