// Löst ein LDraw-Teil in Dreiecke auf. <ordner> enthält index.json (Dateiname -> Bündel) und die Bündel <n>.json.
import fs from 'node:fs';
import path from 'node:path';

const toolset = path.resolve(import.meta.dirname, '..', process.env.SKYLINE_TOOLSET || '../skyline-toolset');
export const farbcodes = JSON.parse(fs.readFileSync(path.join(toolset, 'skyline/ldrawfarben.json'), 'utf8'));

export function teilflaechen(ordner) {
  const index = JSON.parse(fs.readFileSync(path.join(ordner, 'index.json'), 'utf8'));
  const buendel = new Map();
  function quelltext(name) {
    const b = index[name];
    if (!buendel.has(b)) buendel.set(b, JSON.parse(fs.readFileSync(path.join(ordner, b + '.json'), 'utf8')));
    return buendel.get(b)[name];
  }
  const EINHEIT = [0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1]; // x y z, dann 3×3 zeilenweise
  const punkt = (m, x, y, z) => [
    m[0] + m[3] * x + m[4] * y + m[5] * z, m[1] + m[6] * x + m[7] * y + m[8] * z, m[2] + m[9] * x + m[10] * y + m[11] * z];
  function mal(m, n) {
    const e = [...punkt(m, n[0], n[1], n[2])];
    for (let z = 0; z < 3; z++) for (let s = 0; s < 3; s++) {
      e.push(m[3 + 3 * z] * n[3 + s] + m[4 + 3 * z] * n[6 + s] + m[5 + 3 * z] * n[9 + s]);
    }
    return e;
  }
  return function flaechen(teil) {
    const aus = [];
    (function lauf(name, m, ahnen) {
      if (ahnen.includes(name)) throw new Error('Zyklischer Verweis: ' + name);
      for (const zeile of quelltext(name).split(/\r?\n/)) {
        const f = zeile.trim().split(/\s+/);
        if (f[0] === '3' || f[0] === '4') {
          const v = f.slice(2).map(Number), p = [];
          for (let k = 0; k < +f[0]; k++) p.push(punkt(m, v[3 * k], v[3 * k + 1], v[3 * k + 2]));
          aus.push([...p[0], ...p[1], ...p[2]]);
          if (f[0] === '4') aus.push([...p[0], ...p[2], ...p[3]]);
        } else if (f[0] === '1') {
          const ziel = f.slice(14).join(' ').toLowerCase().replaceAll('\\', '/');
          const eltern = name.slice(0, name.lastIndexOf('/') + 1);
          const kind = [eltern + ziel, 'parts/' + ziel, 'p/' + ziel].find(k => Object.hasOwn(index, k));
          if (!kind) throw new Error('Fehlender Verweis ' + ziel);
          lauf(kind, mal(m, f.slice(2, 14).map(Number)), [...ahnen, name]);
        }
      }
    })('parts/' + teil, EINHEIT, []);
    if (!aus.length) throw new Error('Keine Flächen: ' + teil);
    return aus;
  };
}
