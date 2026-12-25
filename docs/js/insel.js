import * as T from '../vendor/three.module.min.js';
import { OrbitControls } from '../vendor/OrbitControls.js';
import { baueModell } from './steine.js';
import { oberflaeche } from './oberflaeche.js';
import { nordsee, abdruck } from './nordsee.js';

const $ = id => document.getElementById(id);
const rad = Math.PI / 180;
const orte = {
  'Kurhaus':'kurhaus', 'Wasserturm':'wasserturm', 'Memmertfeuer':'memmertfeuer',
  'Seezeichen':'seezeichen', 'Domäne Bill':'bill', 'Fähre':'hafen',
  'Flughafengebäude':'flugplatz', 'Flugzeug':'flugplatz', 'Schriftzug JUIST':'name'
};
// Kamerawinkel von der Hafenseite aus, Neigung über der Horizontalen, Platz im Bild.
const perspektive = {
  kurhaus:[13,21,1.22], wasserturm:[28,22,1.62], memmertfeuer:[-34,18,1.66],
  seezeichen:[26,27,1.37], bill:[-25,22,1.52], hafen:[-40,33,1.85],
  flugplatz:[19,34,1.42], name:[0,65,1.22]
};

function materialart(name, farbe, klar, [x]) {
  if (name === 'Flughafengebäude' && farbe === 'Sandblau') return 'fenster';
  if (name === 'Kurhaus' && farbe === 'Sandblau' && x % 120 !== 10) return 'fenster';
  if (name === 'Memmertfeuer' && klar) return 'feuer';
  return klar ? 'glas' : 'stein';
}

export async function insel(waehle, ausfall) {
  const ort = $('meer');
  const antwort = await fetch('daten/plan.json');
  if (!antwort.ok) throw new Error('Bauplan fehlt');
  const {seiten, teile} = await antwort.json();
  const {modell, gruppen, exemplare} = await baueModell(seiten, teile, materialart,
    (art,klar) => new T.MeshStandardMaterial({flatShading:true, side:T.DoubleSide,
      roughness:klar ? .18 : .46, transparent:klar, opacity:klar ? .58 : 1,
      depthWrite:!klar, emissive:art === 'fenster' || art === 'feuer' ? '#ffae54' : 0}));
  const renderer = new T.WebGLRenderer({antialias:true, alpha:false});
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  const canvas = renderer.domElement;
  canvas.tabIndex = 0;
  canvas.setAttribute('role','img');
  canvas.setAttribute('aria-label','Inselmodell aus 1.803 Steinen. Pfeiltasten zum Drehen, Plus und Minus zum Zoomen, Pos1 zum Zurücksetzen. Alle Orte sind unten verlinkt.');
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;
  const szene = new T.Scene(), meer = nordsee();
  const kamera = new T.PerspectiveCamera(26, 1, 4, 24000);
  const griff = new OrbitControls(kamera, canvas);
  canvas.style.touchAction='pan-y';
  griff.minPolarAngle = .055;
  griff.maxPolarAngle = 81*rad;
  griff.enablePan = false;
  griff.rotateSpeed = .55;
  griff.zoomSpeed = .8;
  const himmel = new T.HemisphereLight('#e5f2ff','#ddd9d2',2);
  const licht = new T.DirectionalLight();
  const saum = new T.DirectionalLight('#acdfff',1);
  saum.position.set(-.73,.62,-1);
  licht.target.position.set(960,100,-240);
  licht.shadow.mapSize.setScalar(2048);
  Object.assign(licht.shadow.camera, {left:-1060, right:1060, top:1060, bottom:-1060, near:80, far:2480});
  licht.shadow.camera.updateProjectionMatrix();
  licht.shadow.bias = -.00022;
  licht.shadow.normalBias = .65;
  licht.castShadow = true;
  modell.rotation.x = Math.PI;
  modell.updateMatrixWorld();
  szene.add(meer, abdruck(exemplare,seiten), modell, himmel, licht, licht.target, saum);

  const inselBox = new T.Box3(), ziele = {}, marken = [];
  for (const gr of gruppen.values()) {
    gr.netz.castShadow = !gr.klar;
    gr.netz.receiveShadow = true;
    gr.netz.userData.orte = gr.stuecke.map(ex => orte[seiten[ex.blatt].name]);
    gr.stuecke.forEach((ex,i) => {
      const box = ex.kasten.clone().applyMatrix4(ex.matrix).applyMatrix4(modell.matrixWorld);
      inselBox.union(box);
      const id = gr.netz.userData.orte[i];
      if (id) (ziele[id] ??= new T.Box3()).union(box);
    });
  }
  oberflaeche(modell,gruppen,teile);
  for (const link of document.querySelectorAll('.index .modellkarte svg a, #auswahl a')) {
    const id = link.dataset.ort || link.getAttribute('href').split('#').pop(), box = ziele[id];
    const punkt = box.getCenter(new T.Vector3());
    punkt.y = box.max.y;
    const marke = document.createElement('a');
    marke.href = link.getAttribute('href');
    marke.dataset.ort = id;
    marke.setAttribute('aria-label', link.getAttribute('aria-label') || $(id).querySelector('h2').textContent);
    marke.textContent = Number(link.querySelector('small, text').textContent);
    $('marken').append(marke);
    marken.push({marke, punkt});
  }

  // Warmes Streulicht an der Laterne. Der Schein bildet keine Kennung nach.
  const schein = new T.PointLight('#ffbb55', 0, 100, 1.6);
  schein.position.set(1040,146,-166);
  szene.add(schein);
  let stand = '', bild = 0, animation = 0, fehler = false;
  function male() {
    if (bild || fehler) return;
    bild = requestAnimationFrame(() => {
      bild = 0;
      try { renderer.render(szene,kamera); } catch (e) { console.warn(e); abbruch(); return; }
      const winkel = griff.getAzimuthalAngle();
      $('rose').style.transform = 'rotate('+winkel+'rad)';
      $('rose').firstElementChild.style.transform = 'rotate('+(-winkel)+'rad)';
      if ($('marken').hidden) return;
      const platziert = [];
      for (const {marke,punkt} of marken) {
        const p = punkt.clone().project(kamera);
        const x = (1+p.x)*ort.clientWidth/2, y = (1-p.y)*ort.clientHeight/2-24;
        marke.hidden = p.z>1 || p.z<0 || x<20 || x>ort.clientWidth-20 || y<21 ||
          y>ort.clientHeight-53 || platziert.some(([a,b])=>Math.hypot(x-a,y-b)<36);
        if (!marke.hidden) {
          marke.style.transform = 'translate('+x+'px,'+y+'px)';
          platziert.push([x,y]);
        }
      }
    });
  }
  function beleuchte({hoehe,azimut,tag,gold}) {
    const u = meer.material.uniforms;
    u.tag.value = tag;
    u.gold.value = gold;
    u.west.value = Math.sin(azimut*rad);
    himmel.color.set('#d5e0ff').lerp(new T.Color('#e3f3ff'),tag);
    himmel.groundColor.set('#c49797').lerp(new T.Color('#f5ddbd'),tag);
    himmel.intensity = .76 + 1.13*tag;
    saum.intensity = .72 - .27*tag;
    // x zeigt nach Osten, -z nach Norden. Bei Nacht dient ein kühles
    // Studiolicht der Lesbarkeit. Es stellt keinen berechneten Mond dar.
    const taglicht = hoehe > 0;
    const a = taglicht ? azimut*rad : -38*rad;
    const h = taglicht ? hoehe*rad : 43*rad;
    licht.position.set(Math.sin(a)*Math.cos(h),Math.sin(h),-Math.cos(a)*Math.cos(h))
      .multiplyScalar(1280).add(licht.target.position);
    licht.color.set(taglicht ? '#fff6e8' : '#c2d7ff');
    if (taglicht) licht.color.lerp(new T.Color('#ff9c4c'),gold);
    licht.intensity = taglicht ? 3.05*T.MathUtils.smoothstep(hoehe,0,9) : 1.04*(1-T.MathUtils.smoothstep(hoehe,-8,0));
    const nacht = 1-T.MathUtils.smoothstep(hoehe,-6,2);
    schein.intensity = nacht*290;
    for (const gr of gruppen.values()) {
      if (gr.art==='fenster') gr.netz.material.emissiveIntensity = nacht*1.32;
      if (gr.art==='feuer') gr.netz.material.emissiveIntensity = nacht*2.7;
    }
    renderer.shadowMap.needsUpdate = true;
    male();
  }

  function stopp() { cancelAnimationFrame(animation); }
  function blick(id, sanft = true) {
    stopp();
    stand = id;
    const box = ziele[id] || inselBox;
    const ziel = box.getCenter(new T.Vector3());
    const hoch = kamera.aspect < 1;
    const [a,h,rand] = perspektive[id] || (hoch ? [55,36,1.04] : [15,28,1.025]);
    const richtung = new T.Vector3().setFromSphericalCoords(1,(90-h)*rad,a*rad);
    const basis = new T.Matrix4().lookAt(richtung,new T.Vector3(),kamera.up).transpose();
    const winkel = Math.tan(kamera.fov*rad/2);
    let abstand = 0;
    // Für die Gesamtansicht alle Teileboxen statt der leeren Ecken des Inselquaders einpassen.
    const punkt = new T.Vector3();
    function einpassen(b) {
      for (let i=0; i<8; i++) {
        punkt.set(i&1 ? b.max.x:b.min.x,i&2 ? b.max.y:b.min.y,i&4 ? b.max.z:b.min.z);
        punkt.sub(ziel).applyMatrix4(basis);
        abstand = Math.max(abstand,punkt.z+Math.max(Math.abs(punkt.x)/kamera.aspect,
          Math.abs(punkt.y)/(hoch ? .70 : .61))/winkel);
      }
    }
    if (id) einpassen(box);
    else for (const ex of exemplare) einpassen(ex.kasten.clone().applyMatrix4(ex.matrix).applyMatrix4(modell.matrixWorld));
    abstand *= rand;
    if (!id) {
      // Bei schrägem Blick ist die nähere Inselspitze größer. Den projizierten
      // Umriss in der freien Fläche zwischen Titel und Bedienelementen zentrieren.
      const grenzen = new T.Box2();
      for (const ex of exemplare) {
        const b = ex.kasten.clone().applyMatrix4(ex.matrix).applyMatrix4(modell.matrixWorld);
        for (let i=0;i<8;i++) {
          punkt.set(i&1 ? b.max.x:b.min.x,i&2 ? b.max.y:b.min.y,i&4 ? b.max.z:b.min.z);
          punkt.sub(ziel).applyMatrix4(basis);
          grenzen.expandByPoint(new T.Vector2(punkt.x,punkt.y).divideScalar(abstand-punkt.z));
        }
      }
      const m = grenzen.getCenter(new T.Vector2());
      ziel.add(new T.Vector3(m.x,m.y,0).multiplyScalar(abstand).applyMatrix4(basis.transpose()));
    }
    const start = performance.now(), von = kamera.position.clone(), alt = griff.target.clone();
    const bis = ziel.clone().addScaledVector(richtung,abstand);
    const animieren = sanft && !matchMedia('(prefers-reduced-motion: reduce)').matches;
    griff.minDistance = Math.min(abstand*.26, 310);
    griff.maxDistance = abstand*2;
    function schritt(t) {
      const f = animieren ? T.MathUtils.smoothstep(t-start,0,520) : 1;
      griff.target.lerpVectors(alt,ziel,f);
      kamera.position.lerpVectors(von,bis,f);
      griff.update();
      male();
      if (f<1) animation = requestAnimationFrame(schritt);
    }
    schritt(start);
  }
  function groesse() {
    const w=ort.clientWidth, h=ort.clientHeight;
    if (!w || !h) return;
    breite=w; hoehe=h;
    renderer.setPixelRatio(Math.min(devicePixelRatio,2,Math.sqrt(3000000/(w*h))));
    renderer.setSize(w,h,false);
    kamera.aspect = w/h;
    meer.material.uniforms.format.value = kamera.aspect;
    kamera.setViewOffset(w,h,0,-h*(kamera.aspect<1 ? .046 : .099),w,h);
    blick(stand,false);
  }
  function zoom(faktor) {
    stopp();
    kamera.position.sub(griff.target).multiplyScalar(faktor).add(griff.target);
    griff.update();
  }
  function drehe(x,y) {
    stopp();
    const s = new T.Spherical().setFromVector3(kamera.position.sub(griff.target));
    s.theta += x*rad;
    s.phi += y*rad;
    kamera.position.setFromSpherical(s).add(griff.target);
    griff.update();
  }
  // Im Lesemodus darf man direkt über dem Modell weiterscrollen.
  canvas.addEventListener('wheel',e => {
    if (!e.ctrlKey && !document.body.classList.contains('gross')) e.stopImmediatePropagation();
  },{capture:true, passive:true});
  griff.addEventListener('change',male);
  griff.addEventListener('start',stopp);
  $('kleiner').onclick=()=>zoom(1.24);
  $('groesser').onclick=()=>zoom(1/1.24);
  $('reset').onclick=()=>blick(stand);
  const tasten = {ArrowLeft:()=>drehe(-12,0), ArrowRight:()=>drehe(12,0), ArrowUp:()=>drehe(0,-8),
    ArrowDown:()=>drehe(0,8), '+':()=>zoom(.82), '-':()=>zoom(1.22), Home:()=>blick(stand)};
  canvas.addEventListener('keydown',e=>{
    if (Object.hasOwn(tasten,e.key)) { e.preventDefault(); tasten[e.key](); }
  });

  // Das tatsächlich sichtbare Teil entscheidet, auch nach Drehen und Zoomen.
  let start, finger = new Set();
  canvas.addEventListener('pointerdown',e => {
    finger.add(e.pointerId);
    start = finger.size===1 && e.button===0 ? [e.clientX,e.clientY] : null;
  });
  canvas.addEventListener('pointermove',e => {
    if (start && Math.hypot(e.clientX-start[0], e.clientY-start[1])>6) start=null;
  });
  canvas.addEventListener('pointercancel',e=>{ finger.delete(e.pointerId); start=null; });
  canvas.addEventListener('pointerup',e => {
    finger.delete(e.pointerId);
    if (!start) return;
    start=null;
    const r=canvas.getBoundingClientRect(), strahl=new T.Raycaster();
    strahl.setFromCamera({x:2*(e.clientX-r.left)/r.width-1,y:1-2*(e.clientY-r.top)/r.height},kamera);
    const hit=strahl.intersectObjects(modell.children,false)[0];
    const id=hit?.object.userData.orte[hit.instanceId];
    if (id) waehle(id);
  });
  let breite, hoehe;
  const beobachter = new ResizeObserver(()=>{
    if (breite !== ort.clientWidth || hoehe !== ort.clientHeight) groesse();
  });
  function abbruch() {
    fehler=true;
    stopp();
    cancelAnimationFrame(bild);
    beobachter.disconnect();
    griff.dispose();
    canvas.remove();
    ausfall();
  }
  canvas.addEventListener('webglcontextlost',abbruch);
  renderer.debug.onShaderError = () => { throw new Error('WebGL-Shader nicht verfügbar'); };
  groesse();
  ort.prepend(canvas);
  beobachter.observe(ort);
  return {blick, beleuchte, male};
}
