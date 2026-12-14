/** Project the same panes, glazing bars and oculus onto the floor and the airborne dust. */
export const sonnenlicht = /* glsl */ `
  uniform vec3 raum;
  uniform bool rund;
  uniform vec4 oeffnung;

  float hoehe() {
    return rund ? raum.y + raum.x - .5 : raum.y;
  }

  float durchlass(vec3 p, vec3 licht, bool luft) {
    if (licht.y <= .03) return 0.;
    vec2 schritt = licht.xz / licht.y;
    if (rund) {
      vec2 punkt = p.xz + (hoehe() - p.y) * schritt;
      if (luft && abs(p.x) + abs(p.z) > 1.414214 * raum.x) return 0.;
      if (p.y > raum.y && length(p - vec3(0., raum.y, 0.)) > raum.x - .4) return 0.;
      return 1. - smoothstep(.86, 1.42, length(punkt));
    }
    if (oeffnung.x == 0.) return 0.;
    vec2 punkt = p.xz + (raum.y + .79 - p.y) * schritt;
    vec2 rand = .5 * oeffnung.xy - abs(punkt);
    float feld = smoothstep(-.15, .25, min(rand.x, rand.y));
    vec2 raster = (.5 + punkt / oeffnung.xy) * oeffnung.zw;
    vec2 steg = abs(fract(raster + .5) - .5) * oeffnung.xy / oeffnung.zw;
    // Uneven transmission across adjacent panes breaks up the shafts.
    if (luft) {
      float klar = smoothstep(.12, .45, steg.x) * smoothstep(.04, .28, steg.y);
      return feld * klar * (.18 + .82 * fract(floor(raster.x) * .618 + floor(raster.y) * .382));
    }
    return feld * (.55 + .45 * smoothstep(0., .19, min(steg.x, steg.y)));
  }
`;
