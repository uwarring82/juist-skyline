// Gemeinsame Geometrie für die Anleitung und den Rundgang. Eine Instanz je Stein.
import * as T from '../vendor/three.module.min.js';

const hole = async f => { const a = await fetch('daten/' + f); if (!a.ok) throw new Error(f + ': ' + a.status); return a; };

export async function baueModell(seiten, teile, materialart, material, eigeneLagen) {
  const [lagen, formen, roh] = await Promise.all([
    eigeneLagen ?? hole('lagen.json').then(a => a.json()), hole('formen.json').then(a => a.json()), hole('formen.bin').then(a => a.arrayBuffer())]);
  const modell = new T.Group();

  // Exemplare nach Form (und durchsichtig/fest) ordnen; die Reihenfolge folgt den Blättern
  const gruppen = new Map(), exemplare = [];
  let k = 0;
  seiten.forEach((g, blatt) => g.items.forEach(([id]) => {
    const [, farbe, hex, nr] = teile[id], klar = farbe === 'Transparent', art = materialart(g.name, farbe, klar, lagen[k]), key = nr + ':' + art;
    if (!gruppen.has(key)) gruppen.set(key, { nr, klar, art, stuecke: [] });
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
    const stoff = material(gr.art, gr.klar);
    gr.netz = new T.InstancedMesh(form, stoff, gr.stuecke.length);
    gr.netz.frustumCulled = false;
    gr.stuecke.forEach((ex, i) => { gr.netz.setMatrixAt(i, ex.matrix); gr.netz.setColorAt(i, ex.farbe); ex.kasten = form.boundingBox; });
    modell.add(gr.netz);
  }
  return { modell, gruppen, exemplare };
}
