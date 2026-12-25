import { sonne, tageszeiten } from './sonne.mjs';

const $ = id => document.getElementById(id);
const body = document.body;
const liste = $('auswahl');
const orte = [...liste.querySelectorAll('a')].map(a=>a.dataset.ort);
const kurz = new Intl.DateTimeFormat('de-DE',{hour:'2-digit',minute:'2-digit',timeZone:'Europe/Berlin'});
const lang = new Intl.DateTimeFormat('de-DE',{day:'numeric', month:'long',year:'numeric',
  hour:'2-digit',minute:'2-digit',timeZone:'Europe/Berlin',timeZoneName:'short'});
const grad = zahl=>zahl.toFixed(1).replace('.',',')+'°';
const weich = (a,b,x)=>{
  const t = Math.max(0,Math.min(1,(x-a)/(b-a)));
  return t*t*(3-2*t);
};
const uhr = $('zeit'), regler = $('stunden');
let vorschau = null, licht, modell, aktiv = '', pins = false;
function zeit() {
  const d = vorschau || new Date();
  const {hoehe,azimut} = sonne(d);
  const tag = weich(-8,9,hoehe), gold = weich(-8,0,hoehe)*(1-weich(0,13,hoehe));
  licht = {hoehe,azimut,tag,gold};
  const nacht = hoehe < -6;
  const name = nacht ? 'Nacht' : hoehe<0 ? 'Dämmerung' : hoehe<7 ? (azimut<180 ? 'Morgenlicht' : 'Abendlicht') : 'Tag';
  const iso = d.toISOString(), utc = iso.slice(11,16)+' UTC';
  if ($('phasen').dataset.tag !== iso.slice(0,10)) {
    $('phasen').dataset.tag=iso.slice(0,10);
    tageszeiten(d).forEach((minute,i)=>{
      const knopf=$('phasen').children[i];
      knopf.querySelector('span').textContent=new Date(minute*60000).toISOString().slice(11,16);
      knopf.onclick=()=>{ regler.value=minute; regler.oninput(); };
    });
  }
  uhr.querySelector('time').textContent = utc;
  uhr.querySelector('time').dateTime = iso;
  uhr.querySelector('small').textContent = (vorschau?'Vorschau':'Juist')+' · '+kurz.format(d);
  uhr.setAttribute('aria-label',utc+' · Licht im Tagesverlauf · '+name+(vorschau?' · Vorschau':''));
  uhr.title = 'Licht im Tagesverlauf · '+name;
  $('phase').setAttribute('d',nacht ? 'M20.5 14A9 9 0 0 1 10 3.5a9 9 0 1 0 10.5 10.5Z' :
    'M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0M12 1v2m0 18v2M1 12h2m18 0h2M4 4l1.5 1.5m13 13L20 20M4 20l1.5-1.5m13-13L20 4');
  $('zeitwert').textContent = iso.slice(8,10)+'.'+iso.slice(5,7)+'.'+iso.slice(0,4)+' · '+utc;
  $('sonnenstand').textContent = name+' · Sonnenhöhe '+grad(hoehe)+' · Azimut '+grad(azimut);
  $('ortszeit').textContent = 'Juist · '+lang.format(d);
  regler.value = d.getUTCHours()*60+d.getUTCMinutes();
  regler.setAttribute('aria-valuetext',utc);
  $('jetzt').disabled = !vorschau;
  body.style.setProperty('--tag',tag*100+'%');
  body.style.setProperty('--gold',gold*100+'%');
  body.classList.toggle('hell',tag>=.5);
  body.classList.toggle('vorschau',!!vorschau);
  modell?.beleuchte(licht);
}
regler.oninput = () => {
  vorschau ??= new Date();
  vorschau.setUTCHours(0,Number(regler.value),0,0);
  zeit();
};
$('jetzt').onclick = () => { vorschau=null; zeit(); };
zeit();
let timer;
function tick() {
  clearTimeout(timer);
  if (document.hidden) return;
  if (!vorschau) zeit();
  timer = setTimeout(tick,60050-Date.now()%60000);
}
document.addEventListener('visibilitychange',tick);
window.addEventListener('pageshow',tick);
uhr.hidden = $('menue').hidden = false;
body.classList.add('bereit');

function fenster(offen) {
  $('licht').hidden = offen!=='zeit';
  body.classList.toggle('navigation',offen==='menue');
  for (const id of ['menue','zeit']) $(id).setAttribute('aria-expanded',offen===id);
}
for (const knopf of [uhr,$('menue')]) knopf.onclick = ()=>{
  fenster(knopf.getAttribute('aria-expanded')==='true' ? '' : knopf.id);
  if (!$('licht').hidden) regler.focus({preventScroll:true});
  if (body.classList.contains('navigation')) $('seiten').querySelector('a').focus();
};
$('schliessen').onclick = ()=>{fenster(); uhr.focus();};
document.addEventListener('click',e=>{ if (!e.target.closest('#licht,.kopf')) fenster(); });
document.addEventListener('focusin',e=>{ if (!e.target.closest('#licht,.kopf')) fenster(); });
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
  if (e.key!=='Escape') return;
  if (!$('licht').hidden) {fenster(); uhr.focus();}
  else if (body.classList.contains('navigation')) {fenster(); $('menue').focus();}
  else if (body.classList.contains('gross')) gross(false);
  else if (aktiv) waehle('');
});

function pfeile() {
  const rest = liste.scrollWidth-liste.clientWidth;
  $('pfeile').hidden = rest < 2;
  $('links').disabled = liste.scrollLeft<2;
  $('rechts').disabled = liste.scrollLeft>=rest-2;
}
$('links').onclick=()=>liste.scrollBy(-liste.clientWidth*.85,0);
$('rechts').onclick=()=>liste.scrollBy(liste.clientWidth*.85,0);
liste.addEventListener('scroll',pfeile);
new ResizeObserver(pfeile).observe(liste);
function marken() {
  $('marken').hidden = !pins || !modell;
  $('pins').setAttribute('aria-pressed',pins);
  modell?.male();
}
$('pins').onclick=()=>{pins=!pins; marken();};
function zeige(id, sanft) {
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
  if (orte.includes(id) || id==='inhalt') {
    e.preventDefault();
    waehle(id==='inhalt'?'':id);
  } else if (/^q\d+$/.test(id)) {
    $('quellen').open=true;
    history.replaceState({ort:aktiv,lesestelle:window.scrollY},'');
  }
});
function ausURL(event) {
  const id=location.hash.slice(1);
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
history.scrollRestoration='manual';
window.addEventListener('hashchange',ausURL);
ausURL();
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
