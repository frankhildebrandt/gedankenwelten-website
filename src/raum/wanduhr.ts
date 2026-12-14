import { CanvasTexture, SRGBColorSpace } from "three";

/** Share one dial across all rooms and upload it only when the displayed minute changes. */
export function wanduhr() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 512;
  const g = canvas.getContext("2d")!;
  g.translate(256, 256);
  const textur = new CanvasTexture(canvas);
  textur.colorSpace = SRGBColorSpace;
  const messing = g.createLinearGradient(-180, -180, 180, 180);
  messing.addColorStop(0, "#f6da9c");
  messing.addColorStop(.5, "#ad8246");
  messing.addColorStop(1, "#664321");

  function kreis(r: number, farbe: string | CanvasGradient) {
    g.beginPath();
    g.arc(0, 0, r, 0, 2 * Math.PI);
    g.fillStyle = farbe;
    g.fill();
  }

  function zeiger(umlauf: number, laenge: number, breite: number) {
    g.save();
    g.rotate(umlauf * 2 * Math.PI);
    g.fillRect(-breite / 2, -laenge, breite, laenge + 27);
    g.restore();
  }

  let stand = -1;
  return {
    textur,
    stellen(jetzt: Date) {
      const minuten = jetzt.getHours() * 60 + jetzt.getMinutes();
      if (minuten === stand) return;
      stand = minuten;
      kreis(255, "#483627");
      kreis(249, messing);
      kreis(228, "#57412c");
      kreis(223, "#fff2d7");
      g.fillStyle = "#352e29";
      for (let i = 0; i < 60; i++) {
        g.save();
        g.rotate(i * Math.PI / 30);
        if (i % 5 === 0) g.fillRect(-5, -207, 10, 33);
        else g.fillRect(-2, -207, 4, 12);
        g.restore();
      }
      zeiger(minuten / 720, 122, 18);
      zeiger(minuten / 60, 169, 10);
      kreis(13, messing);
      textur.needsUpdate = true;
    },
  };
}
