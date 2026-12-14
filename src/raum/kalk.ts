import { noiseTile } from "slop3.js/materials/tile-noise";

/** A single seamless tile supplies both trowel strokes and fine mineral grains. */
function putz() {
  const seite = 256;
  const korn = noiseTile(seite, [
    { cells: 5, seed: 48, weight: .32 },
    { cells: 19, seed: 7, weight: .23 },
    { cells: 72, seed: 15, weight: .18 },
    { cells: 241, seed: 26, weight: .27 },
  ]);
  const tile = document.createElement("canvas");
  tile.width = tile.height = seite;
  const ctx = tile.getContext("2d")!;
  const bild = ctx.createImageData(seite, seite);
  for (const [i, wert] of korn.entries()) {
    const rechts = (i + 1) % seite === 0 ? i + 1 - seite : i + 1;
    const licht = (wert - korn[rechts]) * .65;
    const ton = 129 + (wert - 127) * .65 + licht;
    bild.data.set([ton + 2, ton, ton - 4, 255], 4 * i);
  }
  ctx.putImageData(bild, 0, 0);
  return tile;
}

const muster = putz();

export function kalk(g: CanvasRenderingContext2D, w: number, h: number) {
  g.save();
  g.globalCompositeOperation = "soft-light";
  g.globalAlpha = .82;
  g.fillStyle = g.createPattern(muster, "repeat")!;
  g.fillRect(0, 0, w, h);
  g.restore();
}

/** Recessed panels with contrasting bevels and a narrow gilded inner lip. */
export function kassette(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
  const k = Math.min(w, h) * .078;
  g.save();
  g.translate(x, y);
  g.fillStyle = "#fff6e4";
  g.fillRect(0, 0, w, h);
  g.beginPath();
  g.moveTo(0, 0); g.lineTo(w, 0); g.lineTo(w-k, k);
  g.lineTo(k, k); g.lineTo(k, h-k); g.lineTo(0, h);
  g.fillStyle = "#af9f89";
  g.fill();
  const ton = g.createLinearGradient(0, 0, 0, h);
  ton.addColorStop(0, "#9e8e78"); ton.addColorStop(.24, "#d8cdbb"); ton.addColorStop(1, "#ebe0d0");
  g.fillStyle = ton;
  g.fillRect(k, k, w-2*k, h-2*k);
  g.lineWidth = k * .24;
  g.strokeStyle = "#bda477";
  g.strokeRect(k * 1.65, k * 1.65, w-3.3*k, h-3.3*k);
  g.restore();
}
