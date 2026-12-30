const $ = id => document.getElementById(id);
const daten = async datei => {
  const antwort = await fetch('1x/'+datei);
  if (!antwort.ok) throw new Error(datei+' konnte nicht geladen werden');
  return antwort.json();
};
const farben = {'Dark Green':'Dunkelgrün','Dark Blue':'Dunkelblau','Light Bluish Grey':'Hellgrau',
  'Tan':'Beige','Dark Tan':'Dunkelbeige','Green':'Grün'};

async function starten() {
  const [bau, geo] = await Promise.all([daten('plan.json'), daten('karte.json')]);
  const {pages,parts} = bau;
  const n = pages.length, anzahl = pages.reduce((a,s)=>a+s.items.length,0);
  const k = geo.meta.meter/geo.meta.pixel_m;
  const linie = geo.ufer.map(r=>'M'+r.map(([x,y])=>(x/k).toFixed(3)+','+(y/k).toFixed(3)).join('L')+'Z').join('');
  $('linie').setAttribute('d',linie);
  let drei = null, aktiv = false, kontur = true, schritt=n+1, auswahl=-1;
  $('schritt').max=n+1;

  function zeichne() {
    const fertig=schritt>n;
    const items=fertig?[]:pages[schritt-1].items;
    const titel=fertig?'Fertige Insel':'Schritt '+schritt+' von '+n;
    $('titel').textContent=titel;
    $('schritt').setAttribute('aria-valuetext',titel);
    $('schritt').value=schritt;
    $('minus').disabled=$('anfang').disabled=schritt===1;
    $('plus').disabled=$('ende').disabled=fertig;
    $('anleitung').hidden=fertig;
    $('plan').toggleAttribute('hidden',aktiv);
    $('raum').hidden=!aktiv;
    $('ufer').hidden=aktiv||!fertig;
    $('ufer').setAttribute('aria-pressed',String(kontur));
    $('reset').hidden=!aktiv;
    $('karte').setAttribute('aria-pressed',String(!aktiv));
    $('modell').setAttribute('aria-pressed',String(aktiv));
    $('linie').style.display=kontur&&fertig?'':'none';
    $('hinweis').textContent=aktiv?'Ziehe zum Drehen, zoome mit zwei Fingern oder dem Mausrad.':
      !fertig?'Die orange Kante markiert die Platten des aktuellen Schrittes.':
      kontur?'Die gelbe Linie zeigt die vereinfachten Ufer aus ESA WorldCover 2021.':
      'Dunkelblau für Wasser, Beige für Strand, Grün für Bewuchs, Dunkelbeige für Feuchtgebiete und Grau für Bebauung.';
    const st=pages.slice(0,schritt).reduce((a,s)=>a+s.items.length,0);
    $('stand').textContent=fertig?anzahl+' Teile · 98 × 24 Noppen · 78,4 × 19,2 cm':
      pages[schritt-1].name+' · '+st+' von '+anzahl+' Teilen';
    if(aktiv) {
      drei.zeige({blatt:schritt-1, ganz:auswahl<0, echt:fertig, unten:false, index:auswahl});
      if(drei.zaehle()!==st)throw new Error('Anzahl sichtbarer Teile prüfen');
    }
    const svg=$('plan'), klein=auswahl<0;
    let box='0 0 98 24';
    if(!klein){
      const [,x,y,b,t]=items[auswahl];
      const breit=Math.max(b+6,(t+4)*3);
      box=[x+b/2-breit/2,y+t/2-breit/6,breit,breit/3].join(' ');
    }
    svg.setAttribute('viewBox',box);
    for(const el of svg.querySelectorAll(':scope > text,:scope > path:not(#linie)'))el.style.display=fertig?'':'none';
    const zellen=[], marken=[];
    for(const page of pages.slice(0,schritt)){
      page.items.forEach(([e,x,y,b,t],i)=>{
        const neu=page.s===schritt&&(klein||i===auswahl);
        const rechteck='<rect x="'+x+'" y="'+y+'" width="'+b+'" height="'+t+'"';
        zellen.push(rechteck+' fill="'+parts[e][2]+'" stroke="#0c253f" stroke-width=".046"/>', rechteck+' fill="url(#noppen)"/>');
        if(neu)marken.push(rechteck+' fill="none" stroke="#ff932f" stroke-width=".135"/>');
      });
    }
    // Nur an bereits gesetzten Teilen Noppen einblenden.
    $('platten').innerHTML=zellen.join('')+marken.join('');
    const z=$('teile');
    if(z.dataset.schritt!==String(schritt)){
      z.replaceChildren();
      items.forEach(([e,x,y,b,t,lage],i)=>{
        const a=document.createElement('button');
        const [,farbe,hex]=parts[e];
        a.className='teil';
        a.innerHTML='<i style="background:'+hex+'"></i><span>'+b+' × '+t+' · '+farben[farbe]+
          '<small>Spalte '+(x+1)+' · Reihe '+(y+1)+' · Lage '+lage+'</small><small>Element '+e+'</small></span>';
        a.onclick=()=>{auswahl=auswahl===i?-1:i;zeichne()};
        z.append(a);
      });
      z.dataset.schritt=schritt;
    }
    [...z.children].forEach((a,i)=>a.setAttribute('aria-pressed',String(i===auswahl)));
  }
  function wechsle(nr){schritt=Math.min(n+1,Math.max(1,nr));auswahl=-1;zeichne()}
  $('ufer').onclick=()=>{kontur=!kontur;zeichne()};
  $('schritt').oninput=e=>wechsle(+e.target.value);
  $('minus').onclick=()=>wechsle(schritt-1);
  $('plus').onclick=()=>wechsle(schritt+1);
  $('anfang').onclick=()=>wechsle(1);
  $('ende').onclick=()=>wechsle(n+1);
  $('karte').onclick=()=>{aktiv=false;zeichne()};
  $('reset').onclick=()=>{auswahl=-1;zeichne();drei.reset()};
  zeichne();
  if(!document.createElement('canvas').getContext('webgl2')){
    $('modell').textContent='Kein WebGL';
    return;
  }
  $('modell').disabled=false;
  $('modell').onclick=async()=>{
    if(!drei){
      $('karte').disabled=true;
      $('modell').disabled=true;
      $('hinweis').textContent='Die 3D-Teile werden geladen …';
      try {
        const {baueRaum}=await import('../js/raum.js');
        const antwort=await fetch('1x/juist-1x.ldr');
        if(!antwort.ok)throw new Error('LDraw-Modell konnte nicht geladen werden');
        const lagen=(await antwort.text()).split(/\r?\n/).filter(z=>z.startsWith('1 ')).map(z=>z.split(' ').slice(2,14).map(Number));
        if(lagen.length!==anzahl)throw new Error('LDraw und Bauanleitung stimmen nicht überein');
        $('raum').hidden=false;
        drei=await baueRaum($('raum'),pages,parts,{lagen,nordenOben:true});
      }catch(e){
        $('raum').hidden=true;
        $('hinweis').textContent='3D ist nicht verfügbar. Alle Bauschritte lassen sich in der Draufsicht öffnen.';
        return;
      }finally{$('modell').disabled=false;$('karte').disabled=false}
    }
    aktiv=true;
    zeichne();
  };
}
starten().catch(e=>{$('hinweis').textContent=e.message+'. Die Dateien sind unten direkt verlinkt.'});
