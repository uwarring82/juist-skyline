if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  navigator.serviceWorker.register('sw.js').then(() => navigator.serviceWorker.ready).then(() => {
    const m = document.getElementById('offline');
    if (m) m.textContent = 'Auf diesem Gerät gespeichert. Die Anleitung läuft jetzt auch ohne Netz.';
  }).catch(f => console.warn('Offline-Speicher nicht verfügbar', f));
}
