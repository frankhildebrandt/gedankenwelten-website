import {
  DataTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping, ShaderMaterial,
  type Color, type Vector3,
} from "three";
import { noiseTile } from "slop3.js/materials/tile-noise";

/** Pack mineral clouds, grain, veins and pinholes into one seamless, linear texture. */
export function stuckTextur(aniso: number) {
  const n = 512;
  const kalk = noiseTile(n, [
    { cells: 5, seed: 81, weight: .56 },
    { cells: 12, seed: 14, weight: .27 },
    { cells: 28, seed: 7, weight: .12 },
    { cells: 77, seed: 4, weight: .05 },
  ]);
  const korn = noiseTile(n, [
    { cells: 50, seed: 51, weight: .23 },
    { cells: 175, seed: 13, weight: .25 },
    { cells: 467, seed: 79, weight: .52 },
  ]);
  const daten = new Uint8Array(n * n * 4);
  for (let i = 0; i < kalk.length; i++) {
    const abstand = Math.abs(kalk[i] - 113);
    daten[4 * i] = kalk[i];
    daten[4 * i + 1] = korn[i];
    daten[4 * i + 2] = 255 * Math.exp(-abstand * .24);
    daten[4 * i + 3] = Math.min(255, Math.max(0, 63 - korn[i]) * 10);
  }
  const textur = new DataTexture(daten, n, n);
  textur.wrapS = textur.wrapT = RepeatWrapping;
  textur.generateMipmaps = true;
  textur.minFilter = LinearMipmapLinearFilter;
  textur.magFilter = LinearFilter;
  textur.anisotropy = Math.min(aniso, 8);
  textur.needsUpdate = true;
  return textur;
}

/** Sample in local metres so the grain follows the door through portal transforms. */
export function stuckMaterial(textur: DataTexture, farbton: Color, sonne: Vector3, laibung = false) {
  return new ShaderMaterial({
    vertexColors: !laibung,
    uniforms: {
      muster: { value: textur }, farbton: { value: farbton }, sonne: { value: sonne },
    },
    vertexShader: /* glsl */ `
      varying vec3 p, n, grund, auge, licht;
      uniform vec3 sonne;
      void main() {
        p = position;
        n = normal;
        mat3 invers = transpose(mat3(modelMatrix));
        licht = invers * sonne;
        auge = invers * (cameraPosition - modelMatrix[3].xyz) - p;
        #ifdef USE_COLOR
          grund = color;
        #else
          float tiefe = smoothstep(0., .27, -p.z);
          grund = vec3(.47, .39, .30) * (.79 + .21 * normal.y) * (1. - .26 * tiefe);
        #endif
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 p, n, grund, auge, licht;
      uniform sampler2D muster;
      uniform vec3 farbton;
      void main() {
        vec3 normal = normalize(n);
        vec3 w = normal * normal;
        w *= w;
        w /= w.x + w.y + w.z;
        vec3 uv = p * 1.18 + .081 * sin(3.8 * p.yzx + 2.1 * p.zxy);
        vec4 k = texture2D(muster, uv.zy) * w.x
               + texture2D(muster, uv.xz) * w.y
               + texture2D(muster, uv.xy) * w.z;
        vec3 ton = grund * (1. + .29 * (k.r - .5) + .45 * (k.g - .5) - .4 * k.a);
        ton += vec3(.105, .094, .079) * k.b;
        ton *= 1. - vec3(.055, .09, .13) * smoothstep(.55, .85, k.r);
        #ifdef USE_COLOR
          // The warmest pigments catch the skylight regardless of the baked shading.
          float gold = 1. - smoothstep(.22, .40, grund.b / grund.r);
          vec3 spiegel = reflect(-normalize(auge), normal);
          float fenster = smoothstep(.18, .87, spiegel.y);
          float glanz = pow(max(0., dot(spiegel, licht)), 32.) * smoothstep(0., .6, licht.y);
          vec3 metall = ton * (.72 + .47 * k.r - .32 * k.b);
          metall += vec3(1., .79, .39) * (.24 * fenster + .55 * glanz) * (.53 + k.g);
          ton = mix(ton, metall, gold);
        #endif
        ton *= .81 + .19 * smoothstep(0., .54, p.y);
        gl_FragColor = vec4(ton * farbton, 1.);
        #include <colorspace_fragment>
      }
    `,
  });
}
