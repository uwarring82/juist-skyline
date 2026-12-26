import * as K from './baukern.js';

const $ = id => document.getElementById(id);
const reduziert = matchMedia('(prefers-reduced-motion: reduce)');
let raum, seiten, teile, z = K.start(), gewaehlt = '', rueckkehr = null, ganz = false, timer = 0, zug = null, gespeichert = null;
const melde = text => { $('meldung').textContent = text; };
const stoppe = () => { clearTimeout(timer); timer = 0; };
// Nur Änderungen speichern: Ein zweiter, älterer Tab darf den Stand nicht überschreiben.
const merke = () => { const text = K.speichere(z, seiten); if (text === gespeichert) return; gespeichert = text; try { localStorage.setItem('juist-bauraum', text); } catch { /* Bauen geht auch ohne Speicher. */ } };
const warte = () => { stoppe(); if (raum && !z.fertig && !K.offen(z, seiten).length) timer = setTimeout(folge, reduziert.matches ? 100 : 700); };
function brichZug() {
  if (!zug) return;
  const { id } = zug, a = $('ablage');
  zug = null; raum?.trage('');
  if (a.hasPointerCapture(id)) a.releasePointerCapture(id);
}
const FERTIG = 'Deine Insel ist fertig. Du hast alle 1.803 Teile gesetzt.';
// Nur lesend für Tests: Kopien des Zustands und Werte aus den tatsächlichen Instanzen.
window.bauraum = Object.freeze({ get bereit() { return !!raum; },
  zustand: () => ({ blatt: z.blatt, gesetzt: [...z.gesetzt], gewaehlt, fertig: z.fertig }),
  lagen: () => raum?.lagen() || [], ziele: () => (raum?.projiziere() || []).map(({ item, x, y }) => ({ item, x, y })),
  werte: () => raum?.werte() || { aufrufe: 0, dreiecke: 0, geometrien: 0, texturen: 0 } });

function zeige() {
  const g = seiten[z.blatt], fokus = document.activeElement?.closest('#ablage .teil')?.dataset.id;
  $('stand').innerHTML = `<strong>Schritt ${g.s}${g.m === 1 ? '' : String.fromCharCode(65 + g.n)} von ${seiten[seiten.length - 1].s}</strong> <span>Blatt ${z.blatt + 1} von ${seiten.length}</span>`;
  $('titel').textContent = g.name;
  const option = [...$('abschnitt').options].find(o => seiten[+o.value].name === g.name);
  $('abschnitt').value = option.value;
  $('rueckkehr').hidden = !rueckkehr;
  if (rueckkehr) $('rueckkehr').textContent = `Zurück zu meinem Stand (Blatt ${rueckkehr.blatt + 1})`;
  $('zurueck').disabled = !z.blatt && !z.gesetzt.length;
  if (z.fertig && document.activeElement === $('zeig')) $('blick').focus({ preventScroll: true });
  $('zeig').disabled = z.fertig;
  $('blick').textContent = ganz ? 'Zum Schritt' : 'Ganze Insel';
  const mengen = new Map();
  for (const i of K.offen(z, seiten)) { const id = g.items[i][0]; mengen.set(id, (mengen.get(id) || 0) + 1); }
  if (!mengen.has(gewaehlt)) gewaehlt = '';
  $('ablage').replaceChildren(...[...mengen].map(([id, n]) => {
    const [name, farbe, hex, nr] = teile[id], b = document.createElement('button');
    b.className = 'teil'; b.dataset.id = id; b.setAttribute('aria-pressed', id === gewaehlt);
    const zahl = document.createElement('b'), muster = document.createElement('i'), text = document.createElement('span'), klein = document.createElement('small');
    zahl.textContent = n + '×'; muster.style.background = hex; muster.setAttribute('aria-hidden', 'true');
    text.textContent = name; klein.textContent = `${farbe} · Teil ${nr}`;
    text.append(document.createElement('br'), klein); b.append(zahl, muster, text); return b;
  }));
  if (fokus) ([...$('ablage').children].find(b => b.dataset.id === fokus) || $('ablage').firstElementChild || $('zeig')).focus({ preventScroll: true });
  $('bauablage').hidden = z.fertig;
  raum.zeige({ ...z, gewaehlt, ganz, unten: g.name === 'Unterseite' });
  merke();
}
function folge() {
  stoppe();
  if (z.fertig || K.offen(z, seiten).length) return false;
  brichZug(); z = K.weiter(z, seiten); gewaehlt = '';
  if (z.fertig) { ganz = true; melde(FERTIG); }
  else melde('Das nächste Blatt ist bereit.');
  zeige(); return true;
}
function setze(item) {
  if (!K.offen(z, seiten).includes(item) || z.fertig) return;
  stoppe(); z = K.setze(z, seiten, item); rueckkehr = null;
  melde('Das Teil sitzt.'); zeige();
  warte();
}
function waehle(id) {
  folge();
  gewaehlt = K.offen(z, seiten, id).length && gewaehlt !== id ? id : '';
  zeige();
  melde(gewaehlt ? 'Tippe auf einen orange markierten Platz oder nutze „Zeig es mir“.' : 'Wähle ein Teil aus der Ablage.');
}
function treffe(x, y, radius) {
  if (!raum) return;
  if (!gewaehlt) { melde('Wähle zuerst ein Teil aus der Ablage.'); return; }
  const ziele = raum.projiziere().map(p => ({ ...p, d: Math.hypot(p.x - x, p.y - y) })).sort((a, b) => a.d - b.d);
  const item = raum.trifft(x, y) ?? ziele.find(p => p.d <= radius)?.item;
  if (item !== undefined) { setze(item); return; }
  const p = ziele[0];
  if (!p) { melde('Drehe die Ansicht, bis du die markierten Plätze siehst.'); return; }
  const richtung = [Math.abs(p.x - x) > 12 ? (p.x < x ? 'links' : 'rechts') : '', Math.abs(p.y - y) > 12 ? (p.y < y ? 'oben' : 'unten') : ''].filter(Boolean).join(' ');
  melde(`Noch nicht ganz: weiter ${richtung || 'zum markierten Platz'}.`);
}
function zeiger() {
  const canvas = raum.canvas, finger = new Set();
  let tipp = null, sperre = false;
  canvas.addEventListener('pointerdown', e => {
    finger.add(e.pointerId);
    if (finger.size === 1 && e.button === 0 && !zug) tipp = { id: e.pointerId, x: e.clientX, y: e.clientY, zeit: performance.now(), bewegt: false };
    else tipp = null;
  });
  canvas.addEventListener('pointermove', e => { if (tipp && tipp.id === e.pointerId && Math.hypot(e.clientX - tipp.x, e.clientY - tipp.y) >= 10) tipp.bewegt = true; });
  canvas.addEventListener('pointerup', e => {
    if (tipp?.id === e.pointerId && !tipp.bewegt && performance.now() - tipp.zeit < 600 && finger.size === 1) treffe(e.clientX, e.clientY, 44);
    finger.delete(e.pointerId); tipp = null;
  });
  canvas.addEventListener('pointercancel', e => { finger.delete(e.pointerId); tipp = null; });
  $('ablage').addEventListener('click', e => { if (sperre) { sperre = false; return; } const b = e.target.closest('.teil'); if (b) waehle(b.dataset.id); });
  $('ablage').addEventListener('keydown', () => { sperre = false; });
  $('ablage').addEventListener('pointerdown', e => {
    sperre = false;
    const b = e.target.closest('.teil');
    if (!b || e.button !== 0 || !e.isPrimary) return;
    tipp = null;
    zug = { id: e.pointerId, teil: b.dataset.id, x: e.clientX, y: e.clientY, aktiv: false };
  });
  window.addEventListener('pointermove', e => {
    if (!raum) { zug = null; return; }
    if (!zug || e.pointerId !== zug.id) return;
    const dx = e.clientX - zug.x, dy = e.clientY - zug.y, r = canvas.getBoundingClientRect();
    if (!zug.aktiv && Math.hypot(dx, dy) > 10) {
      const vx = (r.left + r.right) / 2 - zug.x, vy = (r.top + r.bottom) / 2 - zug.y;
      if (dx * vx + dy * vy <= Math.hypot(dx, dy) * Math.hypot(vx, vy) * .7) return;
      zug.aktiv = true; sperre = true; gewaehlt = zug.teil; zeige();
      $('ablage').setPointerCapture(e.pointerId);
    }
    if (zug.aktiv) { e.preventDefault(); raum.trage(zug.teil, e.clientX, e.clientY); }
  }, { passive: false });
  const ende = e => {
    if (!raum) { zug = null; return; }
    if (!zug || e.pointerId !== zug.id) return;
    const alt = zug; brichZug();
    if (alt.aktiv && e.type === 'pointerup') {
      const r = canvas.getBoundingClientRect();
      if (e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom) treffe(e.clientX, e.clientY, 56);
      else melde('Ziehe das Teil auf einen markierten Platz im Modell.');
    }
  };
  window.addEventListener('pointerup', ende); window.addEventListener('pointercancel', ende);
}
function ausfall() {
  stoppe(); brichZug(); raum = null; if ($('frage').open) $('frage').close();
  for (const id of ['bauknopfe', 'bauaktionen', 'bauflaeche']) $(id).hidden = true;
  $('ohne3d').hidden = false; $('raummeldung').hidden = true;
  melde('Du kannst mit der Bauanleitung weiterbauen.');
}
try {
  // Vorab prüfen: ohne WebGL muss das Gerät die 3D-Daten nicht laden.
  if (!document.createElement('canvas').getContext('webgl2')) throw new Error('Kein WebGL');
  const antwort = await fetch('daten/plan.json');
  if (!antwort.ok) throw new Error('Plan fehlt');
  ({ seiten, teile } = await antwort.json());
  try { gespeichert = localStorage.getItem('juist-bauraum'); z = K.lade(gespeichert, seiten); } catch { z = K.start(); }
  const anfang = new Map();
  seiten.forEach((g, i) => { if (!anfang.has(g.name)) anfang.set(g.name, i); });
  for (const [name, i] of anfang) $('abschnitt').add(new Option(`${seiten[i].s} · ${name}`, i));
  const { baueRaum } = await import('./raum.js');
  raum = (await baueRaum($('raum'), seiten, teile)).bauraum();
  raum.canvas.addEventListener('webglcontextlost', ausfall);
  $('raummeldung').hidden = true;
  for (const id of ['bauknopfe', 'bauaktionen']) $(id).hidden = false;
  // Auch eine umgebrochene Navigation oder Rückkehrtaste darf die Haupttasten nicht verdrängen.
  const passe = () => {
    const flaeche = $('bauflaeche');
    if (innerWidth < 600) { flaeche.style.removeProperty('--bauhoehe'); return; }
    const hoehe = innerHeight - flaeche.getBoundingClientRect().top - scrollY - $('meldung').offsetHeight - $('bauaktionen').offsetHeight - 40;
    flaeche.style.setProperty('--bauhoehe', Math.max(240, Math.floor(hoehe)) + 'px');
  };
  const mass = new ResizeObserver(passe);
  for (const ort of [document.querySelector('.kopf'), document.querySelector('.baustand'), $('bauknopfe'), $('meldung'), $('bauaktionen')]) mass.observe(ort);
  addEventListener('resize', passe);
  $('zeig').onclick = () => { folge(); const frei = K.offen(z, seiten, gewaehlt); setze(frei[0]); };
  $('zurueck').onclick = () => { stoppe(); brichZug(); z = K.zurueck(z, seiten); gewaehlt = ''; melde('Das letzte Teil liegt wieder in der Ablage.'); zeige(); };
  $('abschnitt').onchange = e => {
    stoppe(); brichZug(); const neu = K.springe(+e.target.value, seiten);
    if (neu.blatt < z.blatt || (neu.blatt === z.blatt && z.gesetzt.length)) rueckkehr ??= K.kopie(z);
    z = neu; gewaehlt = ''; ganz = false; melde('Der Abschnitt ist bereit.'); zeige();
  };
  $('rueckkehr').onclick = () => { brichZug(); z = rueckkehr; rueckkehr = null; gewaehlt = ''; ganz = z.fertig; melde(z.fertig ? FERTIG : 'Hier hast du zuletzt gebaut.'); zeige(); $(z.fertig ? 'blick' : 'zeig').focus(); warte(); };
  $('blick').onclick = () => { ganz = !ganz; zeige(); };
  $('vonvorn').onclick = () => { stoppe(); $('frage').showModal(); };
  $('frage-ja').onclick = () => { if (!raum) return; stoppe(); brichZug(); z = K.start(); rueckkehr = null; gewaehlt = ''; ganz = false; $('frage').close(); melde('Dein Bauraum ist wieder leer.'); zeige(); };
  $('frage-nein').onclick = () => $('frage').close();
  $('frage').addEventListener('close', warte);
  addEventListener('storage', e => {
    if (!raum || e.storageArea !== localStorage || (e.key !== null && e.key !== 'juist-bauraum') || e.newValue === gespeichert) return;
    brichZug(); z = K.lade(e.newValue, seiten); gespeichert = K.speichere(z, seiten); gewaehlt = ''; rueckkehr = null; ganz = z.fertig;
    melde('Der Stand aus einem anderen Tab ist übernommen.'); zeige(); warte();
  });
  ganz = z.fertig; zeige(); zeiger();
  if (z.fertig) melde(FERTIG);
  warte();
} catch { ausfall(); }
