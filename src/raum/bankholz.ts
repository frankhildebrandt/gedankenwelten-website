import {
  BoxGeometry, CylinderGeometry, RepeatWrapping, SRGBColorSpace, TextureLoader,
  type BufferGeometry,
} from "three";

/** Keep the grain vertical in the legs and run it along the apron and circular plinth. */
export class Bankholz {
  private formen = new Map<string, BufferGeometry>();
  readonly textur;

  constructor(aniso: number, version: string) {
    this.textur = new TextureLoader().load(`/raum/bau/eiche.webp${version}`);
    this.textur.colorSpace = SRGBColorSpace;
    this.textur.wrapS = this.textur.wrapT = RepeatWrapping;
    this.textur.anisotropy = Math.min(aniso, 8);
  }

  form(breite: number, rund = false) {
    const key = `${breite}|${rund}`;
    const vorhanden = this.formen.get(key);
    if (vorhanden) return vorhanden;
    const geo = rund
      ? new CylinderGeometry(breite, breite - .15, .395, 48)
      : new BoxGeometry(breite, .13, .85);
    const { uv } = geo.attributes;
    const laenge = rund ? Math.round(Math.PI * breite) : breite / 2;
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, uv.getY(i) * (rund ? .65 : .22), uv.getX(i) * laenge);
    }
    this.formen.set(key, geo);
    return geo;
  }

  dispose() {
    this.textur.dispose();
    for (const geo of this.formen.values()) geo.dispose();
    this.formen.clear();
  }
}
