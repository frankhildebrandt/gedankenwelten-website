import {
  RepeatWrapping, ShaderMaterial, SRGBColorSpace, TextureLoader, Vector3, Vector4,
  type BufferGeometry, type Mesh, type MeshBasicMaterial, type Texture,
} from "three";
import { fenster } from "./oberlicht.ts";
import { ferne } from "./ferne.ts";
import { vertexShader, fragmentShader } from "./strahlen.ts";

type Belag = "stein" | "parkett";
const kachel = { stein: 3.8, parkett: 1.9 };
interface Saaltyp {
  boden: Belag;
  decke: keyof typeof fenster | "stuck" | "kuppel";
  H: number;
  waende: { h: number[]; l: number[] };
  baenke?: number[][];
  rundbank?: number;
}

/** Own the two shared texture pairs. Each room owns its material and lends its other maps. */
export class Boeden {
  private texturen = new Map<Belag, { farbe: Texture; relief: Texture }>();

  private sonne: Vector3;

  constructor(aniso: number, version: string, sonne: Vector3) {
    this.sonne = sonne;
    const loader = new TextureLoader();
    for (const name of ["stein", "parkett"] as const) {
      const farbe = loader.load(`/raum/bau/${name}.webp${version}`);
      const relief = loader.load(`/raum/bau/${name}-relief.webp${version}`);
      farbe.colorSpace = SRGBColorSpace;
      for (const t of [farbe, relief]) {
        t.wrapS = t.wrapT = RepeatWrapping;
        t.anisotropy = Math.min(8, aniso);
      }
      this.texturen.set(name, { farbe, relief });
    }
  }

  fernblick(typ: Saaltyp, farbe: string) {
    const boden = this.texturen.get(typ.boden)!;
    return ferne(typ.waende.l[0] * 2, typ.H, typ.waende.h[0] * 2, farbe, boden.farbe, kachel[typ.boden]);
  }

  material(typ: Saaltyp, wand: Texture, decke: Texture, schatten: Texture,
           haupt: Mesh<BufferGeometry, MeshBasicMaterial>, spiegeln: boolean) {
    const { farbe, relief } = this.texturen.get(typ.boden)!;
    const glas = typ.decke === "licht" || typ.decke === "lichtband" ? fenster[typ.decke] : null;
    const oeffnung = glas ? new Vector4(glas.breite, glas.laenge, glas.felder, glas.boegen) : new Vector4(0,0,0,0);
    const bank = [new Vector3(), new Vector3()];
    typ.baenke?.forEach(([x,z,b], i) => bank[i].set(x, z, b / 2));
    if (typ.rundbank) bank[0].z = -typ.rundbank;
    const rahmen = new Vector3();
    const ausschnitt = new Vector4();
    const bild = { value: null as Texture | null };
    const mat = new ShaderMaterial({
      vertexShader, fragmentShader,
      uniforms: {
        sonne: { value: this.sonne }, oeffnung: { value: oeffnung },
        farbe: { value: farbe }, relief: { value: relief }, schatten: { value: schatten },
        kachel: { value: kachel[typ.boden] },
        wand: { value: wand }, decke: { value: decke }, bild,
        raum: { value: new Vector3(typ.waende.l[0], typ.H, typ.waende.h[0]) },
        rund: { value: !!typ.rundbank }, bank: { value: bank },
        rahmen: { value: rahmen }, ausschnitt: { value: ausschnitt }, spiegeln: { value: spiegeln },
      },
    });
    // The artwork may change resolution or leave its frame during a visit.
    mat.onBeforeRender = () => {
      const t = bild.value = haupt.visible ? haupt.material.map : null;
      rahmen.set(haupt.position.y, t ? haupt.scale.x : 0, haupt.scale.y);
      if (t) ausschnitt.set(t.repeat.x, t.repeat.y, t.offset.x, t.offset.y);
    };
    return mat;
  }

  dispose() {
    for (const { farbe, relief } of this.texturen.values()) {
      farbe.dispose();
      relief.dispose();
    }
    this.texturen.clear();
  }
}
