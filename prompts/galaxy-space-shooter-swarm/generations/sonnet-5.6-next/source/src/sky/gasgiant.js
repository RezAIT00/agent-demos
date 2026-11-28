// D2 gas giants: banded zonal flow with domain-warped turbulence, differential rotation, vortex storms, limb scatter, ring shadows.
// Exact sphere impostor (see impostor.js) - looks right from 1e11 m down to a few hundred km above the cloud tops.
import * as THREE from 'three';
import { Rng, hash32 } from '../core/rng.js';
import { PlanetImpostor } from './impostor.js';

const SURFACE = /* glsl */ `
uniform vec3 uC0, uC1, uC2, uC3;
uniform float uBandF, uTurb, uFlow, uSeedF, uPole;
uniform vec4 uStorm[4];
uniform vec3 uStormCol[4];

vec3 gas_palette(float v) {
  vec3 c = mix(uC0, uC1, smoothstep(0.22, 0.62, v));
  return mix(c, uC2, smoothstep(0.60, 0.92, v) * 0.9);
}

vec3 asc_surface(vec3 n, vec3 pl, vec3 Prel, vec3 rd, vec3 L, vec3 E) {
  float lat = asin(clamp(pl.y, -1.0, 1.0));
  float lon = atan(pl.z, pl.x);
  float shear = sin(lat * uBandF * 0.55 + uSeedF * 6.0) * uFlow;
  float lon2 = lon + shear * uTime * 0.002;
  vec3 P = vec3(cos(lon2), sin(lon2), 0.0) * 1.7 + vec3(0.0, 0.0, lat * 3.6);
  vec3 w = vec3(sk_fbm(P + vec3(uSeedF * 7.0), 4), sk_fbm(P + vec3(4.1, uSeedF * 3.0, 9.3), 4), sk_fbm(P + vec3(7.7, 1.3, uSeedF * 5.0), 4));
  float bs = lat * uBandF + (w.x - 0.5) * uTurb;
  float v = 0.5 + 0.30 * sin(bs) + 0.18 * sin(bs * 2.37 + 1.3 + uSeedF * 5.0) + 0.24 * (sk_noise(vec3(bs * 1.7, uSeedF * 11.0, 2.0)) - 0.5);
  v += 0.10 * sin(bs * 6.3 + sk_noise(vec3(bs * 2.0, 3.0, uSeedF)) * 4.0);
  v = smoothstep(0.06, 0.94, clamp(v, 0.0, 1.0));
  vec3 col = gas_palette(v);
  float t2 = sk_fbm(P * 3.8 + (w - 0.5) * 2.4, 5);
  col *= 0.58 + 0.84 * t2;
  col = mix(col, uC3, smoothstep(0.62, 0.9, t2) * 0.14 * v);
  for (int i = 0; i < 4; i++) {
    vec4 s = uStorm[i];
    if (s.z <= 0.0) continue;
    float dl = lon - s.x; dl = dl - 6.2831853 * floor((dl + 3.1415927) / 6.2831853);
    vec2 d = vec2(dl * cos(lat), lat - s.y) / vec2(s.z, s.z * s.w);
    float r = length(d);
    if (r < 1.3) {
      float th = atan(d.y, d.x) + (1.3 - r) * 5.5;
      float sw = 0.5 + 0.5 * sin(th * 3.0 + r * 9.0);
      vec3 sc = uStormCol[i] * (0.62 + 0.6 * sw);
      col = mix(col, sc, smoothstep(1.0, 0.55, r) * 0.93);
      col += uStormCol[i] * 0.10 * smoothstep(1.3, 1.05, r) * smoothstep(0.85, 1.1, r);
    }
  }
  float lm = dot(col, vec3(0.30, 0.59, 0.11));
  col = mix(vec3(lm), col, 1.40);                     // richer colour (filmic curves desaturate bright pastels)
  col = pow(max(col, vec3(0.0)), vec3(1.10));
  float pa = smoothstep(0.55, 1.0, abs(pl.y));
  col = mix(col, col * vec3(0.55, 0.66, 0.88), pa * uPole);
  float ndl = dot(n, L);
  float rs = asc_ringShadow(Prel, L);
  float diff = clamp((ndl + 0.12) / 1.12, 0.0, 1.0);
  float mu = clamp(dot(n, -rd), 0.0, 1.0);
  float limb = 0.50 + 0.50 * pow(mu, 0.5);
  return col * E * (diff * rs * limb + 0.016);       // night side keeps a faint ring/sky-shine so the banding never goes pitch black
}
`;

// [dark band, light band, accent band, storm/wisp]
export const GAS_PALETTES = [
  { n: 'jovian', c: [[0.30, 0.17, 0.09], [0.86, 0.70, 0.50], [0.58, 0.30, 0.17], [0.80, 0.30, 0.14]], haze: [1.0, 0.78, 0.55], temp: [0.5, 1.0] },
  { n: 'saturnian', c: [[0.50, 0.38, 0.20], [0.96, 0.86, 0.62], [0.72, 0.56, 0.34], [0.92, 0.80, 0.50]], haze: [1.0, 0.86, 0.6], temp: [0.4, 0.9] },
  { n: 'ice', c: [[0.04, 0.26, 0.52], [0.30, 0.72, 0.86], [0.10, 0.44, 0.70], [0.85, 0.96, 1.0]], haze: [0.45, 0.8, 1.0], temp: [0, 0.45] },
  { n: 'neptune', c: [[0.03, 0.09, 0.42], [0.20, 0.42, 0.92], [0.08, 0.2, 0.62], [0.92, 0.96, 1.0]], haze: [0.35, 0.55, 1.0], temp: [0, 0.4] },
  { n: 'toxic', c: [[0.20, 0.28, 0.05], [0.76, 0.80, 0.30], [0.42, 0.55, 0.12], [0.96, 0.86, 0.40]], haze: [0.9, 1.0, 0.5], temp: [0.3, 0.8] },
  { n: 'violet', c: [[0.20, 0.06, 0.36], [0.80, 0.52, 0.90], [0.44, 0.20, 0.66], [1.0, 0.70, 0.86]], haze: [0.8, 0.55, 1.0], temp: [0.2, 0.7] },
  { n: 'ember', c: [[0.28, 0.05, 0.035], [0.96, 0.46, 0.18], [0.58, 0.17, 0.07], [1.0, 0.86, 0.5]], haze: [1.0, 0.55, 0.3], temp: [0.7, 1.0] },
  { n: 'teal', c: [[0.03, 0.22, 0.22], [0.46, 0.86, 0.76], [0.10, 0.46, 0.46], [0.96, 1.0, 0.86]], haze: [0.5, 1.0, 0.85], temp: [0.1, 0.6] },
];

export class GasGiant extends PlanetImpostor {
  constructor(engine, body) {
    const desc = (body && body.desc) || {};
    const rng = new Rng(hash32((desc.seed || 1) >>> 0, 'gas'));
    const temp = desc.climate && desc.climate.temp != null ? desc.climate.temp : rng.next();
    let cands = GAS_PALETTES.filter((p) => temp >= p.temp[0] && temp <= p.temp[1]);
    if (!cands.length) cands = GAS_PALETTES;
    const pal = desc.gasPalette != null ? GAS_PALETTES[desc.gasPalette % GAS_PALETTES.length]
      : Array.isArray(desc.palette) && desc.palette.length >= 4 ? { c: desc.palette, haze: desc.palette[1] } : rng.pick(cands);
    const c3 = (c) => new THREE.Vector3(c[0], c[1], c[2]);
    const storms = new Float32Array(16), stormCols = new Float32Array(12);   // flat typed arrays (uniform vec4[4] / vec3[4]): no per-draw allocation in three's uniform upload
    const ns = rng.int(1, 3);
    for (let i = 0; i < 4; i++) {
      if (i < ns) {
        storms.set([rng.range(-0.9, 0.9) + 0.3, rng.range(-0.5, -0.15), i === 0 ? rng.range(0.26, 0.40) : rng.range(0.06, 0.14), rng.range(0.45, 0.65)], i * 4);
        const sc = i === 0 ? pal.c[3] : pal.c[1];
        stormCols.set([sc[0], sc[1], sc[2]], i * 3);
      } else { storms.set([0, 0, 0, 1], i * 4); }
    }
    const extra = {
      uC0: { value: c3(pal.c[0]) }, uC1: { value: c3(pal.c[1]) }, uC2: { value: c3(pal.c[2]) }, uC3: { value: c3(pal.c[3]) },
      uBandF: { value: rng.range(7, 15) }, uTurb: { value: rng.range(2.2, 3.8) }, uFlow: { value: rng.range(0.4, 1.0) }, uSeedF: { value: rng.range(0, 6) },
      uPole: { value: rng.range(0.4, 0.9) }, uStorm: { value: storms }, uStormCol: { value: stormCols },
    };
    super(engine, body, SURFACE, extra, true);
    // limb scatter tinted by the haze colour of the palette
    const hz = pal.haze, hm = Math.max(hz[0], hz[1], hz[2]);
    const k = 1.3 / this.atm.Hs;
    this.u.uBetaR.value.set((hz[0] / hm) * k, (hz[1] / hm) * k, (hz[2] / hm) * k);
    this.u.uBetaM.value = 0.06 * k;
    this.u.uAtmGain.value = 3.2;
    this.palette = pal.n;
  }
  update(dt) { this.alpha = 1; }
}
