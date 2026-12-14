import { BoxGeometry, BufferAttribute, BufferGeometry, Color, Float32BufferAttribute } from "three";
import { roundedBox } from "slop3.js/geometry/rounded-box";

/** Fit the fillet inside each moulding and keep tiny dentils inexpensive. */
function quader(b: number, h: number, t: number, radius: number) {
  if (!radius) return new BoxGeometry(b, h, t);
  const r = Math.min(radius, .32 * Math.min(b, h, t));
  const { positions, normals, indices } = roundedBox([b, h, t], r, r > .014 ? 2 : 1);
  const geo = new BufferGeometry();
  geo.setAttribute("position", new BufferAttribute(positions, 3));
  geo.setAttribute("normal", new BufferAttribute(normals, 3));
  geo.setIndex(new BufferAttribute(indices, 1));
  return geo;
}

/** Bake all mouldings and ribs into one vertex-coloured mesh. */
export class Profile {
  private position: number[] = [];
  private normale: number[] = [];
  private farbe: number[] = [];
  private index: number[] = [];

  private kontrast: number;
  private radius: number;

  constructor(kontrast = 1, radius = 0) {
    this.kontrast = kontrast;
    this.radius = radius;
  }

  add(geo: BufferGeometry, ton: number) {
    const { position, normal } = geo.attributes;
    const c = new Color(ton);
    const start = this.position.length / 3;
    for (const i of geo.index!.array) this.index.push(start + i);
    for (let i = 0; i < position.count; i++) {
      const licht = 1 + this.kontrast * (.16 * normal.getY(i) + .12 * normal.getX(i) - .08 * normal.getZ(i));
      this.position.push(position.getX(i), position.getY(i), position.getZ(i));
      this.normale.push(normal.getX(i), normal.getY(i), normal.getZ(i));
      this.farbe.push(c.r * licht, c.g * licht, c.b * licht);
    }
    geo.dispose();
  }

  balken(x: number, y: number, z: number, b: number, h: number, l: number, ton: number, winkel = 0) {
    this.add(quader(b, h, l, this.radius).rotateZ(winkel).translate(x, y, z), ton);
  }

  geometrie() {
    const geo = new BufferGeometry();
    geo.setAttribute("position", new Float32BufferAttribute(this.position, 3));
    geo.setAttribute("normal", new Float32BufferAttribute(this.normale, 3));
    geo.setAttribute("color", new Float32BufferAttribute(this.farbe, 3));
    geo.setIndex(this.index);
    return geo;
  }
}
