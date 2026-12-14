import { noiseTile } from "slop3.js/materials/tile-noise";
import { Color } from "three";

type Pinsel = CanvasRenderingContext2D;

/** Keep the decoration independent of the random selection of neighbouring notes. */
export function stil(pfad: string) {
  let wert = 0;
  for (const zeichen of pfad) wert = Math.imul(wert, 31) + zeichen.charCodeAt(0);
  return (wert >>> 0) % 3;
}

function gewebe() {
  const stoff = document.createElement("canvas");
  stoff.width = stoff.height = 256;
  const g = stoff.getContext("2d")!;
  const bild = g.createImageData(256, 256);
  const korn = noiseTile(256, [
    { cells: 6, seed: 28, weight: .23 },
    { cells: 48, seed: 3, weight: .2 },
    { cells: 246, seed: 17, weight: .57 },
  ]);
  for (const [i, wert] of korn.entries()) {
    const faden = (i % 3 === 0 ? 8 : -4) + (i & 256 ? 6 : -6);
    const ton = 128 + (wert - 128) * .6 + faden;
    bild.data.set([ton, ton, ton, 255], 4 * i);
  }
  g.putImageData(bild, 0, 0);
  return stoff;
}

const stoff = gewebe();
const blatt = new Path2D("M0 0 Q-12 -12 0 -29 Q12 -12 0 0");
const ranke = new Path2D("M0 51 C5 27 47 38 39 9 C35 -5 18 1 23 10 Q26 16 31 10");
const bogen = new Path2D("M0 -80 C14 -40 64 -46 64 0 C64 46 14 40 0 80");

/** Mirror one half of a woven repeat around its stem. */
function motiv(g: Pinsel, art: number) {
  for (const seite of [-1, 1]) {
    g.save();
    g.scale(seite, 1);
    g.stroke(bogen);
    if (art !== 1) g.stroke(ranke);
    if (art === 2) {
      g.scale(.89, .89);
      g.stroke(bogen);
    }
    const anzahl = art === 1 ? 5 : 3;
    for (let i = 0; i < anzahl; i++) {
      g.save();
      g.translate(2 + 2 * i, (art === 1 ? 14 : -5) + 4 * i);
      g.rotate(.16 + i * .24);
      g.scale(.78, 1.65 - i * .22);
      g.fill(blatt);
      g.restore();
    }
    g.restore();
  }
  g.beginPath();
  g.ellipse(0, art === 1 ? 28 : 10, 4, 7, 0, 0, Math.PI * 2);
  g.fill();
}

function damast(g: Pinsel, breite: number, hoehe: number, art: number) {
  g.save();
  g.scale(breite / 512, breite / 512);
  g.lineWidth = 2.2;
  for (let y = 0; y < hoehe * 512 / breite + 80; y += 160) {
    for (let x = 0; x <= 512; x += 128) {
      g.save();
      g.translate(x, y);
      g.strokeStyle = g.fillStyle = "rgba(25,12,7,.20)";
      motiv(g, art);
      g.translate(0, -1.6);
      g.strokeStyle = g.fillStyle = "rgba(255,233,188,.17)";
      motiv(g, art);
      g.restore();
    }
  }
  g.restore();
}

/** One four-metre repeat, with the woven field confined between cornice and skirting. */
export function tapete(g: Pinsel, w: number, h: number, farbe: string, H: number, gesims: number, art: number) {
  const y = (1 - gesims / H) * h, sockel = (1 - .16 / H) * h;
  const ton = (f: number) => "#" + new Color(farbe).multiplyScalar(f).getHexString();
  const kalk = g.createLinearGradient(0, 0, 0, y);
  kalk.addColorStop(0, "#f6f1e9");
  kalk.addColorStop(1, "#ddd6ca");
  g.fillStyle = kalk;
  g.fillRect(0, 0, w, h);
  g.save();
  g.translate(0, y);
  g.beginPath();
  g.rect(0, 0, w, sockel - y);
  g.clip();
  const samt = g.createLinearGradient(0, 0, 0, sockel - y);
  samt.addColorStop(0, ton(.68));
  samt.addColorStop(.06, ton(1.04));
  samt.addColorStop(.56, ton(.94));
  samt.addColorStop(1, ton(.56));
  g.fillStyle = samt;
  g.fillRect(0, 0, w, h);
  damast(g, w, sockel - y, art);
  g.globalCompositeOperation = "soft-light";
  g.globalAlpha = .76;
  g.fillStyle = g.createPattern(stoff, "repeat")!;
  g.fillRect(0, 0, w, h);
  g.restore();
  g.fillStyle = "#372a20";
  g.fillRect(0, sockel, w, h - sockel);
  for (const kante of [y + 24, sockel - 9]) {
    g.fillStyle = ton(.46);
    g.fillRect(0, kante - 4, w, 8);
    g.fillStyle = "#c9a569";
    g.fillRect(0, kante - 3, w, 1);
    g.fillRect(0, kante + 2, w, 1);
    for (let x = 0; x < w; x += 16) g.fillRect(x, kante - 1, 3, 2);
  }
}
