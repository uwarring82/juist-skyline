// Aus werkzeuge/sw.vorlage.js erzeugt. Speichert die Seite, damit sie nach dem ersten Laden ohne Netz läuft.
const VERSION = 'juist-3b276dc9bbbd';
const DATEIEN = ["./","anleitung.css","anleitung.html","bauraum.css","bauraum.html","bilder/modell-oben.png","bilder/modell.png","bilder/zeichen.svg","daten/formen.bin","daten/formen.json","daten/juist.ldr","daten/kurz.json","daten/lagen.json","daten/pick-a-brick.csv","daten/plan.json","daten/sortierliste.csv","daten/teileliste.csv","index.html","js/anleitung.js","js/archiv.js","js/baukern.js","js/bauraum.js","js/bestellung.mjs","js/insel.js","js/kueste.js","js/nordsee.js","js/oberflaeche.js","js/offline.js","js/raum.js","js/rundgang.js","js/sonne.mjs","js/sortierliste.js","js/steine.js","js/teilbilder.js","js/teileliste.js","kueste.css","leseseite.css","listen.css","projekt.html","rundgang.css","sehenswertes.html","skyline.html","sortierliste.html","stil.css","teileliste.html","vendor/LICENSE.three","vendor/OrbitControls.js","vendor/three.module.min.js","zeitreise.html"];

self.addEventListener('install', e => e.waitUntil(
  caches.open(VERSION)
    .then(c => c.addAll(DATEIEN.map(f => new Request(f, { cache: 'reload' }))))
    .then(() => self.skipWaiting())));

self.addEventListener('activate', e => e.waitUntil(
  caches.keys()
    .then(alle => Promise.all(alle.filter(k => k.startsWith('juist-') && k !== VERSION).map(k => caches.delete(k))))
    .then(() => self.clients.claim())));

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  e.respondWith(caches.open(VERSION).then(async c => {
    const treffer = await c.match(e.request, { ignoreSearch: true });
    if (treffer) return treffer;
    const antwort = await fetch(e.request);
    if (antwort.ok && antwort.status === 200) c.put(e.request, antwort.clone());
    return antwort;
  }));
});
