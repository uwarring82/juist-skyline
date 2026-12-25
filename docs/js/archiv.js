// Ein Album pro Ort. Alle Quellen und Bilder bleiben ohne Skript zugänglich.
const alben = [...document.querySelectorAll('.alben .ort')];
const register = document.querySelector('.register');
const dialog = document.getElementById('fotofenster');
const auswahl = document.getElementById('lage');
let album, bilder, index;
function zeigeAlbum(wechsel) {
  const ziel = alben.find(a=>a.id===location.hash.slice(1));
  if (!ziel && location.hash && album) return;
  if (dialog.open) dialog.close();
  album = ziel || alben[0];
  for (const a of alben) a.hidden = a!==album;
  for (const a of register.querySelectorAll('a')) {
    if (a.hash.slice(1) === album.id) a.setAttribute('aria-current','location');
    else a.removeAttribute('aria-current');
  }
  bilder = [...album.querySelectorAll('.foto')];
  if (wechsel) {
    auswahl.open = false;
    album.querySelector('h2').focus({preventScroll:true});
    document.querySelector('.leseraum').scrollIntoView();
  }
}
zeigeAlbum(false);
window.addEventListener('hashchange',()=>zeigeAlbum(true));
auswahl.addEventListener('click',e=>{
  if (e.target.closest('a')?.getAttribute('href') === location.hash) zeigeAlbum(true);
});

function zeigeBild(nr) {
  index = (nr+bilder.length)%bilder.length;
  const bild = bilder[index].querySelector('img').cloneNode();
  bild.loading='eager';
  dialog.querySelector('figure').replaceChildren(bild,bilder[index].querySelector('figcaption').cloneNode(true));
  document.getElementById('bildstand').textContent = (index+1)+' / '+bilder.length;
  for (const id of ['voriges','naechstes']) document.getElementById(id).disabled = bilder.length<=1;
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
}
if (typeof dialog.showModal === 'function') {
  for (const a of document.querySelectorAll('.foto > a')) {
    a.setAttribute('aria-haspopup','dialog');
    a.addEventListener('click',e=>{
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      zeigeBild(bilder.indexOf(a.parentElement));
    });
  }
  document.getElementById('voriges').onclick=()=>zeigeBild(index-1);
  document.getElementById('naechstes').onclick=()=>zeigeBild(index+1);
  document.getElementById('zu').onclick=()=>dialog.close();
  dialog.addEventListener('keydown',e=>{
    if (e.key==='ArrowLeft') zeigeBild(index-1);
    if (e.key==='ArrowRight') zeigeBild(index+1);
  });
  dialog.addEventListener('click',e=>{
    if (e.target===dialog) {
      const r=dialog.getBoundingClientRect();
      if (e.clientX<r.left || e.clientY<r.top || e.clientX>r.right || e.clientY>r.bottom) dialog.close();
    }
  });
}
