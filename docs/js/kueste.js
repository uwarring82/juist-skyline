import { sonne, tageszeiten } from './sonne.mjs';

const $ = id => document.getElementById(id);
const body = document.body;
const kurz = new Intl.DateTimeFormat('de-DE',{hour:'2-digit',minute:'2-digit',timeZone:'Europe/Berlin'});
const lang = new Intl.DateTimeFormat('de-DE',{day:'numeric', month:'long',year:'numeric',
  hour:'2-digit',minute:'2-digit',timeZone:'Europe/Berlin',timeZoneName:'short'});
const grad = zahl=>zahl.toFixed(1).replace('.',',')+'°';
const weich = (a,b,x)=>{
  const t = Math.max(0,Math.min(1,(x-a)/(b-a)));
  return t*t*(3-2*t);
};
const uhr = $('zeit'), regler = $('stunden');
// Die Zeitauswahl begleitet den Besuch nur im aktuellen Tab und UTC-Tag.
const speicher = 'juist-licht';
function leseVorschau() {
  try {
    const wert = sessionStorage.getItem(speicher);
    if (wert && wert.slice(0,10) === new Date().toISOString().slice(0,10) && Number.isFinite(Date.parse(wert))) {
      return new Date(wert);
    }
  } catch { /* Auch ohne Speicher bleibt die Uhr bedienbar. */ }
  return null;
}
let vorschau = leseVorschau();
export let licht;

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
  body.style.setProperty('--richtung', (50 + Math.sin(azimut * Math.PI/180)*35)+'%');
  document.dispatchEvent(new CustomEvent('juistlicht',{detail:licht}));
}
regler.oninput = () => {
  vorschau ??= new Date();
  vorschau.setUTCHours(0,Number(regler.value),0,0);
  try { sessionStorage.setItem(speicher,vorschau.toISOString()); } catch {}
  zeit();
};
$('jetzt').onclick = () => {
  vorschau=null;
  try { sessionStorage.removeItem(speicher); } catch {}
  zeit();
};
zeit();
let timer;
function tick() {
  clearTimeout(timer);
  if (document.hidden) return;
  if (vorschau && vorschau.toISOString().slice(0,10) !== new Date().toISOString().slice(0,10)) {
    vorschau=null;
  }
  if (!vorschau) zeit();
  timer = setTimeout(tick,60050-Date.now()%60000);
}
document.addEventListener('visibilitychange',tick);
window.addEventListener('pageshow',e=>{
  if (e.persisted) { vorschau=leseVorschau(); zeit(); }
  tick();
});
tick();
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

document.addEventListener('keydown',e=>{
  if (e.key !== 'Escape') return;
  if (!$('licht').hidden || body.classList.contains('navigation')) {
    e.preventDefault();
    const knopf = $('licht').hidden ? $('menue') : uhr;
    fenster();
    knopf.focus();
  }
});
window.addEventListener('pagehide',()=>fenster());
