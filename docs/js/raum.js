// 3D-Zustand des Modells: jede Teileform einmal, alle Exemplare als Instanzen in Baureihenfolge.
import * as T from '../vendor/three.module.min.js';
import { OrbitControls } from '../vendor/OrbitControls.js';

const hole = async f => { const a = await fetch('daten/' + f); if (!a.ok) throw new Error(f + ': ' + a.status); return a; };
const BLASS = new T.Color('#dfe6e8');

export async function baueRaum(ort, seiten, teile) {
  const [lagen, formen, roh] = await Promise.all([
    hole('lagen.json').then(a => a.json()), hole('formen.json').then(a => a.json()), hole('formen.bin').then(a => a.arrayBuffer())]);
  const renderer = new T.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  ort.append(renderer.domElement);
  renderer.domElement.setAttribute('role', 'img');
  renderer.domElement.setAttribute('aria-label', 'Drehbares 3D-Modell im Zustand nach diesem Schritt');
  const szene = new T.Scene();
  szene.background = new T.Color('#eef1f1');
  szene.add(new T.HemisphereLight('#ffffff', '#b9c0c4', 2.1));
  const sonne = new T.DirectionalLight('#ffffff', 2.2);
  sonne.position.set(-.45, 1, .75);
  szene.add(sonne);
  const modell = new T.Group();
  szene.add(modell);

  // Exemplare nach Form (und durchsichtig/fest) ordnen; die Reihenfolge folgt den Blättern
  const gruppen = new Map(), exemplare = [];
  let k = 0;
  seiten.forEach((g, blatt) => g.items.forEach(([id]) => {
    const [, farbe, hex, nr] = teile[id], klar = farbe === 'Transparent', key = nr + klar;
    if (!gruppen.has(key)) gruppen.set(key, { nr, klar, stuecke: [] });
    const [x, y, z, a, b, c, d, e, f, p, q, r] = lagen[k++];
    const ex = { id, blatt, farbe: new T.Color(hex), matrix: new T.Matrix4().set(a, b, c, x, d, e, f, y, p, q, r, z, 0, 0, 0, 1) };
    gruppen.get(key).stuecke.push(ex);
    exemplare.push(ex);
  }));
  for (const gr of gruppen.values()) {
    const [po, pn, io, inn] = formen[gr.nr];
    const form = new T.BufferGeometry();
    form.setAttribute('position', new T.BufferAttribute(Float32Array.from(new Int16Array(roh, po, pn), v => v / 100), 3));
    form.setIndex(new T.BufferAttribute(new Uint16Array(roh, io, inn), 1));
    form.computeBoundingBox();
    const stoff = new T.MeshLambertMaterial({ flatShading: true, side: T.DoubleSide, transparent: gr.klar, opacity: gr.klar ? .55 : 1 });
    gr.netz = new T.InstancedMesh(form, stoff, gr.stuecke.length);
    gr.netz.frustumCulled = false;
    gr.stuecke.forEach((ex, i) => { gr.netz.setMatrixAt(i, ex.matrix); gr.netz.setColorAt(i, ex.farbe); ex.kasten = form.boundingBox; });
    modell.add(gr.netz);
  }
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

  let stand = null, blick = '';
  function richte() {
    const box = new T.Box3();
    if (stand.ganz) box.copy(insel);
    else for (const ex of exemplare) if (ex.blatt === stand.blatt && (!stand.gewaehlt || ex.id === stand.gewaehlt)) for (const p of ecken(ex.kasten)) box.expandByPoint(p.applyMatrix4(ex.matrix));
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
  function groesse() {
    const { clientWidth: b, clientHeight: h } = ort;
    if (!b || !h) return;
    renderer.setSize(b, h);
    kamera.aspect = b / h;
    kamera.updateProjectionMatrix();
    if (stand) richte();
    male();
  }
  new ResizeObserver(groesse).observe(ort);

  function zeige(neu) {
    stand = neu;
    // LDraw misst y nach unten. Für die Unterseite bleibt das Modell gewendet wie auf dem Tisch.
    modell.rotation.x = neu.unten ? 0 : Math.PI;
    const linien = [], farbe = new T.Color();
    for (const gr of gruppen.values()) {
      let n = 0;
      for (const ex of gr.stuecke) {
        if (ex.blatt > neu.blatt) break;
        const jetzt = ex.blatt === neu.blatt && (!neu.gewaehlt || ex.id === neu.gewaehlt);
        gr.netz.setColorAt(n++, jetzt || neu.echt ? ex.farbe : farbe.copy(ex.farbe).lerp(BLASS, .58));
        if (jetzt) { const e = ecken(ex.kasten).map(p => p.applyMatrix4(ex.matrix)); for (const i of KANTEN) linien.push(e[i].x, e[i].y, e[i].z); }
      }
      gr.netz.count = n;
      gr.netz.visible = n > 0;
      gr.netz.instanceColor.needsUpdate = true;
    }
    rahmen.geometry.dispose();
    rahmen.geometry = new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(linien, 3));
    // Eine selbst gedrehte Ansicht bleibt beim Blättern erhalten, solange die ganze Insel gezeigt wird
    const jetztBlick = [neu.ganz, neu.unten, neu.ganz ? '' : neu.blatt + neu.gewaehlt].join();
    if (jetztBlick !== blick) { blick = jetztBlick; richte(); }
    male();
  }
  groesse();
  return { zeige, zaehle: () => [...gruppen.values()].reduce((s, g) => s + g.netz.count, 0) };
}
