const $ = id => document.getElementById(id);
async function lade(pfad) {
  const antwort = await fetch(pfad);
  if (!antwort.ok) throw new Error(pfad + ' · HTTP ' + antwort.status);
  return antwort.json();
}
// Für den Aufbau genügt der Bauplan. Kurztexte dürfen später eintreffen.
let kurz = {};
const texte = lade('daten/kurz.json').catch(() => ({}));
const { seiten, teile } = await lade('daten/plan.json').catch(fehler => {
  $('stand').textContent = 'Bauplan nicht verfügbar';
  $('hinweis').textContent = 'Prüfe deine Internetverbindung und lade die Seite erneut. Dein letzter Schritt bleibt auf diesem Gerät gespeichert.';
  throw fehler;
});
let kurzOffen = '';
const SCHRITTE = seiten[seiten.length - 1].s;
const anfang = new Map();
seiten.forEach((g, i) => { if (!anfang.has(g.name)) anfang.set(g.name, i); });
$('abschnitt').innerHTML = Array.from(anfang, ([name, i]) => `<option value="${i}">${seiten[i].s} · ${name}</option>`).join('');
$('regler').max = seiten.length;

const TIPPS = {
  'Landschaft': 'Arbeite von den markierten Feldern nach außen. Ein Stein ist so hoch wie drei Platten. Vergleiche mit der Teileliste, bevor du eine Lage überbaust.',
  'Schriftzug JUIST': 'Schrift und Hintergrund bestehen aus glatten Fliesen. Die Hafenseite zeigt zu dir.',
  'Domäne Bill': 'Baue das Gasthaus und den niedrigeren Seitenflügel. Die Pfeile auf den roten Dachsteinen zeigen bergab.',
  'Flughafengebäude': 'Setze den Kontrollraum auf das Gebäude, dann das rote Leuchtfeuer obendrauf.',
  'Flugzeug': 'Befestige beide Räder auf den freien Noppen der Landebahn. Die breite weiße Platte unter dem Flügel sitzt auf zwei Noppen des Rumpfs.',
  'Fähre': 'Der rote Teil zeigt zur Insel. Der dunkelblaue Rumpf sitzt direkt rechts neben dem T des Schriftzugs JUIST.',
  'Memmertfeuer': 'Der runde Schaft sitzt mittig auf der Platte mit der einzelnen Noppe. Drücke senkrecht und stütze den Schaft mit einem Finger.',
  'Seezeichen': 'Baue zuerst die schwarze Plattform. Achte darauf, dass die weißen Querbalken gerade sitzen. Die mittleren Steine verbinden den hinteren Pfosten mit der Vorderseite.',
  'Wasserturm': 'Beginne auf der Düne. Wechsle bei den Steinen 1 × 3 die Richtung von Lage zu Lage. Der sandgrüne Rand hält die Ecksäulen zusammen.',
  'Kurhaus': 'Baue direkt auf der Promenade. Prüfe Farbe und Höhe jedes Fensterbands, bevor du die nächste Lage aufsetzt.',
};
const ORTE = {
  'Schriftzug JUIST': 'name', 'Domäne Bill': 'bill', 'Flughafengebäude': 'flugplatz', 'Flugzeug': 'flugplatz', 'Fähre': 'hafen',
  'Memmertfeuer': 'memmertfeuer', 'Seezeichen': 'seezeichen', 'Wasserturm': 'wasserturm', 'Kurhaus': 'kurhaus',
};
function hinweis(g, i) {
  if (g.roof) return g.n === 0
    ? 'Lege diese untere Platte beiseite. Sie hängt an den nächsten Teilen. Mit „Weiter“ siehst du, wie sie verbunden wird.'
    : 'Stecke die markierten Teile auf die beiseitegelegte Platte. Setze dann die ganze Gruppe als ein Stück auf das Hotel.';
  if (g.name === 'Unterseite') return seiten[i + 1].name !== 'Unterseite'
    ? 'Setze die letzten Platten ein. Drehe die Grundplatte dann gut gestützt wieder um. Der Hafen zeigt danach zu dir.'
    : 'Wende die blaue Grundplatte einmal zwischen zwei Brettern. Die Domäne Bill bleibt links, der Hafen zeigt von dir weg. Drücke die Platten mit den Noppen nach unten in die blaue Grundplatte.';
  if (g.name === 'Blaue Grundplatte') return g.items[0][5] === 2
    ? 'Lege die unteren blauen Platten auf ein ebenes Brett. Sie bleiben lose, bis die obere Lage kommt.'
    : 'Drücke diese blauen Platten über die Fugen der unteren Lage. So wird der Abschnitt fest verbunden.';
  if (g.s === SCHRITTE) return 'Setze die durchsichtige Kuppel auf ihren runden Sockel. Prüfe noch einmal Flugzeug und Laterne. Trage die Insel dann auf dem Brett, mit beiden Händen darunter.';
  return TIPPS[g.name];
}

// --- Zustand; das zuletzt offene Blatt bleibt gespeichert
const merke = (k, v) => { try { localStorage.setItem('juist-' + k, v); } catch { /* privater Modus */ } };
const erinnere = k => { try { return localStorage.getItem('juist-' + k); } catch { return null; } };
const grenze = i => Math.min(seiten.length - 1, Math.max(0, Math.trunc(i) || 0));
const ausAdresse = () => { const m = /^#blatt-(\d+)$/.exec(location.hash); return m ? grenze(m[1] - 1) : null; };
let blatt = ausAdresse() ?? grenze(+erinnere('blatt')), gewaehlt = '', ganz = false, echt = false;
let art = erinnere('ansicht') === '3d' ? '3d' : 'plan', raum = null, raumLaedt = null;

// --- Draufsicht (x nach rechts, Reihe r von der Hafenseite aus)
const rechteck = (x, y, w, h, rest) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" ${rest}/>`;
const zahl = (x, y, v, g) => `<text x="${x}" y="${y}" font-size="${g}" fill="#4a6374" text-anchor="middle" dominant-baseline="central">${v}</text>`;
function stueck([id, x, r, w, h, , noppen, pfeil], neu, unten) {
  const [name, , farbe, nr] = teile[id], y = unten ? r : 29 - r - h;
  const rund = /^(Rund|Kuppel|Schirm|Kegel)/.test(name), hell = neu && (!gewaehlt || id === gewaehlt);
  const rand = hell ? '#ee8000' : neu ? '#637887' : '#90a4ae';
  let s = `<g transform="translate(${x} ${y})" opacity="${neu && !hell ? .37 : 1}">`;
  s += rechteck(.028, .028, w - .056, h - .056, `fill="${neu ? farbe : '#e5ecef'}" stroke="${rand}" stroke-width="${hell ? .092 : .035}" rx="${rund ? w / 2 : .06}"`);
  if (!unten) {
    for (const [u, v] of noppen) s += `<circle cx="${u}" cy="${h - v}" r=".27" stroke="${neu ? '#405668' : '#9aafb9'}" stroke-width=".023" fill="white" fill-opacity="${neu ? .31 : .51}"/>`;
    if (pfeil.length) s += `<path d="M-.29 0H.28 M.025 -.21L.28 0L.025 .21" transform="translate(${w / 2} ${h / 2}) rotate(${Math.atan2(-pfeil[1], pfeil[0]) * 180 / Math.PI})" stroke="${hell ? 'white' : '#697e8b'}" stroke-width=".081" fill="none"/>`;
    if (nr === '2412b') for (const j of [.29, .5, .71]) s += `<path d="M.12 ${j}H1.88" stroke="#fff" stroke-width=".07"/>`;
  }
  return s + '</g>';
}
// Schon beim ersten losen Stein zeigt der Umriss, wo er später auf der Insel liegt.
const grundriss = seiten.filter(g => g.name === 'Blaue Grundplatte').flatMap(g => g.items)
  .map(([, x, r, w, h]) => rechteck(x, 29 - r - h, w, h, 'fill="#dbe3e7"')).join('');

function zeichnePlan(g, unten) {
  const fokus = g.items.filter(p => !gewaehlt || p[0] === gewaehlt);
  let x0 = Math.max(0, Math.floor(Math.min(...fokus.map(p => p[1]))) - 3), x1 = Math.min(98, Math.ceil(Math.max(...fokus.map(p => p[1] + p[3]))) + 3);
  let r0 = Math.max(0, Math.floor(Math.min(...fokus.map(p => p[2]))) - 2), r1 = Math.min(29, Math.ceil(Math.max(...fokus.map(p => p[2] + p[4]))) + 2);
  const nachHoehe = (a, b) => unten ? b[5] - a[5] : a[5] - b[5];
  const frueher = seiten.slice(0, blatt).flatMap(e => e.items).sort(nachHoehe);

  // Kleine Karte: immer das ganze Modell in seinem jetzigen Zustand
  let karte = g.name === 'Blaue Grundplatte' ? grundriss : '';
  for (const [liste, neu] of [[frueher, false], [g.items, true]]) for (const [id, x, r, w, h] of liste) {
    karte += rechteck(x, unten ? r : 29 - r - h, w, h, `fill="${neu ? '#ee8000' : teile[id][2]}"${neu ? '' : ' opacity=".8"'}`);
  }
  $('karte').innerHTML = karte + rechteck(x0, unten ? r0 : 29 - r1, x1 - x0, r1 - r0, 'fill="none" stroke="#ee8000" stroke-width=".6"');

  if (art === '3d') return;
  if (ganz) { x0 = 0; x1 = 98; r0 = 0; r1 = 29; }
  const y0 = unten ? r0 : 29 - r1, y1 = unten ? r1 : 29 - r0;
  const takt = ganz ? 5 : x1 - x0 > 25 ? 2 : 1, gr = ganz ? 1.21 : takt === 2 ? .71 : .47;
  let s = '', gitter = '';
  for (let x = x0; x <= x1; x++) { gitter += `M${x} ${y0}V${y1}`; if (x < x1 && (x + 1) % takt === 0) s += zahl(x + .5, y0 - gr, x + 1, gr); }
  for (let y = y0; y <= y1; y++) { gitter += `M${x0} ${y}H${x1}`; const reihe = unten ? y + 1 : 29 - y; if (y < y1 && reihe % takt === 0) s += zahl(x0 - gr * 1.6, y + .5, reihe, gr); }
  s += `<path d="${gitter}" stroke="#d7e1e6" stroke-width=".025" fill="none"/><clipPath id="schnitt">${rechteck(x0, y0, x1 - x0, y1 - y0, '')}</clipPath><g clip-path="url(#schnitt)">`;
  for (const p of frueher) if (p[1] < x1 && p[1] + p[3] > x0 && p[2] < r1 && p[2] + p[4] > r0) s += stueck(p, false, unten);
  for (const p of g.items) s += stueck(p, true, unten);
  $('detail').setAttribute('viewBox', [x0 - gr * 3, y0 - gr * 2, x1 - x0 + gr * 3.5, y1 - y0 + gr * 2.6].join(' '));
  $('detail').innerHTML = s + '</g>';
}

// --- 3D wird erst beim ersten Gebrauch geladen; scheitert es, bleibt die Draufsicht
function holeRaum() {
  return raumLaedt ??= (async () => {
    try {
      $('raumfehler').hidden = true;
      const { baueRaum } = await import('./raum.js');
      raum = await baueRaum($('raum'), seiten, teile);
      $('raummeldung').hidden = true;
      zeige();
    } catch (fehler) {
      console.error(fehler);
      raumLaedt = null;
      if (art === '3d') {
        $('raumfehler').hidden = false;
        wechsle('plan');
      }
    }
  })();
}

function zeige() {
  const g = seiten[blatt], unten = g.name === 'Unterseite', ist3d = art === '3d';
  $('abschnitt').value = anfang.get(g.name);
  $('regler').value = blatt + 1;
  $('zurueck').disabled = blatt === 0;
  $('weiter').disabled = blatt === seiten.length - 1;
  const schritt = g.s + (g.m === 1 ? '' : String.fromCharCode(65 + g.n));
  $('regler').setAttribute('aria-valuetext', `Blatt ${blatt + 1}, Schritt ${schritt}, ${g.name}`);
  $('stand').innerHTML = `<strong>Schritt ${schritt} von ${SCHRITTE}</strong> <span>Blatt ${blatt + 1} von ${seiten.length}</span>`;
  $('titel').textContent = g.name;
  $('hinweis').textContent = hinweis(g, blatt);
  if (kurzOffen !== g.name) kurzOffen = '';
  $('mehr').hidden = !kurz[g.name];
  $('mehr').setAttribute('aria-expanded', !!kurzOffen);
  $('kurz').hidden = !kurzOffen;
  if ($('kurz').dataset.name !== g.name) { $('kurz').dataset.name = g.name; $('kurz').innerHTML = kurz[g.name] || ''; }
  $('frueher').hidden = !ORTE[g.name];
  if (ORTE[g.name]) $('frueher').href = 'zeitreise.html#' + ORTE[g.name];
  $('lage').textContent = ist3d
    ? 'Ziehen zum Drehen, mit zwei Fingern oder dem Mausrad zoomen.'
    : unten ? 'Hafen oben, Noppen zeigen in die blauen Platten.' : 'Hafen unten, Domäne Bill links. 1 Kästchen = 1 Noppe.';
  $('menge').textContent = g.items.length + (g.items.length === 1 ? ' Teil' : ' Teile');
  const n = new Map();
  for (const [id] of g.items) n.set(id, (n.get(id) || 0) + 1);
  $('teile').innerHTML = Array.from(n, ([id, k]) => {
    const [name, farbe, hex, nr] = teile[id];
    return `<button class="teil" data-id="${id}" aria-pressed="${gewaehlt === id}"><b>${k}×</b><i style="background:${hex}"></i><span>${name}<br><small>${farbe} · Teil ${nr}</small></span></button>`;
  }).join('');
  zeichnePlan(g, unten);
  $('plan').setAttribute('aria-pressed', !ist3d);
  $('drei').setAttribute('aria-pressed', ist3d);
  $('detail').toggleAttribute('hidden', ist3d);
  $('raum').hidden = !ist3d;
  $('farben').hidden = !ist3d;
  $('farben').setAttribute('aria-pressed', echt);
  $('zoom').textContent = ganz ? 'Zum Schritt' : 'Ganze Insel';
  if (ist3d) { if (raum) raum.zeige({ blatt, gewaehlt, ganz, echt, unten }); else holeRaum(); }
}
// Beim Blättern oder Auswählen unterhalb der Zeichnung bleibt das Modell sichtbar.
function zeigeAusschnitt() {
  const bild = $('ansicht'), { top, bottom } = bild.getBoundingClientRect();
  if (top < document.querySelector('.baustand').offsetHeight || bottom > document.querySelector('.blaettern').getBoundingClientRect().top)
    bild.scrollIntoView({ block: 'nearest' });
}
function gehe(i) {
  $('raumfehler').hidden = true;
  blatt = grenze(i); gewaehlt = '';
  merke('blatt', blatt);
  history.replaceState(null, '', '#blatt-' + (blatt + 1));
  zeige();
  zeigeAusschnitt();
}
$('zurueck').onclick = () => gehe(blatt - 1);
$('weiter').onclick = () => gehe(blatt + 1);
$('regler').oninput = e => gehe(+e.target.value - 1);
$('abschnitt').onchange = e => gehe(+e.target.value);
$('mehr').onclick = () => { kurzOffen = kurzOffen ? '' : seiten[blatt].name; zeige(); };
$('teile').onclick = e => {
  const id = e.target.closest('button')?.dataset.id;
  if (!id) return;
  gewaehlt = gewaehlt === id ? '' : id;
  if (gewaehlt) ganz = false;
  zeige();
  document.querySelector(`.teil[data-id="${id}"]`)?.focus({ preventScroll: true });
  if (gewaehlt) zeigeAusschnitt();
};
$('zoom').onclick = () => { ganz = !ganz; zeige(); };
$('farben').onclick = () => { echt = !echt; zeige(); };
const wechsle = a => { art = a; merke('ansicht', a); zeige(); zeigeAusschnitt(); };
$('plan').onclick = () => wechsle('plan');
$('drei').onclick = () => wechsle('3d');
addEventListener('hashchange', () => { const i = ausAdresse(); if (i !== null && i !== blatt) gehe(i); });
addEventListener('keydown', e => {
  if (/INPUT|SELECT/.test(e.target.tagName) || e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.key === 'ArrowRight') gehe(blatt + 1);
  if (e.key === 'ArrowLeft') gehe(blatt - 1);
});
zeige();
for (const id of ['abschnitt', 'plan', 'drei', 'zoom', 'regler']) $(id).disabled = false;
texte.then(daten => {
  kurz = daten;
  const name = seiten[blatt].name;
  $('mehr').hidden = !kurz[name];
  $('kurz').innerHTML = kurz[name] || '';
});

// --- Bildschirm beim Bauen anlassen (nur wo der Browser es kann)
if ('wakeLock' in navigator) {
  $('wach').hidden = false;
  let sperre = null;
  const an = async () => { try { sperre = await navigator.wakeLock.request('screen'); } catch { sperre = null; } $('wach').setAttribute('aria-pressed', !!sperre); };
  $('wach').onclick = async () => { if (sperre) { await sperre.release(); sperre = null; $('wach').setAttribute('aria-pressed', false); } else await an(); };
  document.addEventListener('visibilitychange', () => { if (sperre && document.visibilityState === 'visible') an(); });
}
