/* Himmelsbausteine aus slop3.js (https://github.com/frankhildebrandt/slop3.js),
 * Commit 2b9c5cc07dee380ea4f40cf91ac7dbd85f36ac93, unverändert übernommen:
 * src/webgl/sky-noise.ts, starfield.ts, moon.ts, aurora.ts. Nur die GLSL-Texte, ohne TypeScript.
 *
 * The MIT License
 *
 * Copyright (c) 2026 Frank Hildebrandt
 * Copyright (c) 2026 Browsercraft contributors
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy
 * of this software and associated documentation files (the "Software"), to deal
 * in the Software without restriction, including without limitation the rights
 * to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
 * copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in
 * all copies or substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 * IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
 * FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
 * AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 * LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
 * SOFTWARE.
 */

// --- src/webgl/sky-noise.ts
/** Hash, smooth value noise and a cloud field. Detail 0, 1 or 2 adds progressively finer bands. */
export const skyNoiseGlsl = /* glsl */ `
  float s3Hash(vec2 p) {
    vec3 q = fract(vec3(p.xyx) * 0.1031);
    q += dot(q, q.yzx + 33.33);
    return fract((q.x + q.y) * q.z);
  }

  float s3Noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(s3Hash(i), s3Hash(i + vec2(1,0)), f.x),
      mix(s3Hash(i + vec2(0,1)), s3Hash(i + 1.0), f.x), f.y);
  }

  float s3CloudShape(vec2 p, float detail) {
    mat2 swirl = mat2(1.7, -1.18, 1.18, 1.7);
    float density = s3Noise(p) * 0.54 + s3Noise(swirl * p + 8.2) * 0.28
      + s3Noise(swirl * swirl * p - 3.4) * 0.12 + s3Noise(p * 7.93) * 0.06;
    if (detail > 0.0) density += (s3Noise(swirl * p * 7.9 + 21.0) - .5) * .072;
    if (detail > 1.0) density += (s3Noise(p * 26.1 - 7.0) - .5) * .029;
    return density;
  }
`

// --- src/webgl/starfield.ts

/** Prepend skyNoiseGlsl. Supply projected sky coordinates and ray elevation in a fragment shader. */
export const starfieldGlsl = /* glsl */ `
  float s3Star(vec2 point, float threshold) {
    float value = s3Hash(floor(point));
    vec2 offset = vec2(s3Hash(floor(point) + 17.5), s3Hash(floor(point) - 41.0)) * 0.5 + 0.25;
    float radius = length(fract(point) - offset);
    return smoothstep(threshold, 1.0, value) * (1.0 - smoothstep(0.012, 0.19, radius));
  }

  vec3 s3Starfield(vec2 point, float height, float brightness, float detail) {
    float bright = s3Star(point * 164.0, 0.984);
    float dim = s3Star(point * 319.0 + 43.7, 0.953) * 0.36;
    float starCoverage = 1.0 - smoothstep(.25, .9, length(fwidth(point)) * 497.0);
    float farStars = detail > 1.0 ? s3Star(point * 497.0 - 23.9, .977) * .28 * starCoverage : 0.0;
    return vec3(1.0, 1.05, 1.21) * (bright + dim + farStars) * brightness * smoothstep(0.018, 0.25, height);
  }
`

// --- src/webgl/moon.ts

/** Prepend skyNoiseGlsl. Use unit view and moon directions. Phase 0 is new, 0.5 is full. */
export const moonGlsl = /* glsl */ `
  vec3 s3Moon(vec3 ray, vec3 moon, float phaseTurns, float halo, float copper, float visibility, float detail) {
    float facing = dot(ray, moon);
    if (facing < 0.88 || moon.y <= 0.0) return vec3(0.0);
    vec3 light = vec3(0.0);
    if (halo > 0.01) {
      float radius = acos(clamp(facing, 0.0, 1.0));
      float ring = exp(-abs(radius - 0.292) * 90.0);
      float outer = exp(-abs(radius - 0.323) * 27.0) * 0.28;
      light += (vec3(0.22, 0.43, 0.73) * (ring + outer) + vec3(0.25, 0.13, 0.085) * exp(-abs(radius - 0.278) * 118.0)) * halo;
    }
    float size = mix(0.027, 0.051, copper);
    if (facing > 0.998) {
      vec3 axis = abs(moon.y) < 0.99 ? vec3(0.0, 1.0, 0.0) : vec3(0.0, 0.0, 1.0);
      vec3 right = normalize(cross(axis, moon));
      vec2 uv = vec2(dot(ray, right), dot(ray, cross(moon, right))) / size;
      float radius = length(uv);
      float disk = 1.0 - smoothstep(0.93, 1.0, radius);
      float phase = phaseTurns * 6.2831853;
      vec3 sphere = vec3(uv, sqrt(max(0.0, 1.0 - radius * radius)));
      float lit = smoothstep(-0.045, 0.20, dot(sphere, vec3(sin(phase), 0.06, -cos(phase))));
      lit = mix(0.06 + lit * 0.94, 1.0, max(halo, copper));
      float relief = mix(0.48, 1.0, s3CloudShape(uv * 3.0 + 4.5, detail));
      if (detail > 0.0) relief *= .85 + s3CloudShape(uv * 12.2 - 6.5, detail) * .28;
      light += mix(vec3(0.82, 0.91, 1.14), vec3(1.46, 0.29, 0.075), copper) * disk * lit * relief;
    }
    light += copper * vec3(0.22, 0.035, 0.014) * pow(facing, 85.0);
    return light * smoothstep(0.015, 0.16, moon.y) * visibility;
  }
`

// --- src/webgl/aurora.ts

/** Prepend skyNoiseGlsl. Aim the curtains along a unit XZ heading and blend from green to violet. */
export const auroraGlsl = /* glsl */ `
  vec3 s3Ribbon(float bearing, float height, float layer, float violet, float seconds, float variant, float detail) {
    float wave = 5.0 + variant * 4.0;
    float fold = sin(bearing * wave + seconds * 0.19 + layer) + 0.31 * sin(bearing * 16.8 - seconds * 0.36);
    float bottom = 0.14 + layer * 0.073 + fold * 0.038 + sin(bearing * 2.0) * 0.049;
    float h = height - bottom;
    float veil = smoothstep(-0.017, 0.022, h) * exp(-max(0.0, h) * 7.6);
    float pleats = s3Noise(vec2(bearing * 103.0 + sin(h * 10.0 + layer), seconds * 0.14 + layer));
    if (detail > 0.0) {
      float fibers = s3Noise(vec2(bearing * 263.0 + fold * 4.0 + h * 6.0, seconds * .19 + layer * 2.0));
      pleats *= .68 + fibers * .64;
    }
    float arc = 1.0 - smoothstep(0.56, 1.23, abs(bearing + layer * 0.16));
    vec3 base = mix(vec3(0.04, 0.78, 0.38), vec3(0.21, 0.26, 0.92), violet);
    vec3 edge = mix(vec3(0.27, 0.11, 0.63), vec3(0.82, 0.14, 0.49), violet);
    return mix(base, edge, smoothstep(0.025, 0.19, h)) * veil * arc * (0.09 + pleats * pleats * 0.58);
  }

  vec3 s3Aurora(vec3 ray, vec2 heading, float violet, float seconds, float variant, float detail) {
    float forward = dot(ray.xz, heading);
    float side = dot(ray.xz, vec2(-heading.y, heading.x));
    float bearing = atan(side, max(0.001, forward));
    vec3 arcs = s3Ribbon(bearing, ray.y, 0.0, violet, seconds, variant, detail) + s3Ribbon(bearing, ray.y, 1.8, violet, seconds, variant, detail) * 0.54;
    if (detail > 1.0) arcs += s3Ribbon(bearing + .10, ray.y, 2.8, 1.0 - violet * .6, seconds, variant, detail) * .29;
    return arcs * smoothstep(0.035, 0.53, forward);
  }
`
