// Ein gemeinsames Bild für alle Sorten, einmalig aus den Formen des Modells berechnet.
// Bei Datensparmodus oder fehlendem WebGL bleiben die Farbmuster erhalten.
export async function teilbilder() {
  if (navigator.connection?.saveData) return;
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('webgl2', { alpha: true, antialias: true });
  if (!context) return;
  let renderer;
  try {
    const [T, formen, roh] = await Promise.all([
      import('../vendor/three.module.min.js'),
      fetch('daten/formen.json').then(r => r.json()),
      fetch('daten/formen.bin').then(r => r.arrayBuffer())
    ]);
    const sorten = new Map();
    for (const i of document.querySelectorAll('i[data-teil]')) {
      const nr = i.dataset.teil, farbe = i.style.backgroundColor;
      if (!formen[nr]) continue;
      const key = nr + farbe;
      if (!sorten.has(key)) sorten.set(key, { nr, farbe, felder: [] });
      sorten.get(key).felder.push(i);
    }
    const w = 120, h = 96, spalten = 16, reihen = Math.ceil(sorten.size / spalten);
    const szene = new T.Scene();
    const kamera = new T.OrthographicCamera(0, w * spalten, h * reihen, 0, 1, 1000);
    kamera.position.z = 500;
    const licht = new T.DirectionalLight('#fff8eb', 2.8);
    licht.position.set(-.6, 1, .6);
    szene.add(licht, new T.HemisphereLight('#ffffff', '#b6cee0', 1.65));
    const geometrien = new Map();
    const steine = [...sorten.values()];
    steine.forEach(({ nr, farbe }, k) => {
      if (!geometrien.has(nr)) {
        const [po, pn, io, inn] = formen[nr];
        const form = new T.BufferGeometry();
        form.setAttribute('position', new T.BufferAttribute(Float32Array.from(new Int16Array(roh, po, pn), v => v / 100), 3));
        form.setIndex(new T.BufferAttribute(new Uint16Array(roh, io, inn), 1));
        geometrien.set(nr, form);
      }
      const stoff = new T.MeshPhongMaterial({ color: farbe, side: T.DoubleSide, flatShading: true });
      const stein = new T.Mesh(geometrien.get(nr), stoff);
      stein.rotation.set(.55, -.62, 0);
      stein.rotateX(Math.PI);
      const box = new T.Box3().setFromObject(stein), groesse = box.getSize(new T.Vector3());
      const mass = Math.min((w - 14) / groesse.x, (h - 14) / groesse.y);
      stein.scale.setScalar(mass);
      stein.position.set((k % spalten + .5) * w, (reihen - Math.floor(k / spalten) - .5) * h, 0);
      stein.position.addScaledVector(box.getCenter(new T.Vector3()), -mass);
      szene.add(stein);
    });

    renderer = new T.WebGLRenderer({ canvas, context });
    renderer.setSize(spalten * w, reihen * h);
    renderer.render(szene, kamera);
    const blob = await new Promise(resolve => canvas.toBlob(resolve));
    if (!blob || context.isContextLost()) return;
    const url = URL.createObjectURL(blob);
    steine.forEach(({ felder }, k) => {
      const x = k % spalten / (spalten - 1) * 100;
      const y = Math.floor(k / spalten) / Math.max(1, reihen - 1) * 100;
      for (const feld of felder) {
        feld.style.background = `url(${url}) ${x}% ${y}% / ${spalten * 100}% ${reihen * 100}% no-repeat`;
        feld.classList.add('teilbild');
      }
    });
  } catch { /* Die Abbildungen sind optional. */ }
  finally {
    renderer?.dispose();
    context.getExtension('WEBGL_lose_context')?.loseContext();
  }
}
