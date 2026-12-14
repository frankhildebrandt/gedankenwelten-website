import { BufferGeometry, Float32BufferAttribute, LatheGeometry, SphereGeometry, Vector2 } from "three";
import { Profile } from "./profile.ts";

const kalk = 0xeadcc6, licht = 0xfff6df, schatten = 0x8d785d;

/** A pilaster with a stepped base, fluted shaft and a carved flower at the spring line. */
function pilaster(bau: Profile, x: number, h: number, art: number, akzent: number) {
  const leiste = (y: number, b: number, hoehe: number, tiefe: number, farbe: number) =>
    bau.balken(x + Math.sign(x) * ((b - .23) / 2 + .01 - .055 * tiefe), y, tiefe / 2, b, hoehe, tiefe, farbe);
  leiste(h / 2, .23, h, .085, kalk);
  const rillen = 2 + art;
  for (let i = 0; i < rillen; i++) {
    const dx = .14 * ((i + .5) / rillen - .5);
    bau.balken(x + dx, h / 2, .087, .084 / rillen, h - .94, .009, 0xb4a38e);
    bau.balken(x + dx + .042 / rillen, h / 2, .094, .012, h - .94, .016, licht);
  }
  for (const seite of [-1, 1]) {
    bau.balken(x + seite * .09, h / 2, .09, .024, h - .66, .045, akzent);
  }
  leiste(.148, .286, .296, .14, 0xd0bfa6);
  leiste(.044, .304, .088, .16, schatten);
  leiste(.319, .296, .046, .165, licht);
  leiste(.366, .257, .048, .12, akzent);
  leiste(h - .24, .264, .224, .137, schatten);
  leiste(h - .24, .217, .199, .142, 0xcbbaa0);
  leiste(h - .367, .278, .036, .157, licht);
  leiste(h - .108, .31, .052, .18, akzent);
  leiste(h - .041, .324, .082, .198, licht);
  const blaetter = 4 + 2 * art;
  for (let i = 0; i < blaetter; i++) {
    const a = Math.PI * 2 * i / blaetter;
    bau.add(new SphereGeometry(1, 6, 4).scale(.022, .046, .028)
      .translate(0, .048, 0).rotateZ(a).translate(x, h - .24, .146), licht);
  }
  bau.add(new SphereGeometry(.034, 8, 5).translate(x, h - .24, .167), akzent);
}

/** Revolve the moulding around the exact radius and tessellation of the portal cutout. */
export function tuerrahmen(breite: number, hoehe: number, art: number, gold: boolean) {
  const bau = new Profile(2.45, .032);
  const r = breite / 2, h = hoehe - r;
  const akzent = gold ? 0xe3ac43 : [0xc6aa79, 0xf9f0dc, 0xbfa384][art];
  for (const seite of [-1, 1]) pilaster(bau, seite * (r + .116), h, art, akzent);
  const band = (farbe: number, ...punkte: [number, number][]) => {
    const profil = punkte.map(([rand, tiefe]) => new Vector2(r + rand, -tiefe));
    bau.add(new LatheGeometry(profil, 56, -Math.PI / 2, Math.PI)
      .rotateX(-Math.PI / 2).translate(0, h, 0), farbe);
  };
  band(schatten, [0, 0], [0, .1]);
  band(licht, [0, .1], [.003, .113], [.011, .122], [.022, .125], [.033, .122], [.041, .112], [.045, .086]);
  band(akzent, [.045, .086], [.049, .101], [.055, .108], [.064, .11], [.073, .107], [.078, .1], [.081, .074]);
  band(gold ? 0xb38035 : 0xb6a58d, [.081, .074], [.171, .074]);
  band(kalk, [.171, .074], [.174, .103], [.18, .118], [.19, .127], [.202, .13], [.213, .127], [.222, .118], [.228, .1], [.23, .065]);
  band(schatten, [.23, .065], [.23, 0]);
  const anzahl = [35, 47, 29][art];
  for (let i = 1; i < anzahl; i++) {
    const a = Math.PI * i / anzahl;
    if (Math.abs(a - Math.PI / 2) < .09) continue;
    const x = Math.cos(a) * (r + .126), y = h + Math.sin(a) * (r + .126);
    if (art === 1) bau.add(new SphereGeometry(.034, 6, 4).translate(x, y, .078), akzent);
    else bau.balken(x, y, .087, .067, art === 2 ? .067 : .092, .038, gold ? akzent : licht, a + (art === 2 ? Math.PI / 4 : 0));
  }
  // The keystone stops below the artwork over the arch.
  bau.balken(0, hoehe + .13, .078, .256, .258, .156, kalk);
  bau.balken(0, hoehe + .24, .164, .292, .052, .048, akzent);
  for (let i = -2; i <= 2; i++) {
    bau.balken(.038 * i, hoehe + .119, .162, .025, .155 - Math.abs(i) * .019, .032, i === 0 ? akzent : licht, -.14 * i);
  }
  return bau.geometrie();
}

/** Feather the contact shadow along the outer contour without covering the doorway. */
export function rahmenSchatten(breite: number, hoehe: number) {
  const position: number[] = [], farbe: number[] = [], index: number[] = [];
  const r = breite / 2, h = hoehe - r;
  function paar(a: number, y: number) {
    const i = position.length / 3;
    for (const rand of [.2, .4]) {
      position.push((r + rand) * Math.cos(a), y + (r + rand) * Math.sin(a), .005);
      farbe.push(.016, .008, .004, rand === .2 ? .51 : 0);
    }
    if (i) index.push(i-2, i-1, i, i, i-1, i+1);
  }
  paar(0, 0);
  for (let i = 0; i <= 56; i++) paar(Math.PI * i / 56, h);
  paar(Math.PI, 0);
  const geo = new BufferGeometry();
  geo.setAttribute("position", new Float32BufferAttribute(position, 3));
  geo.setAttribute("color", new Float32BufferAttribute(farbe, 4));
  geo.setIndex(index);
  return geo;
}
