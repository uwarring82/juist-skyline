// Filter nach Bauabschnitt; ohne JavaScript bleibt die ganze Liste sichtbar
const filter = document.getElementById('filter'), zeilen = [...document.querySelectorAll('#zeilen tr')];
filter.onchange = () => {
  let teile = 0, sorten = 0;
  for (const z of zeilen) {
    const je = z.dataset.n.split(' ').map(Number), n = filter.value === '' ? je.reduce((a, b) => a + b, 0) : je[filter.value];
    z.hidden = !n;
    z.querySelector('span').textContent = n;
    if (n) { teile += n; sorten++; }
  }
  document.getElementById('summe').textContent = `${teile.toLocaleString('de-DE')} Teile in ${sorten} Sorten`;
};
filter.value = '';
