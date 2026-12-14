const RAD = Math.PI / 180;
const BREITE = 50 * RAD;
const SYNODISCH = 29.530588853;
const NEUMOND = Date.UTC(2000, 0, 6, 18, 14);

/** Use the visitor's wall clock including DST, without requesting a location. */
export function stand(jetzt: Date) {
  const stunden = jetzt.getHours() + jetzt.getMinutes() / 60 + jetzt.getSeconds() / 3600;
  const j = jetzt.getFullYear();
  const tag = (Date.UTC(j, jetzt.getMonth(), jetzt.getDate()) - Date.UTC(j, 0, 0)) / 864e5;
  const dek = -23.44 * RAD * Math.cos(2 * Math.PI * (tag + 10) / 365);
  const H = (stunden - 12) * 15 * RAD;
  const phase = (((jetzt.getTime() - NEUMOND) / 864e5 / SYNODISCH) % 1 + 1) % 1;
  return { H, dek, phase };
}

/** Lift the visible arc into the roof opening while keeping sunrise and sunset at the horizon. */
export function richtung(H: number, dek: number) {
  const ost = -Math.cos(dek) * Math.sin(H);
  const nord = Math.sin(dek) * Math.cos(BREITE) - Math.cos(dek) * Math.cos(H) * Math.sin(BREITE);
  const hoch = Math.sin(dek) * Math.sin(BREITE) + Math.cos(dek) * Math.cos(H) * Math.cos(BREITE);
  const y = hoch * (1 + 4 * Math.min(1, Math.max(0, hoch / .2)));
  const laenge = Math.hypot(ost, y, nord);
  return { x: ost / laenge, y: y / laenge, z: -nord / laenge };
}
