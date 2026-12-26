export const start = () => ({ v: 1, blatt: 0, gesetzt: [], fertig: false });
export const kopie = z => ({ ...z, gesetzt: [...z.gesetzt] });
export function gueltig(z, seiten) {
  return !!z && Object.keys(z).sort().join() === 'blatt,fertig,gesetzt,v' && z.v === 1 &&
    Number.isInteger(z.blatt) && z.blatt >= 0 && z.blatt < seiten.length && typeof z.fertig === 'boolean' &&
    Array.isArray(z.gesetzt) && new Set(z.gesetzt).size === z.gesetzt.length &&
    z.gesetzt.every(i => Number.isInteger(i) && i >= 0 && i < seiten[z.blatt].items.length) &&
    (!z.fertig || (z.blatt === seiten.length - 1 && z.gesetzt.length === seiten[z.blatt].items.length));
}
export function lade(text, seiten) {
  try { const z = JSON.parse(text); return gueltig(z, seiten) ? kopie(z) : start(); } catch { return start(); }
}
export function speichere(z, seiten) {
  if (!gueltig(z, seiten)) throw new Error('Ungültiger Baustand');
  return JSON.stringify(z);
}
export const offen = (z, seiten, id = '') => seiten[z.blatt].items.map((p, i) => i).filter(i => !z.gesetzt.includes(i) && (!id || seiten[z.blatt].items[i][0] === id));
export function weiter(z, seiten) {
  if (z.fertig || offen(z, seiten).length) return kopie(z);
  return z.blatt === seiten.length - 1 ? { ...kopie(z), fertig: true } : { ...start(), blatt: z.blatt + 1 };
}
export function setze(z, seiten, item) {
  if (z.fertig || !offen(z, seiten).includes(item)) return kopie(z);
  return { ...z, gesetzt: [...z.gesetzt, item] };
}
export function zurueck(z, seiten) {
  if (z.gesetzt.length) return { ...z, fertig: false, gesetzt: z.gesetzt.slice(0, -1) };
  if (!z.blatt) return kopie(z);
  return { ...start(), blatt: z.blatt - 1, gesetzt: seiten[z.blatt - 1].items.map((p, i) => i).slice(0, -1) };
}
export function springe(blatt, seiten) {
  if (!Number.isInteger(blatt) || !seiten[blatt]) throw new Error('Unbekanntes Blatt');
  return { ...start(), blatt };
}
