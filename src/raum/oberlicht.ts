import {
  BoxGeometry, BufferGeometry, Color, Float32BufferAttribute, Path, TorusGeometry,
} from "three";

export const fenster = {
  licht: { breite: 11.88, laenge: 11.88, felder: 8, boegen: 8, stich: 1.85 },
  lichtband: { breite: 6.72, laenge: 27.52, felder: 6, boegen: 20, stich: 1.1 },
};
type Fenster = typeof fenster.licht;

/** The opening is cut into the slab. No coplanar grid or alpha testing is needed. */
export function ausschnitt({ breite, laenge }: Fenster) {
  const x = breite / 2, z = laenge / 2;
  const loch = new Path();
  loch.moveTo(-x, -z);
  loch.lineTo(-x, z);
  loch.lineTo(x, z);
  loch.lineTo(x, -z);
  loch.closePath();
  return loch;
}

/** Bake all mouldings and ribs into one shared, vertex-coloured mesh per room shape. */
class Profile {
  private position: number[] = [];
  private farbe: number[] = [];

  add(geo: BufferGeometry, ton: number) {
    const { position, normal } = geo.attributes;
    const c = new Color(ton);
    for (const i of geo.index!.array) {
      const licht = 1 + .16 * normal.getY(i) + .12 * normal.getX(i) - .08 * normal.getZ(i);
      this.position.push(position.getX(i), position.getY(i), position.getZ(i));
      this.farbe.push(c.r * licht, c.g * licht, c.b * licht);
    }
    geo.dispose();
  }

  balken(x: number, y: number, z: number, b: number, h: number, l: number, ton: number, winkel = 0) {
    this.add(new BoxGeometry(b, h, l).rotateZ(winkel).translate(x, y, z), ton);
  }

  geometrie() {
    const geo = new BufferGeometry();
    geo.setAttribute("position", new Float32BufferAttribute(this.position, 3));
    geo.setAttribute("color", new Float32BufferAttribute(this.farbe, 3));
    return geo;
  }
}

/** Recessed plaster surround, brass trim and a shallow barrel vault on bronze ribs. */
export function oberlicht({ breite, laenge, felder, boegen, stich }: Fenster) {
  const bau = new Profile();
  const rahmen = (rand: number, y: number, b: number, h: number, ton: number) => {
    for (const seite of [-1, 1]) {
      bau.balken(seite * (breite / 2 + rand), y, 0, b, h, laenge + 2 * rand + b, ton);
      bau.balken(0, y, seite * (laenge / 2 + rand), breite + 2 * rand - b, h, b, ton);
    }
  };
  rahmen(.33, -.055, .24, .11, 0xf6edde);
  rahmen(.18, -.12, .16, .24, 0xfff8eb);
  rahmen(.055, -.075, .12, .11, 0xb09563);
  rahmen(.06, .33, .12, .72, 0xd7cbbb);
  rahmen(0, .08, .09, .08, 0x998a77);
  rahmen(0, .61, .16, .16, 0xfff6df);
  rahmen(-.04, .75, .18, .14, 0x665442);
  rahmen(-.13, .72, .04, .04, 0xd2ae6e);

  const hoehe = (x: number) => .79 + stich * (1 - (2 * x / breite) ** 2);
  const dx = breite / felder;
  for (let i = 0; i <= felder; i++) {
    const x = i * dx - breite / 2;
    const first = i === felder / 2;
    if (i > 0 && i < felder) {
      const h = hoehe(x) - .79;
      for (const seite of [-1, 1]) {
        bau.balken(x, .79 + h / 2, seite * laenge / 2, .064, h, .07, 0x625342);
      }
    }
    bau.balken(x, hoehe(x), 0, first ? .14 : .064, first ? .2 : .095, laenge, 0x625342);
    if (i === felder) break;
    const dy = hoehe(x + dx) - hoehe(x);
    const winkel = Math.atan2(dy, dx), l = Math.hypot(dx, dy);
    for (let j = 0; j <= boegen; j++) {
      const z = (j / boegen - .5) * laenge;
      const y = hoehe(x) + dy / 2;
      const tragend = j % 2 === 0;
      bau.balken(x + dx / 2, y, z, l + .04, tragend ? .21 : .085, tragend ? .12 : .06, 0x625342, winkel);
      if (tragend) bau.balken(x + dx / 2, y - .11, z, l + .04, .035, .15, 0xc6a46e, winkel);
    }
  }
  return bau.geometrie();
}

/** Frame the open eye at the exact latitude of the dome cutout. */
export function okulus(radius: number) {
  const bau = new Profile();
  bau.add(new TorusGeometry(radius, .10, 12, 96).rotateX(Math.PI / 2), 0xb69968);
  const r = radius * Math.sin(Math.PI / 20), y = radius * Math.cos(Math.PI / 20);
  for (const [abstand, tiefe, staerke, ton] of [
    [0, -.01, .11, 0x7a6350], [.12, -.1, .055, 0xcba867], [.27, -.135, .095, 0xfff3dd],
  ]) {
    bau.add(new TorusGeometry(r + abstand, staerke, 12, 64).rotateX(Math.PI / 2).translate(0, y + tiefe, 0), ton);
  }
  return bau.geometrie();
}
