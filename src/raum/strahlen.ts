import { sonnenlicht } from "./sonnenlicht.ts";

export const vertexShader = /* glsl */ `
  varying vec3 ort;
  varying vec3 auge;
  varying vec3 licht;
  uniform vec3 sonne;
  void main() {
    ort = position;
    licht = transpose(mat3(modelMatrix)) * sonne;
    // Rooms and their portals have rigid transforms, so transpose is the inverse rotation.
    auge = transpose(mat3(modelMatrix)) * (cameraPosition - modelMatrix[3].xyz);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
  }
`;

export const fragmentShader = /* glsl */ `
  varying vec3 ort;
  varying vec3 auge;
  varying vec3 licht;
  uniform sampler2D farbe, relief, schatten, wand, decke, bild;
  ${sonnenlicht}
  uniform vec3 bank[2]; // centre xz, half width (negative for a round bench)
  uniform vec3 rahmen; // centre height, width, height
  uniform vec4 ausschnitt;
  uniform float kachel;
  uniform bool spiegeln;

  // Intersect the ray segment between the wooden apron and the top of the seat.
  bool sitz(vec3 richtung, vec3 b) {
    if (b.z == 0.) return false;
    vec2 v = richtung.xz / richtung.y;
    vec2 p = ort.xz - b.xy;
    if (b.z < 0.) {
      vec2 q = p + v * clamp(-dot(p, v) / max(dot(v,v), .000001), 0., .51);
      return dot(q,q) < b.z*b.z;
    }
    vec2 rand = vec2(b.z, .425);
    vec2 inv = 1. / mix(v, vec2(.00001), lessThan(abs(v), vec2(.00001)));
    vec2 a = (-rand - p) * inv, c = (rand - p) * inv;
    vec2 lo = min(a,c), hi = max(a,c);
    return max(.265, max(lo.x,lo.y)) <= min(.51, min(hi.x,hi.y));
  }

  // Trace one reflection against the convex room, including objects outside the camera frustum.
  vec3 strahl(vec3 d, float rau) {
    if (sitz(d, bank[0]) || sitz(d, bank[1])) return vec3(.035,.022,.014);
    vec2 weg = (raum.xz - sign(d.xz) * ort.xz) / max(abs(d.xz), vec2(.00001));
    float t = min(weg.x, weg.y);
    if (rund) {
      vec2 diagonal = mat2(1., 1., -1., 1.) * d.xz;
      vec2 p = mat2(1., 1., -1., 1.) * ort.xz;
      vec2 e = (raum.x * sqrt(2.) - sign(diagonal) * p) / max(abs(diagonal), vec2(.00001));
      t = min(t, min(e.x, e.y));
    }
    float oben = raum.y / d.y;
    float lod = 1.5 + 5. * rau;
    if (oben < t) {
      vec2 p = ort.xz + oben * d.xz;
      vec3 himmel = mix(vec3(.018,.025,.06), vec3(.7,.87,1.1), smoothstep(-.1,.12,licht.y));
      if (rund) return mix(vec3(.66,.60,.52), himmel, 1.-smoothstep(.9,1.5,length(p)));
      vec4 feld = textureLod(decke, .5 + .5 * p / raum.xz, lod);
      return mix(himmel, feld.rgb, feld.a);
    }
    vec3 p = ort + t * d;
    vec3 ton = textureLod(wand, vec2((p.x + p.z) * .25, p.y / raum.y), lod).rgb;
    if (abs(p.z + raum.z) < .001 && rahmen.y > 0.) {
      vec2 uv = vec2(p.x, p.y - rahmen.x) / rahmen.yz + .5;
      vec2 rand = min(uv, 1. - uv) * rahmen.yz;
      float maske = smoothstep(-.06, .06, min(rand.x,rand.y));
      ton = mix(ton, textureLod(bild, clamp(uv,0.,1.) * ausschnitt.xy + ausschnitt.zw, lod).rgb, maske);
    }
    return ton;
  }

  void main() {
    vec2 uv = vec2(ort.x, -ort.z) / kachel;
    vec3 grund = texture2D(farbe, uv).rgb;
    vec4 muster = texture2D(relief, uv);
    vec2 n = muster.rg * 2. - 1.;
    vec3 normal = normalize(vec3(n.x, 1., -n.y));
    float ao = texture2D(schatten, .5 + .5 * ort.xz / raum.xz).r;
    float tag = smoothstep(-.12, .35, licht.y);
    grund *= mix(vec3(.46,.5,.65), vec3(.94), tag);
    float direkt = durchlass(ort, licht, false) * max(0., dot(normal, licht));
    if (spiegeln && direkt > 0. && (sitz(licht, bank[0]) || sitz(licht, bank[1]))) direkt = 0.;
    grund *= 1. + vec3(.78,.64,.45) * direkt;
    if (spiegeln) {
      vec3 blick = normalize(ort - auge);
      vec3 d = reflect(blick, normalize(mix(vec3(0.,1.,0.), normal, .065)));
      d.y = max(d.y, .0001);
      float fresnel = pow(1. - clamp(-blick.y, 0., 1.), 4.);
      float glanz = (1. - muster.a) * (.085 + .35 * fresnel);
      grund = mix(grund, strahl(d, muster.a), glanz);
    }
    gl_FragColor = vec4(grund * ao, 1.);
    #include <colorspace_fragment>
  }
`;
