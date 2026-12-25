import { teilbilder } from './teilbilder.js';

// Die vollständige Tabelle funktioniert auch ohne JavaScript.
const $ = id => document.getElementById(id);
const suche = $('suche'), filter = $('filter');
const normal = text => text.toLowerCase().replaceAll('ß', 'ss').replaceAll('ä', 'ae')
  .replaceAll('ö', 'oe').replaceAll('ü', 'ue').replace(/\s*[x×]\s*/g, 'x');
const zeilen = [...$('zeilen').rows].map(z => {
  const feld = z.cells[1], info = feld.querySelector('small').textContent;
  feld.querySelector('i').dataset.teil = info.match(/Teil (\w+)/)?.[1];
  return { z, anzahl: z.querySelector('span'), je: z.dataset.n.split(' ').map(Number),
    text: normal(feld.textContent.replace(info, '') + ' ' + info) };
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
