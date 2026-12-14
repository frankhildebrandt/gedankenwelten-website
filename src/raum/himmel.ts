/**
 * Der Himmel über dem Gedankenraum — zu sehen nur durch das Oberlicht der Säle, das Lichtband der
 * Galerie und das Auge der Kuppel. Die Säle bleiben geschlossen; nur nach oben ist der Raum offen.
 *
 * Der Himmel folgt der lokalen Gerätezeit. Die Sonnenbahn ist für den Blick durchs
 * Oberlicht überhöht. Die Drehung des Himmels wird bei jedem Türwechsel mitgeführt.
 *
 * Die Bausteine für Wolkenrauschen, Sonne, Sterne, Mond und Polarlicht stammen aus slop3.js von
 * Frank Hildebrandt (MIT). Die Abbildung ins Oberlicht steht in tageszeit.ts.
 *
 * Zum Ansehen ohne Warten: /raum/?himmel=tag | morgen | abend | nacht | polarlicht
 * (dazu &mond=0..1 für die Phase, &wolken=0..1 für die Bewölkung).
 */
import * as THREE from "three";
import { skyNoiseGlsl, auroraGlsl } from "slop3.js/webgl/aurora";
import { starfieldGlsl } from "slop3.js/webgl/starfield";
import { moonGlsl } from "slop3.js/webgl/moon";

import { solarDiscGlsl } from "slop3.js/webgl/solar-disc";
import { wanduhr } from "./wanduhr.ts";
import { richtung, stand } from "./tageszeit.ts";

/* Ein fester Zufall je Kalendertag: alle Leser sehen am selben Tag dasselbe Wetter. */
function tageszufall(datum: Date, salz: number) {
  let x = (datum.getFullYear() * 400 + datum.getMonth() * 32 + datum.getDate()) * 2654435761 + salz * 97;
  x = Math.imul(x ^ (x >>> 15), 2246822519); x = Math.imul(x ^ (x >>> 13), 3266489917);
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
}

const VERT = /* glsl */ `
  varying vec3 vStrahl;
  void main() {
    vStrahl = position;
    vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    gl_Position = p.xyww;   // ganz hinten: der Himmel liegt hinter allem
  }
`;

const FRAG = /* glsl */ `
  uniform vec3 uSonne, uMond;
  uniform float uZeit, uPhase, uWolken, uPolar, uDetail;
  varying vec3 vStrahl;
  ${skyNoiseGlsl}
  ${starfieldGlsl}
  ${moonGlsl}
  ${auroraGlsl}
  ${solarDiscGlsl}

  void main() {
    vec3 ray = normalize(vStrahl);
    float kante = max(.0006, length(fwidth(ray)) * .53);
    float hoch = max(ray.y, 0.0);
    float sy = uSonne.y;
    float tag = smoothstep(-0.10, 0.12, sy);           // 0 Nacht … 1 Tag
    float daemmer = exp(-sy * sy / .0169);          // um den Horizont der Sonne herum

    // Himmelslicht: Zenit blau, zum Horizont heller; nachts ein tiefes Blau, in der Dämmerung Glut zur Sonne hin
    vec3 zenitTag = vec3(0.38, 0.57, 0.80), horizontTag = vec3(0.76, 0.84, 0.92);
    vec3 zenitNacht = vec3(0.010, 0.016, 0.045), horizontNacht = vec3(0.035, 0.050, 0.100);
    float verlauf = pow(1.0 - hoch, 2.2);
    vec3 himmel = mix(mix(zenitNacht, horizontNacht, verlauf), mix(zenitTag, horizontTag, verlauf), tag);
    float zurSonne = max(dot(ray, normalize(uSonne)), 0.0);
    // Dämmerung: oben ein klares Tiefblau, zur Sonne hin Glut
    vec3 zenitDaemmer = vec3(0.19, 0.25, 0.50), glut = vec3(0.98, 0.56, 0.33);
    vec3 daemmerung = mix(zenitDaemmer, glut, pow(1.0 - hoch, 2.6) * (0.35 + 0.65 * pow(zurSonne, 2.0)));
    himmel = mix(himmel, daemmerung, daemmer * 0.9);

    // Nacht: Sterne, Mond, manchmal ein Polarlicht (slop3.js)
    float nacht = 1.0 - smoothstep(-0.16, -0.02, sy);
    vec2 sternpunkt = ray.xz / (1.0 + ray.y) + uZeit * 0.0004;
    vec3 nachtlicht = s3Starfield(sternpunkt, ray.y, 1.4, uDetail);
    nachtlicht += s3Moon(ray, normalize(uMond), uPhase, 0.0, 0.0, 1.0, uDetail) * 1.3;
    if (uPolar > 0.0) {
      // Die Vorhänge hängen sonst tief am Horizont, den man durchs Oberlicht nicht sieht. Hier laufen sie
      // rundum (am hellsten im Norden) und beginnen schon bei etwa 30° Höhe: Wer quer durch den Saal zum
      // Oberlicht schaut, sieht ihren unteren Saum; zum Zenit hin laufen die Strahlen zusammen wie eine Korona.
      float e = asin(clamp(ray.y, 0.0, 1.0));
      float peilung = atan(ray.x, -ray.z) / 3.14159265 * 1.1;
      float hoehe = 0.10 + (e - 0.5) * 0.30;
      vec3 polar = s3Ribbon(peilung, hoehe, 0.0, 0.25, uZeit, 0.4, uDetail)
        + s3Ribbon(peilung, hoehe, 1.8, 0.25, uZeit, 0.4, uDetail) * 0.6;
      if (uDetail > 0.0) polar += s3Ribbon(peilung + .10, hoehe, 2.8, 0.85, uZeit, 0.4, uDetail) * .3;
      nachtlicht += polar * 2.2 * uPolar;
    }
    himmel += nachtlicht * nacht;

    // Wolken (Rauschen aus slop3.js), auf eine Ebene über dem Haus projiziert und vom Wind gezogen
    vec2 wp = ray.xz / max(ray.y, 0.06) * 1.6 + vec2(uZeit * 0.012, uZeit * 0.004);
    float dichte = s3CloudShape(wp, uDetail);
    float decke = smoothstep(1.0 - uWolken - 0.06, 1.0 - uWolken + 0.22, dichte) * smoothstep(0.02, 0.18, ray.y);
    vec3 wolkeTag = mix(vec3(0.62, 0.64, 0.68), vec3(0.97, 0.97, 0.96), smoothstep(0.35, 0.9, dichte));
    vec3 wolkeNacht = vec3(0.045, 0.050, 0.070) + vec3(0.05, 0.05, 0.06) * uPhase * (1.0 - uPhase) * 4.0;
    vec3 wolke = mix(wolkeNacht, wolkeTag, tag);
    wolke = mix(wolke, vec3(0.96, 0.54, 0.42) * (0.6 + 0.4 * dichte), daemmer * 0.75 * (0.45 + 0.55 * zurSonne));
    himmel = mix(himmel, wolke, decke * 0.92);

    float warm = 1. - smoothstep(.02, .65, sy);
    float licht = smoothstep(0., .07, sy) * (1. - .97 * decke);
    float distanz = distance(ray, uSonne);
    vec3 scheibe = s3SolarDisc(distanz, .037, kante, warm, .16, licht);
    vec3 glanz = vec3(1., .72, .32) * (.43 * exp(-distanz * 15.) + .09 * pow(zurSonne, 20.));
    himmel += licht * glanz + scheibe;

    // ein Hauch Glas
    himmel = mix(himmel, vec3(0.92, 0.90, 0.86), 0.06);
    gl_FragColor = vec4(himmel, 1.0);
  }
`;

export function baueHimmel() {
  const such = new URLSearchParams(location.search);
  const probe = such.get("himmel");
  const zahl = (k: string, lo: number, hi: number) => { const v = parseFloat(such.get(k) ?? ""); return Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : null; };
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const fein = matchMedia("(pointer: coarse)").matches ? 0 : 1;

  const uniforms = {
    uSonne: { value: new THREE.Vector3(0, 1, 0) }, uMond: { value: new THREE.Vector3(0, -1, 0) },
    uZeit: { value: 0 }, uPhase: { value: 0.5 }, uWolken: { value: 0.3 }, uPolar: { value: 0 }, uDetail: { value: fein },
  };
  const mesh = new THREE.Mesh(
    new THREE.SphereGeometry(1, 48, 24),
    new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms, side: THREE.BackSide, depthWrite: false }),
  );
  mesh.frustumCulled = false;
  // Nach allem Undurchsichtigen zeichnen: Dann rechnet der Himmel nur dort, wo das Oberlicht offen ist.
  mesh.renderOrder = 9;

  const uhr = wanduhr();
  const sonne = new THREE.DirectionalLight();
  const umgebung = new THREE.HemisphereLight(0xfff6ea, 0x6b5a48, 2.1);
  const farbton = new THREE.Color();
  const nacht = new THREE.Color(0xa8b2cc);
  const tag = new THREE.Color(0xffffff);
  const gold = new THREE.Color(0xffb664);
  const mittag = new THREE.Color(0xfff7e6);
  mesh.rotation.y = Math.PI + .12;

  function rechne(jetzt: Date) {
    uhr.stellen(jetzt);
    let { H, dek, phase } = stand(jetzt);
    const zeiten: Record<string, number> = { tag: -.15, morgen: -1.625, abend: 1.625, nacht: Math.PI, polarlicht: Math.PI };
    const fest = zeiten[probe ?? ""];
    if (typeof fest === "number") H = fest;
    if (probe === "morgen" || probe === "abend") dek = 0;
    phase = zahl("mond", 0, 1) ?? phase;
    const wetter = tageszufall(jetzt, 1);
    uniforms.uWolken.value = zahl("wolken", 0, 1) ?? (wetter < .3 ? .12 : wetter < .75 ? .38 : .62);
    uniforms.uPolar.value = probe === "polarlicht" || tageszufall(jetzt, 2) < .25 ? 1 : 0;
    uniforms.uPhase.value = phase;
    const s = richtung(H, dek);
    const m = richtung(H - phase * 2 * Math.PI, dek * Math.cos(phase * 2 * Math.PI));
    uniforms.uSonne.value.set(s.x, s.y, s.z);
    uniforms.uMond.value.set(m.x, m.y, m.z);

    const hell = THREE.MathUtils.smoothstep(s.y, -.12, .35);
    farbton.lerpColors(nacht, tag, hell);
    umgebung.intensity = 1.4 + .7 * hell;
    sonne.color.lerpColors(gold, mittag, THREE.MathUtils.smoothstep(s.y, .02, .75));
    sonne.intensity = 1.45 * THREE.MathUtils.smoothstep(s.y, 0, .45);
  }
  let zuletzt = -1;

  return {
    mesh, uniforms, sonne, umgebung, farbton, zifferblatt: uhr.textur,
    /** Preserve celestial bearings in camera space across a portal's change of basis. */
    drehen(winkel: number) {
      mesh.rotation.y += winkel;
    },
    takt(camera: THREE.Camera, sekunden: number) {
      mesh.position.copy(camera.position);
      if (!still) uniforms.uZeit.value = sekunden;
      const zeit = Math.floor(Date.now() / 1000);
      if (zeit !== zuletzt) {
        zuletzt = zeit;
        rechne(new Date(zeit * 1000));
      }
      sonne.position.copy(uniforms.uSonne.value).applyQuaternion(mesh.quaternion);
    },
  };
}
