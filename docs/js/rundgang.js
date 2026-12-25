import { licht } from './kueste.js';

const $ = id => document.getElementById(id);
const body = document.body;
const liste = $('auswahl');
const orte = [...document.querySelectorAll('#auswahl a')].map(a=>a.dataset.ort);
const startseite = body.classList.contains('index');
let modell, aktiv = '', pins = false;
document.addEventListener('juistlicht',e=>modell?.beleuchte(e.detail));

function gross(an) {
  body.classList.toggle('gross',an);
  $('vollbild').setAttribute('aria-pressed',an);
  $('vollbild').setAttribute('aria-label',an ? 'Großansicht schließen':'Großansicht öffnen');
  $('vollbild').title = $('vollbild').getAttribute('aria-label');
  $('vollbild').querySelector('path').setAttribute('d',an ?
    'M4 9h5V4m11 5h-5V4M4 15h5v5m11-5h-5v5':'M9 4H4v5m11-5h5v5M4 15v5h5m11-5v5h-5');
  if (an) window.scrollTo(0,0);
}
$('vollbild').onclick = ()=>gross(!body.classList.contains('gross'));
document.addEventListener('keydown',e=>{
  if (e.key!=='Escape' || e.defaultPrevented) return;
  if (body.classList.contains('gross')) gross(false);
  else if (aktiv) waehle('');
});

function pfeile() {
  const rest = liste.scrollWidth-liste.clientWidth;
  $('pfeile').hidden = rest < 2;
  $('links').disabled = liste.scrollLeft<2;
  $('rechts').disabled = liste.scrollLeft>=rest-2;
}
if (!startseite) {
  $('links').onclick=()=>liste.scrollBy(-liste.clientWidth*.85,0);
  $('rechts').onclick=()=>liste.scrollBy(liste.clientWidth*.85,0);
  liste.addEventListener('scroll',pfeile);
  new ResizeObserver(pfeile).observe(liste);
}
function marken() {
  $('marken').hidden = !pins || !modell;
  $('pins').setAttribute('aria-pressed',pins);
  modell?.male();
}
$('pins').onclick=()=>{pins=!pins; marken();};
function zeige(id, sanft) {
  if (startseite) {
    $('hilfe').hidden = !modell;
    return;
  }
  aktiv = id;
  body.classList.toggle('detail',!!id);
  $('titel').textContent = id ? $(id).querySelector('h2').textContent : 'Juist im Modell';
  $('untertitel').textContent = id ? 'Ort '+(orte.indexOf(id)+1)+' von 8' : 'Acht Orte aus 1.803 Steinen';
  for (const k of orte) $(k).hidden = k!==id;
  $('wechsel').hidden = !id;
  $('hilfe').hidden = !!id || !modell;
  $('geschichten').hidden = !id;
  document.title = $('titel').textContent+' · '+(id ? 'Juist im Modell' : 'Sehenswertes');
  if (id) pins = false;
  marken();
  modell?.blick(id,sanft);
}
function waehle(id) {
  if (startseite) {
    if (id) location.assign('sehenswertes.html#'+id);
    return;
  }
  if (location.hash.slice(1) !== id) history.pushState({ort:id},'',id?'#'+id:location.pathname+location.search);
  zeige(id,true);
  window.scrollTo(0,0);
  $('titel').focus({preventScroll:true});
  if (id && body.classList.contains('bildansicht')) $(id).scrollIntoView();
}
$('titel').tabIndex=-1;
document.querySelector('.sprung').onclick = e=>{
  e.preventDefault();
  $('titel').focus({preventScroll:true});
  window.scrollTo(0,0);
};
$('alle').onclick=()=>waehle('');
function schalte(n) { waehle(orte[(orte.indexOf(aktiv)+n+orte.length)%orte.length]); }
$('zurueck').onclick=()=>schalte(-1);
$('weiter').onclick=()=>schalte(1);
$('inhalt').addEventListener('click',e=>{
  const link=e.target.closest('a[href^="#"]');
  if (!link || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || e.defaultPrevented) return;
  const id=link.getAttribute('href').slice(1);
  if (!startseite && (orte.includes(id) || id==='inhalt')) {
    e.preventDefault();
    waehle(id==='inhalt'?'':id);
  } else if (/^q\d+$/.test(id)) {
    $('quellen').open=true;
    history.replaceState({ort:aktiv,lesestelle:window.scrollY},'');
  }
});
function ausURL(event) {
  const id=location.hash.slice(1);
  if (id==='methode' || id==='quellen') {
    zeige('',false);
    $(id).open = true;
    $(id).scrollIntoView();
    return;
  }
  if (/^q\d+$/.test(id)) {
    if (!aktiv) zeige('',false);
    $('quellen').open=true;
    $(id)?.scrollIntoView();
  } else {
    zeige(orte.includes(id)?id:'',false);
    if (orte.includes(id) || id==='inhalt' || !id) window.scrollTo(0,(event && history.state?.lesestelle) || 0);
  }
}
// Der Wechsel zwischen Karussell, Einzelansicht und Quellen verändert die
// Dokumenthöhe. Die Lesestelle wird nur bei der Rückkehr zur Quelle gesetzt.
if (!startseite) {
  history.scrollRestoration='manual';
  window.addEventListener('hashchange',ausURL);
  ausURL();
}
// Beim ersten Aufruf mit Fragment scrollt der Browser nach der Modulinitialisierung
// nochmals zum statischen Artikel. Im Rundgang beginnt der Besuch am 3D-Modell.
if (aktiv) {
  const anfang = location.hash;
  window.addEventListener('load',()=>requestAnimationFrame(()=>{
    if (location.hash===anfang && !body.classList.contains('bildansicht')) window.scrollTo(0,0);
  }),{once:true});
}

function ausfall() {
  modell=null;
  gross(false);
  body.classList.remove('raum');
  body.classList.add('bildansicht');
  $('marken').hidden=$('werkzeug').hidden=$('rose').hidden=$('hilfe').hidden=true;
  $('meldung').textContent='3D ist nicht verfügbar. Die Nummern im Bild führen zu den acht Orten.';
}
$('meldung').textContent='3D-Modell wird geladen …';
try {
  const {insel} = await import('./insel.js');
  modell = await insel(waehle,ausfall);
  body.classList.add('raum');
  $('werkzeug').hidden=$('rose').hidden=false;
  modell.beleuchte(licht);
  zeige(aktiv,false);
} catch (fehler) {
  console.warn('Bildansicht statt 3D',fehler);
  ausfall();
}
