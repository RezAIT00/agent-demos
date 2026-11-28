// WP-D1 system.js - deterministic star-system / planet descriptor generator (CONTRACT section 4.1). PURE: no three, no DOM, Node-testable.
// generateSystem(rec) -> SystemDesc.  `rec` is one galaxy star record (see galaxy.js): { id, seed, name, posLy, cls, temp, lum, giant, danger, home }.
// Conventions chosen here (documented for B/C/D2/F/H):
//  * Flat `planets[]`: each planet is followed by its moons. `planetIndex` everywhere == index into this array. ids are `${systemId}.${index}`.
//  * orbit.parent === null  -> orbits the star, elements in the ecliptic (XZ plane, +Y up). Else elements are in the PARENT's equatorial frame.
//  * Star light at distance d from the star:  uSunColor = star.color * star.power * (star.refDist / d)^2.  refDist = the habitable-zone distance of THIS star
//    (a planet there sees a white Lambert surface at ~power = 3.0 HDR).
//  * palette[0] = average visible disk colour (linear, includes clouds) for far views; palette[1..] = secondary surface colours (gas giants: band colours).
//  * rings.tilt === planet.axialTilt (rings lie in the equatorial plane).  Spin axis = Ry(tiltAzimuth)*Rx(axialTilt)*(0,1,0); tiltAzimuth is 0 for ringed planets.
//  * Rocky planets also carry extras: spin0 (rad), tiltAzimuth (rad), mu (m^3/s^2 = gravity*radius^2), tidallyLocked(bool).
import { Rng, hash32 } from '../core/rng.js';
import { planetName, moonName, romanize } from './names.js';
import { orbitalPeriod, hillRadius, MU_SUN } from './orbits.js';

export const CLS = ['O', 'B', 'A', 'F', 'G', 'K', 'M'];
/** T [K], L (game luminosity, rel), R [m], M (solar masses) ranges per class. */
export const CLS_TAB = {
  O: { T: [30000, 42000], L: [90, 300], R: [2.3e8, 2.5e8], M: [20, 50] },
  B: { T: [11000, 28000], L: [14, 70], R: [2.1e8, 2.4e8], M: [4, 12] },
  A: { T: [7600, 10000], L: [5, 14], R: [1.9e8, 2.2e8], M: [1.8, 3] },
  F: { T: [6100, 7500], L: [1.6, 4], R: [1.65e8, 1.95e8], M: [1.2, 1.6] },
  G: { T: [5300, 6000], L: [0.7, 1.5], R: [1.4e8, 1.8e8], M: [0.85, 1.15] },
  K: { T: [3900, 5200], L: [0.2, 0.65], R: [1.0e8, 1.45e8], M: [0.55, 0.85] },
  M: { T: [2500, 3800], L: [0.04, 0.17], R: [6e7, 1.05e8], M: [0.12, 0.5] },
};

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const lerp = (a, b, t) => a + (b - a) * t;
const mixc = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const mul = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
const jit = (r, c, amt = 0.1) => [c[0] * (1 + r.range(-amt, amt)), c[1] * (1 + r.range(-amt, amt)), c[2] * (1 + r.range(-amt, amt))];
const r3 = (c) => [+c[0].toFixed(4), +c[1].toFixed(4), +c[2].toFixed(4)];
const lum = (c) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
function wpick(r, table) { // table: {key: weight}
  let sum = 0; for (const k in table) sum += table[k];
  let x = r.next() * sum;
  for (const k in table) { x -= table[k]; if (x <= 0) return k; }
  return Object.keys(table)[0];
}

/** Blackbody -> linear RGB, max-normalised to 1. */
export function kelvinToRGB(K) {
  const t = K / 100; let r, g, b;
  if (t <= 66) { r = 255; g = 99.4708025861 * Math.log(t) - 161.1195681661; } else { r = 329.698727446 * Math.pow(t - 60, -0.1332047592); g = 288.1221695283 * Math.pow(t - 60, -0.0755148492); }
  if (t >= 66) b = 255; else if (t <= 19) b = 0; else b = 138.5177312231 * Math.log(t - 10) - 305.0447927307;
  const lin = (v) => Math.pow(clamp(v, 0, 255) / 255, 2.2);
  const c = [lin(r), lin(g), lin(b)];
  const m = Math.max(c[0], c[1], c[2]);
  return [c[0] / m, c[1] / m, c[2] / m];
}

// ------------------------------------------------------------------------------------------------------------------------------------
// STAR
export function makeStar(rec, r) {
  const cls = CLS[rec.cls], tab = CLS_TAB[cls];
  const L = rec.lum;
  const t = clamp((Math.log(L / (rec.giant ? 1 : tab.L[0]))) / Math.log(tab.L[1] / tab.L[0]), 0, 1);
  let radius = rec.giant ? r.range(1.9e8, 2.5e8) : lerp(tab.R[0], tab.R[1], t) * r.range(0.97, 1.03);
  radius = clamp(radius, 6e7, 2.5e8);
  const mass = rec.giant ? r.range(1.0, 1.8) : lerp(tab.M[0], tab.M[1], t);
  const color = kelvinToRGB(rec.temp);
  const power = 3.0 / lum(color);
  const refDist = 2.4e10 * Math.pow(L, 0.3);
  const mu = MU_SUN * mass;
  return {
    cls, temperature: Math.round(rec.temp), radius, luminosity: +L.toFixed(4), color: r3(color), power: +power.toFixed(3), refDist,
    name: rec.name, mass: +mass.toFixed(3), mu, gravity: mu / (radius * radius), giant: !!rec.giant, spin: r.range(0.2, 1.0) * 1e-5,
  };
}

// ------------------------------------------------------------------------------------------------------------------------------------
// PALETTES / LOOKS
const OCEANS = [
  { w: 50, c: [0.015, 0.20, 0.30], d: [0.002, 0.02, 0.09] }, // classic teal-blue
  { w: 12, c: [0.010, 0.25, 0.22], d: [0.002, 0.04, 0.06] }, // emerald/turquoise
  { w: 10, c: [0.12, 0.04, 0.30], d: [0.02, 0.005, 0.10] }, // violet
  { w: 7, c: [0.30, 0.08, 0.18], d: [0.08, 0.010, 0.05] }, // rose
  { w: 8, c: [0.02, 0.16, 0.08], d: [0.003, 0.04, 0.02] }, // deep green
  { w: 13, c: [0.0, 0.12, 0.38], d: [0.0, 0.01, 0.12] }, // cobalt
];
function pickOcean(r, exotic = true) {
  const tab = {}; OCEANS.forEach((o, i) => { tab[i] = (i === 0 || exotic) ? o.w : 0; });
  const o = OCEANS[+wpick(r, tab)];
  return { color: r3(jit(r, o.c, 0.12)), deep: r3(jit(r, o.d, 0.15)), clarity: +r.range(0.4, 0.9).toFixed(3), foam: +r.range(0.3, 0.8).toFixed(3) };
}
const SKIES = [ // alien rayleigh spectra (1/m)
  { w: 40, v: [18e-6, 8e-6, 34e-6], name: 'violet' },
  { w: 30, v: [4e-6, 20e-6, 24e-6], name: 'teal' },
  { w: 30, v: [26e-6, 13e-6, 5.5e-6], name: 'amber' },
];
function alienRayleigh(r) { const s = SKIES[+wpick(r, { 0: 40, 1: 30, 2: 30 })]; return [s.v[0] * r.range(0.85, 1.2), s.v[1] * r.range(0.85, 1.2), s.v[2] * r.range(0.85, 1.2)]; }
function earthLike(r, o = {}) {
  const k = r.range(0.85, 1.25), j = () => r.range(0.94, 1.06), sh = r.range(7000, 9500);
  return {
    height: sh * r.range(7.5, 10), pressure: o.pressure ?? r.range(0.75, 1.5),
    rayleigh: o.rayleigh || [5.8e-6 * k * j(), 13.5e-6 * k * j(), 33.1e-6 * k * j()],
    mie: o.mie ?? r.range(2e-6, 4.5e-6), mieG: o.mieG ?? r.range(0.74, 0.82), scaleH: { r: sh, m: o.scaleM ?? r.range(1000, 1500) }, tint: o.tint || [1, 1, 1],
  };
}
const DESERTS = [ // [name, colours]
  [[0.52, 0.24, 0.10], [0.66, 0.40, 0.20], [0.30, 0.14, 0.07], [0.9, 0.78, 0.65]], // rust
  [[0.62, 0.48, 0.24], [0.74, 0.60, 0.34], [0.40, 0.30, 0.15], [0.95, 0.9, 0.78]], // gold
  [[0.60, 0.34, 0.30], [0.72, 0.46, 0.40], [0.36, 0.19, 0.20], [0.95, 0.85, 0.82]], // salmon
  [[0.78, 0.74, 0.66], [0.86, 0.82, 0.74], [0.5, 0.46, 0.42], [1.0, 1.0, 0.96]], // gypsum white
  [[0.40, 0.10, 0.07], [0.55, 0.18, 0.10], [0.20, 0.05, 0.04], [0.8, 0.5, 0.4]], // deep red
  [[0.50, 0.40, 0.55], [0.62, 0.50, 0.66], [0.32, 0.24, 0.40], [0.9, 0.85, 0.95]], // mauve
];
const BARRENS = [
  [[0.22, 0.21, 0.20], [0.30, 0.28, 0.26], [0.12, 0.12, 0.12], [0.5, 0.48, 0.46]], // grey regolith
  [[0.35, 0.30, 0.24], [0.45, 0.38, 0.30], [0.2, 0.17, 0.14], [0.6, 0.55, 0.5]], // ochre
  [[0.34, 0.17, 0.12], [0.45, 0.24, 0.17], [0.18, 0.08, 0.06], [0.6, 0.4, 0.35]], // red rock
  [[0.09, 0.09, 0.10], [0.15, 0.15, 0.17], [0.04, 0.04, 0.05], [0.3, 0.3, 0.32]], // basalt
  [[0.26, 0.30, 0.34], [0.34, 0.39, 0.44], [0.14, 0.17, 0.2], [0.55, 0.6, 0.65]], // blue-slate
];
const ICES = [
  [[0.75, 0.85, 0.95], [0.55, 0.72, 0.88], [0.35, 0.50, 0.70], [0.97, 0.98, 1.0]],
  [[0.80, 0.78, 0.78], [0.62, 0.58, 0.58], [0.45, 0.35, 0.33], [1.0, 0.97, 0.95]], // dirty/tholin
  [[0.85, 0.72, 0.78], [0.7, 0.55, 0.65], [0.5, 0.35, 0.5], [1.0, 0.95, 0.98]], // methane-pink
  [[0.55, 0.78, 0.82], [0.35, 0.62, 0.72], [0.2, 0.45, 0.6], [0.9, 1.0, 1.0]], // cyan
];
const CRYSTALS = [
  [[0.35, 0.20, 0.65], [0.20, 0.60, 0.70], [0.80, 0.40, 0.80], [0.9, 0.9, 1.0]],
  [[0.10, 0.45, 0.55], [0.25, 0.75, 0.75], [0.7, 0.9, 0.95], [1, 1, 1]],
  [[0.60, 0.15, 0.40], [0.85, 0.35, 0.65], [0.30, 0.08, 0.30], [1.0, 0.8, 0.95]],
  [[0.15, 0.55, 0.30], [0.30, 0.80, 0.50], [0.08, 0.30, 0.25], [0.8, 1.0, 0.9]],
];
const GAS_PAL = {
  hot: [[0.12, 0.06, 0.04], [0.45, 0.18, 0.06], [0.85, 0.35, 0.08], [0.2, 0.1, 0.07], [0.65, 0.28, 0.1]],
  jovian: [[0.80, 0.64, 0.44], [0.60, 0.42, 0.28], [0.92, 0.82, 0.64], [0.46, 0.30, 0.22], [0.96, 0.90, 0.80], [0.70, 0.50, 0.34]],
  cold: [[0.62, 0.78, 0.80], [0.40, 0.58, 0.66], [0.85, 0.92, 0.92], [0.30, 0.44, 0.56], [0.72, 0.84, 0.86]],
  ice: [[0.10, 0.24, 0.60], [0.18, 0.42, 0.80], [0.30, 0.58, 0.90], [0.06, 0.16, 0.42], [0.45, 0.72, 0.95]],
  exotic: [
    [[0.62, 0.20, 0.48], [0.80, 0.38, 0.62], [0.38, 0.12, 0.40], [0.92, 0.60, 0.78]],
    [[0.05, 0.45, 0.42], [0.10, 0.62, 0.55], [0.03, 0.25, 0.30], [0.40, 0.80, 0.70]],
    [[0.80, 0.72, 0.20], [0.90, 0.85, 0.40], [0.55, 0.45, 0.10], [0.95, 0.92, 0.60]],
    [[0.50, 0.06, 0.05], [0.75, 0.18, 0.10], [0.25, 0.03, 0.04], [0.90, 0.50, 0.30]],
    [[0.20, 0.10, 0.55], [0.40, 0.25, 0.80], [0.12, 0.05, 0.35], [0.65, 0.55, 0.95]],
  ],
};

// ------------------------------------------------------------------------------------------------------------------------------------
// ROCKY PLANET LOOKS.  Returns { radius, terrain, climate, atmosphere, clouds, ocean, palette, volcanic }
function buildRocky(r, type, ctx) {
  const warm = clamp(0.5 + 0.13 * ctx.tau, 0, 1);
  const g = !!ctx.garden, moon = !!ctx.isMoon;
  let R, amp, rough, cont, sea = null, climate, atmo = null, clouds = null, ocean = null, palette;
  const white = [0.97, 0.97, 0.97];
  switch (type) {
    case 'terran': {
      R = g ? r.range(3.3e6, 3.7e6) : moon ? r.range(1.8e6, 3.0e6) : r.range(2.5e6, 3.8e6);
      amp = g ? r.range(9e3, 1.2e4) : r.range(6e3, 1.2e4); rough = r.range(0.45, 0.75); cont = g ? r.range(0.47, 0.55) : r.range(0.3, 0.65); // B: landFrac ~ tp.land + (cont-0.5)*0.45  (garden tuned so the home world is ~30% land, Earth-like; re-check with d1_selftest.mjs)
      sea = amp * (g ? r.range(0.10, 0.16) : r.range(0.04, 0.18));
      climate = { temp: clamp(warm + r.range(-0.06, 0.06), 0.2, 0.8), humidity: r.range(0.4, 0.75), ice: clamp(0.55 - warm * 0.8 + r.range(-0.05, 0.1), 0.05, 0.5), volcanism: r.range(0.03, 0.2), life: g ? r.range(0.85, 0.97) : r.range(0.6, 0.95) };
      atmo = !g && r.chance(0.1) ? earthLike(r, { rayleigh: alienRayleigh(r) }) : earthLike(r, g ? { pressure: 1.0, rayleigh: [5.8e-6 * 1.05, 13.5e-6 * 1.0, 33.1e-6 * 1.05], mie: 2.6e-6, mieG: 0.78 } : {});
      clouds = { coverage: g ? r.range(0.44, 0.56) : r.range(0.35, 0.62), altitude: r.range(2500, 6500), thickness: r.range(1200, 3000), color: [0.97, 0.97, 0.97], speed: r.range(6, 22) };
      ocean = g ? { color: [0.015, 0.20, 0.30], deep: [0.002, 0.02, 0.09], clarity: 0.75, foam: 0.6 } : pickOcean(r, r.chance(0.35));
      const oc = ocean.color, land = jit(r, [0.12, 0.30, 0.09], 0.2);
      palette = [mixc(mixc(mul(oc, 2.2), land, 0.28), white, 0.22), mul(oc, 1.5), land, jit(r, [0.38, 0.30, 0.18], 0.15), white];
      break;
    }
    case 'ocean': {
      R = r.range(2.4e6, 3.8e6); amp = r.range(3e3, 7e3); rough = r.range(0.3, 0.55); cont = r.range(0.45, 0.8); sea = amp * r.range(0.1, 0.4); // B: ocean landFrac = 0.10 + (cont-0.5)*0.45 (islands)
      climate = { temp: clamp(warm + r.range(-0.05, 0.08), 0.25, 0.85), humidity: r.range(0.85, 1), ice: clamp(0.5 - warm * 0.7, 0.03, 0.4), volcanism: r.range(0.02, 0.15), life: r.range(0.45, 0.9) };
      atmo = earthLike(r, { mie: r.range(3e-6, 6e-6), pressure: r.range(0.9, 1.6) });
      clouds = { coverage: r.range(0.55, 0.85), altitude: r.range(2000, 6000), thickness: r.range(1500, 3500), color: [0.97, 0.97, 0.98], speed: r.range(8, 26) };
      ocean = pickOcean(r, r.chance(0.4));
      palette = [mixc(mul(ocean.color, 2.4), white, 0.3), mul(ocean.color, 1.6), [0.3, 0.4, 0.25], white];
      break;
    }
    case 'jungle': {
      R = r.range(2.2e6, 3.5e6); amp = r.range(5e3, 1e4); rough = r.range(0.4, 0.7); cont = r.range(0.65, 1.0); sea = amp * r.range(-0.04, 0.05);
      climate = { temp: clamp(warm + r.range(0.04, 0.14), 0.55, 0.9), humidity: r.range(0.85, 1), ice: 0.02, volcanism: r.range(0.05, 0.3), life: r.range(0.9, 1) };
      atmo = earthLike(r, { pressure: r.range(1.2, 1.9), mie: r.range(5e-6, 9e-6), tint: [0.88, 1.0, 0.82], rayleigh: [5.8e-6 * 1.1, 13.5e-6 * 1.2, 33.1e-6 * 0.95] });
      clouds = { coverage: r.range(0.55, 0.85), altitude: r.range(1800, 5000), thickness: r.range(1800, 3800), color: [0.93, 0.97, 0.93], speed: r.range(4, 14) };
      ocean = { color: r3(jit(r, [0.02, 0.16, 0.10], 0.15)), deep: r3(jit(r, [0.003, 0.04, 0.03], 0.15)), clarity: +r.range(0.3, 0.6).toFixed(3), foam: +r.range(0.3, 0.6).toFixed(3) };
      const gr = jit(r, [0.04, 0.24, 0.06], 0.2);
      palette = [mixc(gr, [0.4, 0.5, 0.45], 0.25), gr, [0.08, 0.30, 0.12], [0.02, 0.12, 0.2], [0.45, 0.4, 0.2]];
      break;
    }
    case 'desert': {
      R = moon ? r.range(1.2e6, 2.4e6) : r.range(1.5e6, 3.4e6); amp = r.range(5e3, 1.2e4); rough = r.range(0.4, 0.8); cont = 0.5;
      climate = { temp: clamp(warm + r.range(0.05, 0.2), 0.5, 0.95), humidity: r.range(0, 0.1), ice: r.range(0, 0.08), volcanism: r.range(0.02, 0.25), life: r.range(0, 0.15) };
      if (r.chance(0.82)) {
        const sh = r.range(9000, 13000);
        atmo = { height: sh * 7, pressure: r.range(0.2, 0.9), rayleigh: [9e-6 * r.range(0.8, 1.3), 14e-6 * r.range(0.8, 1.3), 24e-6 * r.range(0.8, 1.2)], mie: r.range(1.2e-5, 3e-5), mieG: 0.7, scaleH: { r: sh, m: 2500 }, tint: [1.0, 0.82, 0.62] };
      }
      if (atmo && r.chance(0.25)) clouds = { coverage: r.range(0.05, 0.2), altitude: r.range(6000, 10000), thickness: 1500, color: [0.85, 0.7, 0.55], speed: r.range(10, 30) };
      palette = jit0(r, DESERTS[r.int(0, DESERTS.length - 1)]);
      break;
    }
    case 'ice': {
      R = moon ? r.range(1e6, 2.3e6) : r.range(1e6, 3e6); amp = r.range(4e3, 1e4); rough = r.range(0.35, 0.7); cont = 0.5;
      climate = { temp: r.range(0, 0.2), humidity: r.range(0.1, 0.4), ice: r.range(0.85, 1), volcanism: r.range(0, 0.15), life: r.range(0, 0.08) };
      if (!moon && r.chance(0.65)) {
        const sh = r.range(6000, 9000);
        atmo = { height: sh * 7, pressure: r.range(0.1, 0.7), rayleigh: [4e-6 * r.range(0.8, 1.2), 9e-6 * r.range(0.8, 1.2), 22e-6 * r.range(0.8, 1.2)], mie: 1e-6, mieG: 0.78, scaleH: { r: sh, m: 1200 }, tint: [0.9, 0.97, 1.0] };
        if (r.chance(0.5)) clouds = { coverage: r.range(0.1, 0.35), altitude: r.range(7000, 12000), thickness: 1200, color: [0.92, 0.96, 1.0], speed: r.range(10, 30) };
      }
      palette = jit0(r, ICES[r.int(0, ICES.length - 1)]);
      break;
    }
    case 'lava': {
      R = moon ? r.range(1.0e6, 2.2e6) : r.range(1.2e6, 3.2e6); amp = r.range(8e3, 1.4e4); rough = r.range(0.55, 0.9); cont = 0.5;
      climate = { temp: r.range(0.9, 1), humidity: 0, ice: 0, volcanism: r.range(0.8, 1), life: 0 };
      if (r.chance(0.8)) {
        const sh = r.range(8000, 12000);
        atmo = { height: sh * 8, pressure: r.range(0.8, 2.0), rayleigh: [30e-6 * r.range(0.8, 1.2), 13e-6 * r.range(0.8, 1.2), 6e-6 * r.range(0.8, 1.2)], mie: r.range(1.8e-5, 4e-5), mieG: 0.65, scaleH: { r: sh, m: 3000 }, tint: [1.0, 0.5, 0.25] };
        if (r.chance(0.8)) clouds = { coverage: r.range(0.4, 0.85), altitude: r.range(4000, 9000), thickness: r.range(2500, 4500), color: [0.10, 0.075, 0.07], speed: r.range(15, 40) };
      }
      palette = [[0.10, 0.06, 0.05], [0.04, 0.03, 0.03], [1.0, 0.35, 0.05], [0.35, 0.12, 0.04]];
      break;
    }
    case 'crystal': {
      R = moon ? r.range(1.0e6, 2.2e6) : r.range(1.2e6, 2.9e6); amp = r.range(7e3, 1.4e4); rough = r.range(0.5, 0.85); cont = 0.5;
      climate = { temp: r.range(0.3, 0.6), humidity: r.range(0.1, 0.3), ice: r.range(0.1, 0.3), volcanism: r.range(0.05, 0.3), life: r.range(0.2, 0.6) };
      if (r.chance(0.85)) {
        const sh = r.range(7000, 10000);
        atmo = { height: sh * 8, pressure: r.range(0.3, 1.1), rayleigh: alienRayleigh(r), mie: r.range(3e-6, 8e-6), mieG: 0.8, scaleH: { r: sh, m: 1500 }, tint: [0.95, 0.85, 1.0] };
        if (r.chance(0.55)) clouds = { coverage: r.range(0.1, 0.4), altitude: r.range(4000, 9000), thickness: r.range(1000, 2200), color: [0.9, 0.75, 1.0], speed: r.range(8, 24) };
      }
      palette = jit0(r, CRYSTALS[r.int(0, CRYSTALS.length - 1)]);
      break;
    }
    case 'toxic': {
      R = moon ? r.range(1.4e6, 2.6e6) : r.range(2.0e6, 3.8e6); amp = r.range(4e3, 9e3); rough = r.range(0.4, 0.7); cont = r.range(0.3, 0.7);
      if (r.chance(0.35)) sea = amp * r.range(0.05, 0.3);
      climate = { temp: r.range(0.7, 0.95), humidity: r.range(0.2, 0.5), ice: 0, volcanism: r.range(0.3, 0.7), life: r.range(0.1, 0.35) };
      { const sh = r.range(8000, 11000);
        atmo = { height: sh * 9, pressure: r.range(1.4, 2.0), rayleigh: [20e-6 * r.range(0.85, 1.15), 24e-6 * r.range(0.85, 1.15), 6e-6 * r.range(0.8, 1.3)], mie: r.range(1.2e-5, 2.5e-5), mieG: 0.72, scaleH: { r: sh, m: 2200 }, tint: [0.9, 1.0, 0.5] }; }
      clouds = { coverage: r.range(0.7, 1.0), altitude: r.range(5000, 11000), thickness: r.range(3000, 5000), color: [0.70, 0.75, 0.30], speed: r.range(20, 45) };
      if (sea != null) ocean = { color: [0.14, 0.22, 0.02], deep: [0.04, 0.08, 0.01], clarity: +r.range(0.2, 0.5).toFixed(3), foam: +r.range(0.5, 0.8).toFixed(3) };
      palette = [[0.55, 0.55, 0.14], [0.35, 0.40, 0.10], [0.60, 0.35, 0.10], [0.70, 0.70, 0.35]];
      break;
    }
    default: { // barren
      R = moon ? r.range(8e5, 2.2e6) : r.range(8e5, 2.8e6); amp = r.range(3e3, 1.2e4); rough = r.range(0.4, 0.9); cont = 0.5;
      climate = { temp: clamp(warm, 0, 1), humidity: 0, ice: clamp(0.4 - warm, 0, 0.5) * r.range(0, 0.5), volcanism: r.range(0, 0.2), life: 0 };
      if (!moon && r.chance(0.12)) { const sh = r.range(5000, 9000); atmo = { height: sh * 6, pressure: r.range(0.02, 0.15), rayleigh: [2e-6, 3e-6, 4e-6], mie: 1e-6, mieG: 0.7, scaleH: { r: sh, m: 1500 }, tint: [1, 1, 1] }; }
      palette = jit0(r, BARRENS[r.int(0, BARRENS.length - 1)]);
    }
  }
  if (ctx.maxRadius) R = Math.min(R, ctx.maxRadius);
  R = clamp(R, 8e5, 4e6);
  const terrain = { amplitude: +amp.toFixed(0), seaLevel: sea == null ? null : +sea.toFixed(0), roughness: +rough.toFixed(3), continents: +cont.toFixed(3) };
  const rnd = (o) => (o ? Object.fromEntries(Object.entries(o).map(([k, v]) => [k, typeof v === 'number' ? +v.toPrecision(5) : v])) : o);
  return { radius: Math.round(R), terrain, climate: rnd(climate), atmosphere: atmo, clouds, ocean: sea == null ? null : ocean, palette: palette.map(r3) };
}
function jit0(r, pal) { return pal.map((c) => jit(r, c, 0.07)); }

function buildGas(r, ctx) {
  const tau = ctx.tau;
  let sub = tau > 0.7 ? 'hot' : tau > -2.4 ? 'jovian' : tau > -4.0 ? 'cold' : 'ice';
  if (r.chance(0.1)) sub = 'exotic';
  if (ctx.sub) sub = ctx.sub;
  const R = Math.round(sub === 'cold' || sub === 'ice' ? r.range(2e7, 4.2e7) : sub === 'hot' ? r.range(4e7, 6.5e7) : r.range(3.8e7, 7e7));
  const pal = sub === 'exotic' ? GAS_PAL.exotic[r.int(0, GAS_PAL.exotic.length - 1)] : GAS_PAL[sub];
  const palette = pal.map((c) => r3(jit(r, c, 0.08)));
  const avg = [0, 0, 0]; for (const c of palette) for (let i = 0; i < 3; i++) avg[i] += c[i] / palette.length;
  const ringChance = { hot: 0.02, jovian: 0.38, cold: 0.3, ice: 0.25, exotic: 0.4 }[sub];
  let rings = null, tilt = Math.abs(r.gauss()) * 0.28;
  if (sub === 'ice' && r.chance(0.2)) tilt = r.range(1.2, 1.7); // sideways Uranus
  if (ctx.forceRings || r.chance(ringChance)) {
    const strong = ctx.forceRings || r.chance(0.35), inner = R * r.range(1.25, 1.65);
    const outer = inner + R * (strong ? r.range(0.7, 1.25) : r.range(0.25, 0.7));
    const rc = r.pick([[0.85, 0.80, 0.70], [0.80, 0.88, 0.95], [0.55, 0.45, 0.35], [0.9, 0.85, 0.8]]);
    rings = { inner: Math.round(inner), outer: Math.round(Math.min(outer, R * 2.9)), tilt: +tilt.toFixed(4), color: r3(jit(r, rc, 0.06)), opacity: +(strong ? r.range(0.65, 0.95) : r.range(0.35, 0.7)).toFixed(3), seed: r.int(1, 0x7fffffff) };
  }
  const warm = clamp(0.5 + 0.13 * tau, 0, 1);
  const sh = R * r.range(0.0011, 0.0018);
  const atmosphere = { height: R * 0.05, pressure: 2, rayleigh: [avg[0] * 3e-5 + 2e-6, avg[1] * 3e-5 + 2e-6, avg[2] * 3.4e-5 + 3e-6], mie: 1e-5, mieG: 0.7, scaleH: { r: sh, m: sh * 0.4 }, tint: r3(mul(avg, 1 / Math.max(avg[0], avg[1], avg[2], 0.01))) };
  return {
    radius: R, sub, palette: [r3(avg), ...palette], rings, axialTilt: tilt,
    terrain: { amplitude: 0, seaLevel: null, roughness: 0, continents: 0 },
    climate: { temp: +warm.toFixed(3), humidity: 0, ice: sub === 'cold' || sub === 'ice' ? 0.5 : 0, volcanism: 0, life: 0 },
    atmosphere, clouds: null, ocean: null,
  };
}

// ------------------------------------------------------------------------------------------------------------------------------------
function rockyWeights(tau) {
  if (tau > 3.0) return { lava: 34, barren: 42, toxic: 8, desert: 8, crystal: 8 };
  if (tau > 1.8) return { toxic: 30, lava: 18, desert: 22, barren: 22, crystal: 4, jungle: 4 };
  if (tau > 0.9) return { desert: 36, toxic: 12, barren: 14, jungle: 14, terran: 10, ocean: 8, lava: 3, crystal: 3 };
  if (tau > -0.9) return { terran: 32, ocean: 20, jungle: 14, desert: 12, barren: 6, toxic: 6, crystal: 6, ice: 4 };
  if (tau > -1.9) return { terran: 20, ice: 26, ocean: 10, desert: 14, barren: 16, crystal: 8, toxic: 6 };
  if (tau > -3.2) return { ice: 50, barren: 26, crystal: 12, desert: 6, toxic: 6 };
  return { ice: 48, barren: 34, crystal: 12, toxic: 6 };
}

function moonWeights(tau, hostGas, R, a, hostR) {
  const hab = hostGas && tau > -1.3 && tau < 1.0 && R > 1.8e6;
  const w = { barren: 46, ice: tau < 0.6 ? 26 : 4, desert: 8, crystal: 4, toxic: 3 };
  if (hostGas && a < 6 * hostR) w.lava = 12;
  if (hab) { w.terran = 34; w.ocean = 20; w.jungle = 10; w.ice = 6; w.barren = 20; }
  if (!hostGas) { w.desert = 4; w.toxic = 1; }
  return w;
}

function archetype(r, rec) {
  if (rec.home) return 'home';
  return wpick(r, { balanced: 52, compact: 11, giants: 10, barren: 9, garden: 8, sparse: 10 });
}

function planOrbits(r, star, arch) {
  const refDist = star.refDist, aMin = 4e9, aMax = Math.max(8e10, Math.min(2.2e11, 2.6 * refDist));
  let nT;
  switch (arch) {
    case 'compact': nT = r.int(5, 8); break;
    case 'giants': nT = r.int(3, 6); break;
    case 'barren': nT = r.int(2, 5); break;
    case 'garden': nT = r.int(4, 7); break;
    case 'sparse': nT = r.int(1, 3); break;
    default: nT = Math.round(clamp(r.gauss() * 1.5 + 4.6, 2, 9));
  }
  let a = clamp(refDist * r.range(0.16, 0.30) * (arch === 'compact' ? 0.85 : 1), aMin, 2.4e10);
  const lo = arch === 'compact' ? 1.22 : arch === 'sparse' ? 1.9 : 1.38, hi = arch === 'compact' ? 1.42 : arch === 'sparse' ? 2.8 : 1.85;
  const out = [];
  while (out.length < nT && a <= aMax) { out.push(a); a *= r.range(lo, hi) + (r.chance(0.12) ? r.range(0.25, 0.7) : 0); }
  if (arch === 'garden' && !out.some((x) => x > 0.72 * refDist && x < 1.35 * refDist)) { // make sure a habitable-zone orbit exists
    let bi = 0; for (let i = 1; i < out.length; i++) if (Math.abs(out[i] - refDist) < Math.abs(out[bi] - refDist)) bi = i;
    out[bi] = refDist * r.range(0.9, 1.12);
    out.sort((x, y) => x - y);
  }
  return out;
}

function classify(r, a, star, arch, nGas) {
  const frost = 1.9 * star.refDist;
  let pGas;
  if (a < 0.45 * frost) pGas = arch === 'giants' ? 0.28 : 0.03;
  else if (a < frost) pGas = arch === 'giants' ? 0.5 : 0.12;
  else pGas = arch === 'barren' ? 0.15 : 0.62;
  if (arch === 'compact') pGas *= 0.4;
  if (nGas >= 4) pGas = 0;
  return r.chance(pGas) ? 'gas' : 'rocky';
}

// ------------------------------------------------------------------------------------------------------------------------------------
export function generateSystem(rec) {
  const r = new Rng(hash32(rec.seed, 'system'));
  const star = makeStar(rec, r);
  const arch = archetype(r, rec);
  const refDist = star.refDist;
  const taken = new Set();
  const planets = [];
  const beltsRaw = [];

  // ---- plan: list of {a, cls, type?, forced?}
  let plan;
  if (arch === 'home') {
    const k = (x) => x * refDist;
    plan = [
      { a: k(0.34), cls: 'rocky', type: 'barren', name: null },
      { a: k(0.62), cls: 'rocky', type: 'toxic', name: null },
      { a: k(1.0), cls: 'rocky', type: 'terran', garden: true, name: 'Elysia', moons: 1 },
      { a: k(1.55), cls: 'rocky', type: 'desert', name: null, moons: 2 },
      { a: k(2.55), cls: 'gas', forceRings: true, name: null, moons: 3, sub: 'jovian' },
      { a: k(3.2), cls: 'gas', name: null, moons: 2, sub: 'ice' },
    ];
  } else {
    const orbits = planOrbits(r, star, arch);
    let nGas = 0;
    plan = orbits.map((a) => { const c = classify(r, a, star, arch, nGas); if (c === 'gas') nGas++; return { a, cls: c }; });
    if (plan.length && !plan.some((p) => p.cls === 'rocky')) plan[0].cls = 'rocky';
  }

  // ---- build planets
  const hostList = [];
  plan.forEach((p, pi) => {
    const pr = new Rng(hash32(rec.seed, 'planet', pi));
    const irr = (refDist / p.a) ** 2, tau = Math.log2(irr);
    let part, type;
    if (p.cls === 'gas') { part = buildGas(pr, { tau, forceRings: p.forceRings, sub: p.sub }); type = 'gas'; }
    else {
      const w = rockyWeights(tau);
      if (arch === 'garden' && tau > -0.9 && tau < 0.9) { w.terran = (w.terran || 0) * 3; w.ocean = (w.ocean || 0) * 2.5; w.jungle = (w.jungle || 0) * 2; }
      if (arch === 'barren') w.barren = (w.barren || 0) * 3;
      type = p.type || wpick(pr, w);
      part = buildRocky(pr, type, { tau, garden: p.garden });
    }
    const R = part.radius;
    const gravity = p.garden ? 9.8 : type === 'gas' ? clamp(12 + 18 * (R - 2e7) / 5e7, 10, 32) * pr.range(0.9, 1.1) : 9.81 * (R / 3.4e6) * pr.range(0.8, 1.2);
    const mu = gravity * R * R;
    const period = orbitalPeriod(p.a, star.mu);
    const tidal = type !== 'gas' && (p.a < 0.28 * refDist || (rec.cls === 6 && p.a < 0.8 * refDist));
    const ringed = type === 'gas' && part.rings;
    const tilt = type === 'gas' ? part.axialTilt : Math.min(0.9, Math.abs(pr.gauss()) * 0.35);
    const name = p.name || planetName(pr, rec.name, pi, taken);
    taken.add(name);
    const desc = {
      id: '', name, seed: hash32(rec.seed, 'pseed', pi), kind: 'planet', type, radius: R, gravity: +gravity.toFixed(3),
      rotationPeriod: tidal ? Math.round(period) : Math.round(type === 'gas' ? pr.range(25000, 45000) : pr.range(21600, 130000)),
      axialTilt: +tilt.toFixed(4),
      orbit: { parent: null, a: Math.round(p.a), e: +clamp(Math.abs(pr.gauss()) * 0.05, 0, 0.22).toFixed(4), inc: +(pr.gauss() * 0.035).toFixed(4), node: +pr.range(0, 6.2832).toFixed(4), peri: +pr.range(0, 6.2832).toFixed(4), M0: +pr.range(0, 6.2832).toFixed(4), period: Math.round(period) },
      terrain: part.terrain, climate: part.climate, atmosphere: part.atmosphere, clouds: part.clouds, ocean: part.ocean, rings: part.rings || null, palette: part.palette,
      spin0: +pr.range(0, 6.2832).toFixed(4), tiltAzimuth: ringed || p.garden ? 0 : +pr.range(0, 6.2832).toFixed(4), mu, tidallyLocked: !!tidal,
    };
    if (type === 'gas') desc.subtype = part.sub;
    if (p.garden) { desc.garden = true; desc.colony = true; if (desc.atmosphere) desc.atmosphere.aurora = 0.55; } // WP-C3: night-side settlements + polar aurora, deliberately ON for the home world (additive fields)
    hostList.push({ desc, tau, plan: p, pi });
  });

  // ---- moons
  const flat = [];
  for (const h of hostList) {
    const d = h.desc;
    flat.push(d);
    const mr = new Rng(hash32(rec.seed, 'moons', h.pi));
    const gas = d.type === 'gas', R = d.radius;
    const hill = hillRadius(d.orbit.a, d.mu, star.mu);
    const aMin = gas ? (d.rings ? d.rings.outer * 1.3 : R * 2.4) : Math.max(5e6, R * 2.8);
    const aMax = Math.min(gas ? R * 14 : 4e7, hill * 0.4);
    if (aMax <= aMin * 1.05) continue;
    if (!gas && R < 1.5e6) continue; // too small to hold a moon of >= 8e5 m radius that is also < 0.6 x host
    let n;
    if (h.plan.moons != null) n = h.plan.moons;
    else if (gas) n = R > 4.5e7 ? mr.int(1, 7) : mr.int(0, 4);
    else { const hab = h.tau > -1.3 && h.tau < 1.0; n = mr.chance(0.1 + (R > 2.5e6 ? 0.2 : 0) + (hab ? 0.15 : 0)) ? (mr.chance(0.25) ? 2 : 1) : 0; }
    let a = aMin * (h.plan.garden ? mr.range(1.9, 2.5) : mr.range(1.0, 1.7));
    for (let mi = 0; mi < n && a < aMax; mi++) {
      const mrr = new Rng(hash32(rec.seed, 'moon', h.pi, mi));
      const big = h.plan.garden && mi === 0;
      let type;
      let maxR = gas ? 2.6e6 : Math.min(2.2e6, 0.55 * R);
      const w = moonWeights(h.tau, gas, maxR, a, R);
      if (gas && R > 4e7 && !h.plan.forceRings && hash32(rec.seed, 'habmoon', h.pi, mi) % 100 < 7) { w.terran = 34; w.ocean = 22; w.jungle = 10; w.ice = 6; w.barren = 14; } // a few warm "ocean moons" of big giants (hash, not rng: keeps every other stream untouched)
      type = big ? 'barren' : wpick(mrr, w);
      if (h.plan.sub === 'jovian' && mi === 0 && h.plan.forceRings) type = 'toxic'; // the hazy orange "Titan"
      const sz = big ? mrr.range(1.5e6, 2.0e6) : maxR * Math.pow(mrr.next(), 1.6);
      const part = buildRocky(mrr, type, { tau: h.tau, isMoon: true, maxRadius: Math.max(8e5, gas && (type === 'terran' || type === 'ocean' || type === 'jungle') ? 3.4e6 : Math.max(sz, 8e5)) });
      let Rm = part.radius;
      if (type !== 'terran' && type !== 'ocean' && type !== 'jungle') Rm = clamp(Math.round(Math.max(8e5, Math.min(maxR, sz))), 8e5, 4e6);
      if (Rm > R * 0.6) Rm = Math.max(8e5, Math.round(R * 0.6));
      const gravity = 9.81 * (Rm / 3.4e6) * mrr.range(0.8, 1.2), muM = gravity * Rm * Rm;
      const periodM = orbitalPeriod(a, d.mu);
      const nm = moonName(mrr, d.name, mi, taken);
      const md = {
        id: '', name: nm, seed: hash32(rec.seed, 'mseed', h.pi, mi), kind: 'moon', type, radius: Rm, gravity: +gravity.toFixed(3),
        rotationPeriod: Math.round(periodM), axialTilt: +(mrr.range(0, 0.04)).toFixed(4),
        orbit: { parent: d.id || `${rec.id}.#${h.pi}`, a: Math.round(a), e: +mrr.range(0, 0.05).toFixed(4), inc: +(mrr.gauss() * 0.04).toFixed(4), node: +mrr.range(0, 6.2832).toFixed(4), peri: +mrr.range(0, 6.2832).toFixed(4), M0: +mrr.range(0, 6.2832).toFixed(4), period: Math.round(periodM) },
        terrain: part.terrain, climate: part.climate, atmosphere: Rm < 1.5e6 && type !== 'toxic' ? null : part.atmosphere, clouds: Rm < 1.5e6 ? null : part.clouds,
        ocean: part.ocean, rings: null, palette: part.palette, spin0: +mrr.range(0, 6.2832).toFixed(4), tiltAzimuth: 0, mu: muM, tidallyLocked: true,
      };
      if (!md.atmosphere) { md.clouds = null; }
      else if (gas && (type === 'terran' || type === 'ocean' || type === 'jungle')) md.atmosphere = { ...md.atmosphere, aurora: 0.6 }; // habitable moon inside a giant's magnetosphere: auroras (WP-C3)
      if (md.terrain.seaLevel != null && !md.atmosphere) { md.terrain = { ...md.terrain, seaLevel: null }; md.ocean = null; }
      if (type === 'lava') md.climate = { ...md.climate, volcanism: 1 };
      flat.push(md);
      a *= mr.range(1.5, 2.2);
    }
  }
  // assign ids, then fix moon parent references
  flat.forEach((d, i) => { d.id = `${rec.id}.${i}`; });
  let host = null;
  for (const d of flat) { if (d.kind === 'planet') host = d; else d.orbit.parent = host.id; }

  // ---- belts (in orbital gaps / beyond the last planet)
  const rocky = flat.filter((d) => d.kind === 'planet').map((d) => d.orbit.a);
  const belts = [];
  const br = new Rng(hash32(rec.seed, 'belts'));
  const wantBelts = arch === 'barren' ? br.int(1, 2) : br.chance(0.55) ? (br.chance(0.25) ? 2 : 1) : 0;
  const gaps = [];
  for (let i = 0; i + 1 < rocky.length; i++) if (rocky[i + 1] / rocky[i] > 1.55) gaps.push(Math.sqrt(rocky[i] * rocky[i + 1]));
  if (arch === 'home') gaps.length = 0, gaps.push(refDist * 2.05);
  if (rocky.length) gaps.push(rocky[rocky.length - 1] * br.range(1.4, 1.9));
  for (let i = 0; i < wantBelts && gaps.length; i++) {
    const ab = gaps.splice(br.int(0, gaps.length - 1), 1)[0], w = br.range(0.05, 0.1);
    if (rocky.some((x) => Math.abs(x - ab) < 0.16 * ab) && arch !== 'home') continue;
    belts.push({ inner: Math.round(ab * (1 - w)), outer: Math.round(ab * (1 + w)), count: br.int(1800, 6500), seed: br.int(1, 0x7fffffff) });
  }
  if (arch === 'home' && !belts.length) belts.push({ inner: Math.round(refDist * 1.93), outer: Math.round(refDist * 2.2), count: 5200, seed: 424242 });

  // ---- orbital stations (WP-D1b): ~40% of systems have one around a planet; the home system always has a ring station at Elysia
  const stations = [];
  {
    const sr = new Rng(hash32(rec.seed, 'station'));
    const hosts = flat.map((d, i) => ({ d, i })).filter((x) => x.d.kind === 'planet');
    if ((arch === 'home' || sr.chance(0.4)) && hosts.length) {
      let host = null;
      if (arch === 'home') host = hosts.find((x) => x.d.garden);
      else {
        const wts = hosts.map((x) => 1 + (x.d.atmosphere ? 1.5 : 0) + x.d.climate.life * 2 + (x.d.type === 'gas' ? 0.5 : 0) - (x.d.type === 'lava' ? 0.6 : 0));
        let t = sr.next() * wts.reduce((s, v) => s + v, 0);
        for (let k = 0; k < hosts.length; k++) { t -= wts[k]; if (t <= 0) { host = hosts[k]; break; } }
      }
      host = host || hosts[0];
      const d = host.d, R = d.radius, gas = d.type === 'gas';
      const kind = arch === 'home' ? 'ring' : wpick(sr, { ring: 50, spire: 30, derelict: 20 + Math.round(rec.danger * 40) });
      let a;
      if (gas) { const lo = d.rings ? d.rings.outer * 1.05 : R * 1.2, hi = d.rings ? d.rings.outer * 1.22 : R * 1.9; a = sr.range(lo, hi); }
      else { a = R + Math.max((d.atmosphere ? d.atmosphere.height : 0) * 1.5 + 3e4, R * 0.08) + R * sr.range(0.04, 0.22); if (arch === 'home') a = R * 1.19; }
      const radius = kind === 'ring' ? sr.range(300, 700) : kind === 'spire' ? sr.range(150, 350) : sr.range(120, 420);
      const SUF = { ring: ['Ring', 'Halo', 'Gate', 'Anchorage', 'Station'], spire: ['Spire', 'Needle', 'Beacon', 'Pillar'], derelict: ['Wreck', 'Hulk', 'Relic', 'Ruin'] };
      const name = arch === 'home' ? `${d.name} Gate` : `${d.name} ${sr.pick(SUF[kind])}`;
      stations.push({
        id: `${rec.id}.s0`, name, kind, seed: hash32(rec.seed, 'stseed'), radius: Math.round(radius), host: host.i,
        orbit: { parent: d.id, a: Math.round(a), e: +sr.range(0, 0.012).toFixed(4), inc: +(arch === 'home' ? 0.35 : clamp(sr.gauss() * 0.25, -0.9, 0.9)).toFixed(4), node: +sr.range(0, 6.2832).toFixed(4), peri: +sr.range(0, 6.2832).toFixed(4), M0: +sr.range(0, 6.2832).toFixed(4), period: Math.round(orbitalPeriod(a, d.mu)) },
        spin0: +sr.range(0, 6.2832).toFixed(4),
      });
    }
  }

  // ---- tags
  const tags = [];
  tags.push(`${star.cls}-class ${star.giant ? 'giant' : star.cls === 'M' ? 'dwarf' : 'star'}`);
  const types = new Set(flat.map((d) => d.type));
  if (flat.some((d) => d.climate.life > 0.5 && d.atmosphere && d.kind === 'planet')) tags.push('habitable');
  if (flat.some((d) => d.rings)) tags.push('ringed giant');
  if (belts.length) tags.push('asteroid belt');
  if (types.has('lava')) tags.push('volcanic');
  if (types.has('crystal')) tags.push('crystalline');
  if (types.has('ocean')) tags.push('ocean world');
  if (flat.filter((d) => d.kind === 'moon').length >= 5) tags.push('moon-rich');
  if (rec.danger > 0.66) tags.push('hostile space');
  if (stations.length) tags.push(stations[0].kind === 'derelict' ? 'derelict station' : 'orbital station');

  return {
    id: rec.id, seed: rec.seed, name: rec.name, posLy: rec.posLy.map((v) => +v.toFixed(3)), danger: +rec.danger.toFixed(3),
    star, planets: flat, belts, stations, skySeed: hash32(rec.seed, 'sky'), arch, tags,
    sky: { hue: +new Rng(hash32(rec.seed, 'nebhue')).next().toFixed(3), density: +clamp(1 - Math.hypot(...rec.posLy) / 600, 0.1, 1).toFixed(3), galacticNormal: [0, 1, 0], galacticCenterDir: normalize3([-rec.posLy[0], -rec.posLy[1], -rec.posLy[2]]) },
    homePlanet: arch === 'home' ? flat.findIndex((d) => d.garden) : -1,
  };
}
function normalize3(v) { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [+(v[0] / l).toFixed(4), +(v[1] / l).toFixed(4), +(v[2] / l).toFixed(4)]; }
export { romanize };
