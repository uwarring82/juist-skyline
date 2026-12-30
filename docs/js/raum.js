// 3D-Zustand des Modells: jede Teileform einmal, alle Exemplare als Instanzen in Baureihenfolge.
import * as T from '../vendor/three.module.min.js';
import { OrbitControls } from '../vendor/OrbitControls.js';

import { baueModell } from './steine.js';
const BLASS = new T.Color('#dfe6e8');

export async function baueRaum(ort, seiten, teile, referenz) {
  const { modell, gruppen, exemplare } = await baueModell(seiten, teile,
    (_, __, klar) => klar,
    (_, klar) => new T.MeshStandardMaterial({ roughness: klar ? .24 : .54, flatShading: true, side: T.DoubleSide, transparent: klar, opacity: klar ? .55 : 1 }), referenz?.lagen);
  // Bei der georeferenzierten Karte wächst die Zeilennummer nach Süden.
  if (referenz?.nordenOben) modell.scale.z = -1;
  const renderer = new T.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  ort.append(renderer.domElement);
  renderer.domElement.setAttribute('role', 'img');
  renderer.domElement.setAttribute('aria-label', 'Drehbares 3D-Modell im Zustand nach diesem Schritt');
  const szene = new T.Scene();
  szene.background = new T.Color('#f3f5f4');
  szene.add(new T.HemisphereLight('#ffffff', '#b9c0c4', 1.65));
  const sonne = new T.DirectionalLight('#ffffff', 2.2);
  sonne.position.set(-.45, 1, .75);
  szene.add(sonne);
  szene.add(modell);
  const rahmen = new T.LineSegments(new T.BufferGeometry(), new T.LineBasicMaterial({ color: '#ee7000', depthTest: false, transparent: true }));
  rahmen.renderOrder = 2;
  rahmen.frustumCulled = false;
  modell.add(rahmen);

  const kamera = new T.PerspectiveCamera(28, 1, 5, 20000);
  const griff = new OrbitControls(kamera, renderer.domElement);
  griff.minDistance = 60;
  griff.maxDistance = 9000;
  let bestellt = false;
  const male = () => { if (bestellt) return; bestellt = true; requestAnimationFrame(() => { bestellt = false; renderer.render(szene, kamera); }); };
  griff.addEventListener('change', male);

  const ecken = b => [0, 1, 2, 3, 4, 5, 6, 7].map(i => new T.Vector3(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z));
  const KANTEN = [0, 1, 2, 3, 4, 5, 6, 7, 0, 2, 1, 3, 4, 6, 5, 7, 0, 4, 1, 5, 2, 6, 3, 7];
  const insel = new T.Box3();
  for (const ex of exemplare) for (const p of ecken(ex.kasten)) insel.expandByPoint(p.applyMatrix4(ex.matrix));

  const auswahl = zustand => zustand.index >= 0
    ? exemplare.filter(ex => ex.blatt === zustand.blatt)[zustand.index] : null;
  let stand = null, blick = '';
  function richte() {
    const box = new T.Box3();
    if (stand.ganz) box.copy(insel);
    else {
      const einzel = auswahl(stand);
      for (const ex of exemplare) {
        if (ex.blatt !== stand.blatt || (einzel ? einzel !== ex : stand.gewaehlt && ex.id !== stand.gewaehlt)) continue;
        for (const p of ecken(ex.kasten)) box.expandByPoint(p.applyMatrix4(ex.matrix));
      }
    }
    if (!stand.ganz) box.expandByScalar(60);
    modell.updateMatrixWorld();
    const mitte = box.getCenter(new T.Vector3()).applyMatrix4(modell.matrixWorld);
    const richtung = new T.Vector3(-.12, .8, 1).normalize();
    // Abstand so wählen, dass alle acht Ecken im Bild liegen
    kamera.position.copy(mitte).add(richtung);
    kamera.lookAt(mitte);
    const zurueck = kamera.quaternion.clone().invert(), h = Math.tan(kamera.fov * Math.PI / 360), w = h * kamera.aspect;
    let abstand = 0;
    for (const p of ecken(box)) {
      p.applyMatrix4(modell.matrixWorld).sub(mitte).applyQuaternion(zurueck);
      abstand = Math.max(abstand, p.z + Math.abs(p.x) / w, p.z + Math.abs(p.y) / h);
    }
    kamera.position.copy(mitte).addScaledVector(richtung, abstand * 1.04);
    griff.target.copy(mitte);
    griff.update();
  }
  let bauGroesse = null;
  function groesse() {
    const { clientWidth: b, clientHeight: h } = ort;
    if (!b || !h) return;
    renderer.setSize(b, h);
    kamera.aspect = b / h;
    kamera.updateProjectionMatrix();
    if (stand) richte();
    if (bauGroesse) bauGroesse();
    male();
  }
  new ResizeObserver(groesse).observe(ort);

  function zeige(neu) {
    stand = neu;
    // LDraw misst y nach unten. Für die Unterseite bleibt das Modell gewendet wie auf dem Tisch.
    modell.rotation.x = neu.unten ? 0 : Math.PI;
    const linien = [], farbe = new T.Color();
    const einzel = auswahl(neu);
    for (const gr of gruppen.values()) {
      let n = 0;
      for (const ex of gr.stuecke) {
        if (ex.blatt > neu.blatt) break;
        const jetzt = ex.blatt === neu.blatt && (einzel ? einzel === ex : !neu.gewaehlt || ex.id === neu.gewaehlt);
        gr.netz.setColorAt(n++, jetzt || neu.echt ? ex.farbe : farbe.copy(ex.farbe).lerp(BLASS, .27));
        if (jetzt) { const e = ecken(ex.kasten).map(p => p.applyMatrix4(ex.matrix)); for (const i of KANTEN) linien.push(e[i].x, e[i].y, e[i].z); }
      }
      gr.netz.count = n;
      gr.netz.visible = n > 0;
      gr.netz.instanceColor.needsUpdate = true;
    }
    rahmen.geometry.dispose();
    rahmen.geometry = new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(linien, 3));
    // Eine selbst gedrehte Ansicht bleibt beim Blättern erhalten, solange die ganze Insel gezeigt wird
    const jetztBlick = [neu.ganz, neu.unten, neu.ganz ? '' : [neu.blatt, neu.gewaehlt, neu.index].join('/')].join();
    if (jetztBlick !== blick) { blick = jetztBlick; richte(); }
    male();
  }
  groesse();
  return { zeige, reset: () => { richte(); male(); }, zaehle: () => [...gruppen.values()].reduce((s, g) => s + g.netz.count, 0),
    bauraum: () => bauAnsicht({ gruppen, exemplare, modell, kamera, griff, renderer, male, ecken, KANTEN, insel,
      beiGroesse: f => { bauGroesse = f; } }) };
}

function bauAnsicht({ gruppen, exemplare, modell, kamera, griff, renderer, male, ecken, KANTEN, insel, beiGroesse }) {
  let stand, ziele = [], flug = 0;
  const reduziert = matchMedia('(prefers-reduced-motion: reduce)');
  const geister = new T.Group();
  modell.add(geister);
  const stoff = new T.MeshBasicMaterial({ color: '#edf2f2', transparent: true, opacity: .48, depthTest: false, depthWrite: false, side: T.DoubleSide });
  const rand = new T.LineBasicMaterial({ color: '#ee7000', depthTest: false, depthWrite: false, transparent: true });
  const kanten = new Map();
  for (const gr of gruppen.values()) {
    kanten.set(gr, new T.EdgesGeometry(gr.netz.geometry));
    gr.stuecke.forEach(ex => { ex.gruppe = gr; });
  }
  const jeBlatt = new Map();
  for (const ex of exemplare) {
    if (!jeBlatt.has(ex.blatt)) jeBlatt.set(ex.blatt, []);
    ex.item = jeBlatt.get(ex.blatt).length;
    jeBlatt.get(ex.blatt).push(ex);
  }
  function rahme(weich = true) {
    if (!stand) return;
    cancelAnimationFrame(flug);
    const box = new T.Box3();
    if (stand.ganz) box.copy(insel);
    else for (const ex of jeBlatt.get(stand.blatt)) for (const p of ecken(ex.kasten)) box.expandByPoint(p.applyMatrix4(ex.matrix));
    box.expandByScalar(stand.ganz ? 0 : 60);
    modell.updateMatrixWorld(true);
    const mitte = box.getCenter(new T.Vector3()).applyMatrix4(modell.matrixWorld);
    const richtung = kamera.position.clone().sub(griff.target).normalize();
    if (!richtung.lengthSq()) richtung.set(-.12, .8, 1).normalize();
    const probe = kamera.clone();
    probe.position.copy(mitte).add(richtung); probe.lookAt(mitte);
    const q = probe.quaternion.clone().invert(), h = Math.tan(kamera.fov * Math.PI / 360), w = h * kamera.aspect;
    let abstand = 60;
    for (const p of ecken(box)) {
      p.applyMatrix4(modell.matrixWorld).sub(mitte).applyQuaternion(q);
      abstand = Math.max(abstand, p.z + Math.abs(p.x) / w, p.z + Math.abs(p.y) / h);
    }
    const ziel = mitte.clone().addScaledVector(richtung, abstand * 1.04), von = kamera.position.clone(), alt = griff.target.clone(), zeit = performance.now();
    const lauf = jetzt => {
      const t = !weich || reduziert.matches ? 1 : Math.min(1, (jetzt - zeit) / 280), s = t * t * (3 - 2 * t);
      kamera.position.lerpVectors(von, ziel, s); griff.target.lerpVectors(alt, mitte, s); griff.update(); male();
      if (t < 1) flug = requestAnimationFrame(lauf);
    };
    lauf(zeit);
  }
  griff.addEventListener('start', () => cancelAnimationFrame(flug));
  beiGroesse(() => rahme(false));
  function zeige(neu) {
    const wechsel = !stand || stand.blatt !== neu.blatt || stand.ganz !== neu.ganz;
    stand = neu;
    modell.rotation.x = neu.unten ? 0 : Math.PI;
    // Die sichtbaren Instanzen werden gepackt: innerhalb eines Blatts ist die Reihenfolge frei.
    for (const gr of gruppen.values()) {
      let n = 0;
      for (const ex of gr.stuecke) if (ex.blatt < neu.blatt || (ex.blatt === neu.blatt && neu.gesetzt.includes(ex.item))) {
        gr.netz.setMatrixAt(n, ex.matrix); gr.netz.setColorAt(n++, ex.farbe);
      }
      gr.netz.count = n; gr.netz.visible = n > 0;
      gr.netz.instanceMatrix.needsUpdate = true; gr.netz.instanceColor.needsUpdate = true;
    }
    geister.clear();
    ziele = jeBlatt.get(neu.blatt).filter(ex => ex.id === neu.gewaehlt && !neu.gesetzt.includes(ex.item));
    for (const ex of ziele) {
      const mesh = new T.Mesh(ex.gruppe.netz.geometry, stoff), linie = new T.LineSegments(kanten.get(ex.gruppe), rand);
      mesh.userData.item = ex.item;
      for (const obj of [mesh, linie]) { obj.matrixAutoUpdate = false; obj.matrix.copy(ex.matrix); obj.renderOrder = obj === mesh ? 3 : 4; geister.add(obj); }
    }
    if (wechsel) rahme(!!kamera.position.lengthSq());
    male();
  }
  function projiziere() {
    modell.updateMatrixWorld(true); kamera.updateMatrixWorld(true);
    const r = renderer.domElement.getBoundingClientRect();
    const punkt = p => { p.applyMatrix4(modell.matrixWorld).project(kamera); return { x: r.left + (p.x + 1) * r.width / 2, y: r.top + (1 - p.y) * r.height / 2, z: p.z }; };
    return ziele.map(ex => {
      const p = punkt(ex.kasten.getCenter(new T.Vector3()).applyMatrix4(ex.matrix));
      const e = ecken(ex.kasten).map(v => punkt(v.applyMatrix4(ex.matrix)));
      return { item: ex.item, ...p, links: Math.min(...e.map(v => v.x)), rechts: Math.max(...e.map(v => v.x)), oben: Math.min(...e.map(v => v.y)), unten: Math.max(...e.map(v => v.y)) };
    }).filter(p => p.z >= -1 && p.z <= 1 && p.rechts > r.left && p.links < r.right && p.unten > r.top && p.oben < r.bottom);
  }
  const strahl = new T.Raycaster();
  function strahle(x, y) {
    const r = renderer.domElement.getBoundingClientRect();
    strahl.setFromCamera(new T.Vector2((x - r.left) / r.width * 2 - 1, 1 - (y - r.top) / r.height * 2), kamera);
  }
  function trifft(x, y) {
    modell.updateMatrixWorld(true); kamera.updateMatrixWorld(true); strahle(x, y);
    return strahl.intersectObjects(geister.children.filter(o => o.isMesh), false)[0]?.object.userData.item;
  }
  function lagen() {
    const aus = [], m = new T.Matrix4(), c = new T.Color();
    for (const gr of gruppen.values()) for (let i = 0; i < gr.netz.count; i++) {
      gr.netz.getMatrixAt(i, m); gr.netz.getColorAt(i, c);
      const e = m.elements;
      aus.push([gr.nr, '#' + c.getHexString(), e[12], e[13], e[14], e[0], e[4], e[8], e[1], e[5], e[9], e[2], e[6], e[10]]);
    }
    return aus;
  }
  let getragen = null;
  function trage(id, x, y) {
    if (!id) { if (getragen) { modell.remove(getragen); getragen.material.dispose(); getragen = null; male(); } return; }
    const ex = ziele.find(e => e.id === id);
    if (!ex) return;
    if (!getragen) {
      getragen = new T.Mesh(ex.gruppe.netz.geometry, stoff.clone());
      getragen.material.color.copy(ex.farbe); getragen.matrixAutoUpdate = false; getragen.renderOrder = 5; modell.add(getragen);
    }
    strahle(x, y);
    const ebene = new T.Plane().setFromNormalAndCoplanarPoint(kamera.getWorldDirection(new T.Vector3()), griff.target), p = new T.Vector3();
    if (strahl.ray.intersectPlane(ebene, p)) {
      modell.worldToLocal(p);
      const mitte = ex.kasten.getCenter(new T.Vector3()).applyMatrix4(ex.matrix);
      getragen.matrix.copy(ex.matrix); getragen.matrix.elements[12] += p.x - mitte.x;
      getragen.matrix.elements[13] += p.y - mitte.y; getragen.matrix.elements[14] += p.z - mitte.z;
      male();
    }
  }
  return { zeige, projiziere, trifft, lagen, trage, canvas: renderer.domElement,
    werte: () => ({ aufrufe: renderer.info.render.calls, dreiecke: renderer.info.render.triangles, geometrien: renderer.info.memory.geometries, texturen: renderer.info.memory.textures }) };
}
