// Ortsmitte Juist (GeoNames, CC BY 4.0) https://www.geonames.org/2894569/juist.html
export const BREITE = 53.67787, LAENGE = 6.99575;
const rad = Math.PI / 180;
const phi = BREITE * rad;
const j2000 = Date.UTC(2000, 0, 1, 12);

// Näherung nach US Naval Observatory, UTC als Näherung für UT1.
// https://aa.usno.navy.mil/faq/sun_approx und https://aa.usno.navy.mil/faq/alt_az
// Sonnenmitte ohne Refraktion, Höhe in Grad, Azimut von Nord über Ost.
export function sonne(date) {
  const tage = (date.getTime() - j2000) / 86400000;
  const anomalie = (357.529 + 0.98560028 * tage) * rad;
  const mittel = (280.459 + 0.98564736 * tage) % 360;
  const laenge = (mittel + 1.915 * Math.sin(anomalie) + 0.020 * Math.sin(2 * anomalie)) * rad;
  const neigung = (23.439 - 0.00000036 * tage) * rad;
  const alpha = Math.atan2(Math.cos(neigung) * Math.sin(laenge), Math.cos(laenge));
  const delta = Math.asin(Math.sin(neigung) * Math.sin(laenge));

  // J2000 beginnt um 12 UTC. Der Tagesbruchteil zählt ab Mittag.
  const zeitgleichung = mittel * rad - alpha;
  const h = ((tage % 1) * 360 + LAENGE) * rad + zeitgleichung;
  const hoehe = Math.asin(Math.sin(phi) * Math.sin(delta) +
    Math.cos(phi) * Math.cos(delta) * Math.cos(h));
  const azimut = Math.atan2(-Math.sin(h), Math.cos(phi) * Math.tan(delta) - Math.sin(phi) * Math.cos(h));
  return { hoehe: hoehe / rad, azimut: (azimut / rad + 360) % 360 };
}

// Für Juist liegen beide Horizontdurchgänge im selben UTC-Tag. Standardhorizont
// nach USNO (Sonnenradius und mittlere Refraktion), https://aa.usno.navy.mil/faq/RST_defs
export function tageszeiten(datum) {
  const nullUhr = Date.UTC(datum.getUTCFullYear(),datum.getUTCMonth(),datum.getUTCDate());
  function grenze(von,bis,danach) {
    while (bis-von > 1/60) {
      const t = (von+bis)/2;
      if (danach(sonne(new Date(nullUhr+t*60000)))) bis=t;
      else von=t;
    }
    return Math.round((von+bis)/2);
  }
  return [
    grenze(0,600,s=>s.hoehe >= -50/60),
    grenze(600,780,s=>s.azimut >= 180),
    grenze(780,1440,s=>s.hoehe <= -50/60)
  ];
}
