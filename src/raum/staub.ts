import {
  AdditiveBlending, BackSide, BufferGeometry, Float32BufferAttribute, Mesh, Points, ShaderMaterial,
  type IUniform,
} from "three";
import { volumeMarchGlsl, volumePhaseGlsl } from "slop3.js/webgl/volumetric-light";
import { sonnenlicht } from "./sonnenlicht.ts";

const strahlen = /* glsl */ `
  varying vec3 ort, auge, licht;
  ${sonnenlicht}
  float staub(vec3 p) {
    float fenster = durchlass(p, licht, true);
    return fenster * smoothstep(-3., raum.y * .7, p.y);
  }
  #define S3_VOLUME_VISIBILITY staub
  ${volumeMarchGlsl}
  ${volumePhaseGlsl}

  void main() {
    vec3 blick = normalize(ort - auge);
    // Find the length inside the room, even when viewed through a neighbouring arch.
    vec3 weg = (vec3(raum.x, hoehe() * .5, raum.z)
      + sign(blick) * (ort - vec3(0., hoehe() * .5, 0.))) / max(abs(blick), vec3(.00001));
    float laenge = min(length(ort - auge), min(weg.x, min(weg.y, weg.z)));
    float jitter = fract(52.982 * fract(dot(gl_FragCoord.xy, vec2(.06711, .00584))));
    float menge = s3VolumeMarch(ort - blick * laenge, blick, laenge, .018, jitter);
    float phase = s3VolumePhase(dot(blick, licht), .43);
    gl_FragColor = vec4(1., .87, .66, min(.075, menge * phase * 6.5) * smoothstep(.03, .4, licht.y));
  }
`;

const flocken = /* glsl */ `
  ${sonnenlicht}
  uniform vec3 sonne;
  uniform float zeit;
  varying float staerke;
  void main() {
    vec3 licht = transpose(mat3(modelMatrix)) * sonne;
    if (licht.y <= .03) {
      gl_Position = vec4(2., 2., 2., 1.);
      return;
    }
    float phase = position.x * 375.;
    vec3 p = position * vec3(raum.x, hoehe(), raum.z);
    p.xz += .12 * vec2(sin(zeit * .23 + phase), cos(zeit * .19 + phase));
    p.y += .12 * sin(zeit * .34 + phase);
    vec4 sicht = modelViewMatrix * vec4(p, 1.);
    float d = -sicht.z;
    staerke = durchlass(p, licht, true) * smoothstep(.03, .45, licht.y)
      * smoothstep(.6, 2., d) * (1. - smoothstep(6., 16., d)) * (.29 + .1 * sin(phase + zeit * .64));
    gl_Position = projectionMatrix * sicht;
    gl_PointSize = clamp(13. / max(d, .1), 1.4, 4.);
  }
`;

/** The scene owns the shared grain positions. Each room owns both stencil-aware materials. */
export function staubKoerner() {
  const daten: number[] = [];
  for (let i = 0; i < 1800; i++) {
    daten.push(Math.random() * 1.94 - .97, .04 + Math.random() * .92, Math.random() * 1.94 - .97);
  }
  return new BufferGeometry().setAttribute("position", new Float32BufferAttribute(daten, 3));
}

export function staub(wuerfel: BufferGeometry, koerner: BufferGeometry, boden: ShaderMaterial, zeit: IUniform<number>) {
  const { sonne, raum, oeffnung, rund } = boden.uniforms;
  const optionen = {
    uniforms: { sonne, raum, oeffnung, rund, zeit },
    transparent: true, blending: AdditiveBlending, depthWrite: false,
  };
  const licht = new Mesh(wuerfel, new ShaderMaterial({
    ...optionen, side: BackSide, depthTest: false,
    vertexShader: /* glsl */ `
      ${sonnenlicht}
      uniform vec3 sonne;
      varying vec3 ort, auge, licht;
      void main() {
        ort = (position + vec3(0., .5, 0.)) * vec3(2. * raum.x, hoehe(), 2. * raum.z);
        mat3 invers = transpose(mat3(modelMatrix));
        auge = invers * (cameraPosition - modelMatrix[3].xyz);
        licht = invers * sonne;
        gl_Position = licht.y > .03 ? projectionMatrix * modelViewMatrix * vec4(ort, 1.) : vec4(2., 2., 2., 1.);
      }
    `,
    fragmentShader: strahlen,
  }));
  const punkte = new Points(koerner, new ShaderMaterial({
    ...optionen, vertexShader: flocken,
    fragmentShader: /* glsl */ `
      varying float staerke;
      void main() {
        float korn = 1. - smoothstep(.02, .5, length(gl_PointCoord - .5));
        gl_FragColor = vec4(1., .9, .72, staerke * korn);
      }
    `,
  }));
  licht.frustumCulled = punkte.frustumCulled = false;
  return [licht, punkte];
}
