import * as THREE from 'three';

// Zone 4 spatial envelope:
// Dense cathedral covers s = 0.55 .. 0.76 (t = 24.5 .. 34.5 s).
// Siphonophore curtains, comb-jelly ribbons, and plankton gracefully extend into
// the lower spiraling ascent (up to s = 0.785) for dramatic upward payoff.
export const S_START = 0.548;
export const S_CORE_START = 0.555;
export const S_CORE_END = 0.760;
export const S_ASCENT_END = 0.785;

// Hard corridor clearance rules (CONTRACT.md: >= 12 m absolute, >= 13 m hero, >= 18 m solid).
export const CLEAR_HERO = 13.8;
export const CLEAR_GIANT = 16.5;
export const CLEAR_CURTAIN = 15.5;
export const CLEAR_SOLID = 19.5;

// Five curated deep-sea bioluminescent species palettes (sRGB hex).
// Designed for rich saturation under ACES Filmic tone mapping without white blowout.
export const SPECIES_PALETTES = [
  {
    name: 'electric_cyan',
    core:   new THREE.Color('#00e6ff'),
    rim:    new THREE.Color('#2c6bff'),
    accent: new THREE.Color('#9effff'),
    deep:   new THREE.Color('#011936')
  },
  {
    name: 'hot_magenta',
    core:   new THREE.Color('#ff249c'),
    rim:    new THREE.Color('#8c1eff'),
    accent: new THREE.Color('#ff9ce4'),
    deep:   new THREE.Color('#260422')
  },
  {
    name: 'ultraviolet',
    core:   new THREE.Color('#8b38ff'),
    rim:    new THREE.Color('#00dcff'),
    accent: new THREE.Color('#d2b0ff'),
    deep:   new THREE.Color('#130530')
  },
  {
    name: 'biolum_gold',
    core:   new THREE.Color('#ffb926'),
    rim:    new THREE.Color('#ff451f'),
    accent: new THREE.Color('#ffeba0'),
    deep:   new THREE.Color('#2a1004')
  },
  {
    name: 'aqua_emerald',
    core:   new THREE.Color('#00ffa6'),
    rim:    new THREE.Color('#0098ff'),
    accent: new THREE.Color('#b0ffea'),
    deep:   new THREE.Color('#022424')
  }
];

export function pickPalette(rng, weights = [0.34, 0.24, 0.19, 0.13, 0.10]) {
  const x = rng();
  let acc = 0;
  for (let i = 0; i < weights.length; i++) {
    acc += weights[i];
    if (x <= acc) return SPECIES_PALETTES[i];
  }
  return SPECIES_PALETTES[0];
}

export function range(rng, a, b) {
  return a + (b - a) * rng();
}

export function enforceClearance(right, up, minRadius) {
  const d = Math.hypot(right, up);
  if (d >= minRadius) return [right, up];
  if (d < 1e-4) return [minRadius, 0];
  const k = minRadius / d;
  return [right * k, up * k];
}

/**
 * Cached track lookup over [sMin, sMax] for ultra-fast placement & curve clearance checks.
 */
export function createTrackCache(track, sMin = 0.50, sMax = 0.84, count = 260) {
  const frames = [];
  for (let i = 0; i <= count; i++) {
    const s = sMin + (sMax - sMin) * (i / count);
    frames.push(track.getFrame(s));
  }

  function sample(s) {
    const u = Math.max(0, Math.min(1, (s - sMin) / (sMax - sMin))) * count;
    const i0 = Math.floor(u);
    const i1 = Math.min(count, i0 + 1);
    const f = u - i0;
    const a = frames[i0];
    const b = frames[i1];
    const pos = a.pos.clone().lerp(b.pos, f);
    const tangent = a.tangent.clone().lerp(b.tangent, f).normalize();
    const right = a.right.clone().lerp(b.right, f).normalize();
    const up = a.up.clone().lerp(b.up, f).normalize();
    return { s, pos, tangent, right, up };
  }

  function point(s, rightOff = 0, upOff = 0) {
    const fr = sample(s);
    return fr.pos
      .addScaledVector(fr.right, rightOff)
      .addScaledVector(fr.up, upOff);
  }

  // Exact minimum distance from world point p to the sampled track centerline
  function minDistToTrack(p, hintS = null) {
    let iStart = 0;
    let iEnd = count;
    if (hintS !== null) {
      const center = Math.round(((hintS - sMin) / (sMax - sMin)) * count);
      iStart = Math.max(0, center - 45);
      iEnd = Math.min(count, center + 45);
    }
    let bestSq = Infinity;
    for (let i = iStart; i <= iEnd; i++) {
      const dSq = p.distanceToSquared(frames[i].pos);
      if (dSq < bestSq) bestSq = dSq;
    }
    return Math.sqrt(bestSq);
  }

  // Returns true if the entire vertical segment from pBot to pTop stays >= minClear from track
  function segmentClear(pBot, pTop, minClear, hintS = null, steps = 9) {
    const tmp = new THREE.Vector3();
    for (let k = 0; k <= steps; k++) {
      tmp.lerpVectors(pBot, pTop, k / steps);
      if (minDistToTrack(tmp, hintS) < minClear) return false;
    }
    return true;
  }

  return { sMin, sMax, frames, sample, point, minDistToTrack, segmentClear };
}

/**
 * Shared GLSL snippet for abyssal distance fade (dark-indigo depth falloff)
 * and safe linear->ACES/sRGB output matching Three.js PBR pipeline.
 */
export const GLSL_FOG_NOISE = /* glsl */ `
float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

float abyssalFogFactor(float dist, float density) {
  float d = dist * density;
  return exp(-d * d);
}

vec3 biolumToneFade(vec3 col, float dist, float density, bool isAdditive) {
  float f = abyssalFogFactor(dist, density);
  if (isAdditive) {
    return col * f;
  }
  vec3 abyssTint = vec3(0.002, 0.006, 0.022);
  return mix(abyssTint, col, f);
}
`;
