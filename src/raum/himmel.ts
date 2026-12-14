/**
 * Der Himmel über dem Gedankenraum — zu sehen nur durch das Oberlicht der Säle, das Lichtband der
 * Galerie und das Auge der Kuppel. Die Säle bleiben geschlossen; nur nach oben ist der Raum offen.
 *
 * Es ist der Himmel des Lesers: Sonne und Mond stehen dort, wo sie zu seiner Ortszeit stehen
 * (Breite grob 50° Nord, Länge aus der Zeitzone), der Mond in seiner echten Phase. Wolken und
 * Polarlicht (etwa jede vierte Nacht) wechseln von Tag zu Tag (aus dem Datum, also für alle Leser am selben Tag gleich).
 * Niemand wird darauf hingewiesen. Wer hinaufschaut, findet es.
 *
 * Die Bausteine für Wolkenrauschen, Sterne, Mond und Polarlicht stammen aus slop3.js von
 * Frank Hildebrandt (MIT). Hier stehen nur Himmelslicht, Sonne,
 * die Abbildung ins Oberlicht und der Kalender.
 *
 * Zum Ansehen ohne Warten: /raum/?himmel=tag | morgen | abend | nacht | polarlicht
 * (dazu &mond=0..1 für die Phase, &wolken=0..1 für die Bewölkung).
 */
import * as THREE from "three";
import { skyNoiseGlsl, auroraGlsl } from "slop3.js/webgl/aurora";
import { starfieldGlsl } from "slop3.js/webgl/starfield";
import { moonGlsl } from "slop3.js/webgl/moon";

const RAD = Math.PI / 180;
const BREITE = 50 * RAD;
const SYNODISCH = 29.530588853;
const NEUMOND = Date.UTC(2000, 0, 6, 18, 14);   // Bezugs-Neumond

/* Ein fester Zufall je Kalendertag: alle Leser sehen am selben Tag dasselbe Wetter. */
function tageszufall(datum: Date, salz: number) {
  let x = (datum.getFullYear() * 400 + datum.getMonth() * 32 + datum.getDate()) * 2654435761 + salz * 97;
  x = Math.imul(x ^ (x >>> 15), 2246822519); x = Math.imul(x ^ (x >>> 13), 3266489917);
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
}

/* Richtung eines Gestirns aus Stundenwinkel und Deklination (y oben, x Osten, −z Norden). */
function richtung(H: number, dek: number, v: THREE.Vector3) {
  const ost = -Math.cos(dek) * Math.sin(H);
  const nord = Math.sin(dek) * Math.cos(BREITE) - Math.cos(dek) * Math.cos(H) * Math.sin(BREITE);
  const hoch = Math.sin(dek) * Math.sin(BREITE) + Math.cos(dek) * Math.cos(H) * Math.cos(BREITE);
  return v.set(ost, hoch, -nord).normalize();
}

function stand(jetzt: Date) {
  // Länge aus der Zeitzone (Normalzeit, ohne Sommerzeit): grob, aber für den Himmel genug.
  const j = jetzt.getFullYear();
  const normal = -Math.max(new Date(j, 0, 1).getTimezoneOffset(), new Date(j, 6, 1).getTimezoneOffset()) / 60;
  const sonnenzeit = (jetzt.getUTCHours() + jetzt.getUTCMinutes() / 60 + jetzt.getUTCSeconds() / 3600 + normal + 24) % 24;
  const tag = (jetzt.getTime() - new Date(j, 0, 0).getTime()) / 864e5;
  const dek = -23.44 * RAD * Math.cos(2 * Math.PI * (tag + 10) / 365);
  const H = (sonnenzeit - 12) * 15 * RAD;
  const phase = (((jetzt.getTime() - NEUMOND) / 864e5 / SYNODISCH) % 1 + 1) % 1;
  return { H, dek, phase };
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

  void main() {
    vec3 ray = normalize(vStrahl);
    float hoch = max(ray.y, 0.0);
    float sy = uSonne.y;
    float tag = smoothstep(-0.10, 0.12, sy);           // 0 Nacht … 1 Tag
    float daemmer = exp(-pow(sy / 0.13, 2.0));          // um den Horizont der Sonne herum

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

    // die Sonne: Scheibe und Hof
    float sonne = smoothstep(0.9993, 0.9997, zurSonne) * 6.0 + pow(zurSonne, 180.0) * 0.8 + pow(zurSonne, 12.0) * 0.12;
    himmel += vec3(1.0, 0.93, 0.80) * sonne * smoothstep(-0.03, 0.02, sy);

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

  const heute = new Date();
  const wetter = tageszufall(heute, 1);
  let wolken = wetter < 0.3 ? 0.12 : wetter < 0.75 ? 0.38 : 0.62;
  let polar = tageszufall(heute, 2) < 0.25 ? 1 : 0;   // etwa jede vierte Nacht (Andreas, 14.12.2026: „gerne öfters“)
  const _s = new THREE.Vector3(), _m = new THREE.Vector3();

  function rechne() {
    let { H, dek, phase } = stand(new Date());
    const zeiten: Record<string, number> = { tag: -0.15, morgen: -1.625, abend: 1.625, nacht: Math.PI, polarlicht: Math.PI };
    const fest = zeiten[probe ?? ""];   // ±1,625: Sonne 2° unter dem Horizont
    if (typeof fest === "number") H = fest;
    if (probe === "morgen" || probe === "abend") dek = 0;
    if (probe === "polarlicht") polar = 1;
    phase = zahl("mond", 0, 1) ?? phase;
    wolken = zahl("wolken", 0, 1) ?? wolken;
    richtung(H, dek, _s);
    // Der Mond folgt der Sonne um die Phase versetzt; seine Deklination grob gegenläufig zur Sonne bei Vollmond.
    richtung(H - phase * 2 * Math.PI, dek * Math.cos(phase * 2 * Math.PI), _m);
    uniforms.uSonne.value.copy(_s); uniforms.uMond.value.copy(_m);
    uniforms.uPhase.value = phase; uniforms.uWolken.value = wolken; uniforms.uPolar.value = polar;
  }
  rechne();
  let letzte = 0;

  return {
    mesh, uniforms,
    takt(camera: THREE.Camera, sekunden: number) {
      mesh.position.copy(camera.position);
      if (!still) uniforms.uZeit.value = sekunden;
      if (sekunden - letzte > 60) { letzte = sekunden; rechne(); }   // die Gestirne wandern langsam weiter
    },
  };
}
