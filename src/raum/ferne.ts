import { Color, ShaderMaterial, Vector3, type Texture } from "three";
import { vertexShader } from "./strahlen.ts";

/** Beyond two fully modelled passages, intersect the next room's shell in door space. */
export function ferne(breite: number, hoehe: number, tiefe: number, farbe: string, boden: Texture, kachel: number) {
  return new ShaderMaterial({
    vertexShader,
    uniforms: {
      raum: { value: new Vector3(breite / 2, hoehe, tiefe) },
      wand: { value: new Color(farbe) }, muster: { value: boden }, kachel: { value: kachel },
    },
    fragmentShader: /* glsl */ `
      varying vec3 ort, auge;
      uniform vec3 raum, wand;
      uniform sampler2D muster;
      uniform float kachel;
      void main() {
        vec3 d = ort - auge;
        float seite = (raum.x - sign(d.x) * ort.x) / max(.00001, abs(d.x));
        float hinten = raum.z / max(.00001, -d.z);
        float t = min(seite, hinten);
        vec3 p = ort + t * d;
        vec3 ton = wand * (.75 + .3 * smoothstep(0., 3., p.y));
        if (p.y < 0.) {
          vec2 boden = ort.xz - d.xz * ort.y / d.y;
          ton = textureLod(muster, boden / kachel, 4.).rgb * .75;
        } else if (p.y > raum.y - .25) {
          ton = vec3(.73, .68, .59);
        } else if (p.y > raum.y * .72) {
          ton = vec3(.59, .54, .48);
        } else if (p.y < .16) {
          ton = vec3(.03, .02, .015);
        }
        gl_FragColor = vec4(ton, 1.);
        #include <colorspace_fragment>
      }
    `,
  });
}
