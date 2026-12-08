// Turns the simulated strike into what each film instant needs: which pieces of
// channel glow and how brightly, the light they throw, and the eye's exposure.
// Everything is a pure function of film time.
import { returnLight } from '../strike/lightning.js';
import { T_ATTACH } from '../strike/timemap.js';
import { Rand, smoothstep, clamp, v3 } from './util.js';
import { TOWER, TURRET, ANTENNA, CHIMNEY, OAK } from '../strike/site.js';

export const COL = {
  leader: [0.44, 0.3, 1.0],
  streamer: [0.28, 0.46, 1.0],
  hot: [0.72, 0.76, 1.0],
  pink: [1.0, 0.55, 0.95],
  after: [1.0, 0.4, 0.1],
  corona: [0.34, 0.4, 1.0],
};

// light given off per metre of channel at full return-stroke brightness
const LAMBDA = 300;

export function coronaSites(twigs) {
  const R = new Rand(404);
  const sites = [];
  const add = (p, n, len, spread, kind) => sites.push({ p, n, len, spread, kind });
  add([TOWER.x, TOWER.rodTop, TOWER.z], 70, 0.3, 0.9, 'rod');
  // the rooster: comb, beak, tail feathers and the arrow
  const c = Math.cos(TURRET.vaneYaw), s = Math.sin(TURRET.vaneYaw);
  const cock = (x, y) => [TURRET.x + x * c, TURRET.vaneTop - 0.46 + y, TURRET.z - x * s];
  // (same yaw as the vane itself)
  for (const [x, y, nn, l] of [[0.15, 0.4, 22, 0.1], [0.11, 0.395, 12, 0.08], [0.245, 0.27, 12, 0.08], [-0.3, 0.45, 18, 0.1], [-0.36, 0.4, 10, 0.07], [-0.37, 0.33, 8, 0.06], [-0.36, 0.24, 8, 0.06], [0.5, 0.0, 14, 0.09], [-0.36, 0.0, 7, 0.06]]) {
    add(cock(x, y), nn, l, 0.8, 'vane');
  }
  for (let i = 0; i < 7; i++) {
    const x = ANTENNA.x - 0.72 + i * 0.22, l = 0.5 - i * 0.04;
    add([x, ANTENNA.y - 0.38, ANTENNA.z - l], 6, 0.09, 0.9, 'antenna');
    add([x, ANTENNA.y - 0.38, ANTENNA.z + l], 6, 0.09, 0.9, 'antenna');
  }
  add([ANTENNA.x, ANTENNA.y, ANTENNA.z], 16, 0.16, 0.8, 'antenna');
  add([CHIMNEY.x, CHIMNEY.y, CHIMNEY.z], 20, 0.18, 0.9, 'chimney');
  add([OAK.x - 0.7, OAK.height, OAK.z + 0.3], 18, 0.17, 0.9, 'oak');
  add([OAK.x - 0.18, 17.3, OAK.z + 0.5], 10, 0.12, 0.9, 'oak');
  add([OAK.x - 1.25, 16.9, OAK.z - 0.2], 10, 0.12, 0.9, 'oak');
  for (const t of twigs.slice(0, 18)) add(t, 5, 0.07, 0.9, 'oak');
  // brush filaments for each site
  for (const site of sites) brush(site, R);
  return sites;
}

function brush(site, R) {
  site.fil = [];
  for (let i = 0; i < site.n; i++) {
    let dir = v3.norm([R.gauss() * site.spread, 0.55 + R.f() * 0.9, R.gauss() * site.spread]);
    const pts = [site.p];
    let p = site.p;
    const L = site.len * (0.35 + R.f() * R.f() * 1.4);
    for (let k = 0; k < 3; k++) {
      dir = v3.norm(v3.add(dir, [R.gauss() * 0.45, R.gauss() * 0.3 + 0.18, R.gauss() * 0.45]));
      p = v3.add(p, v3.mul(dir, L / 3));
      pts.push(p);
    }
    site.fil.push({ pts, ph: R.f() * 6.28, rate: 2 + R.f() * 5, w: 0.5 + R.f() });
  }
}

/** corona for a rod planted in the live page */
export function rodSite(p, i) {
  const site = { p, n: 40, len: 0.28, spread: 0.9, kind: 'rod' };
  brush(site, new Rand(500 + i));
  return site;
}

// layers of the channel that light the town, bottom to top (metres)
const BANDS = [55, 80, 115, 170, 250, 370, 540, 800, 1100, 1e9];

export class Director {
  constructor(sim, map, sites, { filmAttach = T_ATTACH } = {}) {
    this.sim = sim;
    this.map = map;
    this.sites = sites;
    this.filmAttach = filmAttach;
    const n = sim.segments.length;
    this.n = n;
    this.born = new Float64Array(n);
    this.stallFilm = new Float64Array(n);
    this.mid = new Float32Array(n * 3);
    this.len = new Float32Array(n);
    this.band = new Uint8Array(n);
    this.cloudBand = new Int8Array(n).fill(-1);
    sim.segments.forEach((s, i) => {
      this.born[i] = map.film(s.born);
      this.stallFilm[i] = s.stall === Infinity ? 1e9 : map.film(s.stall);
      for (let k = 0; k < 3; k++) this.mid[i * 3 + k] = (s.a[k] + s.b[k]) / 2;
      this.len[i] = v3.dist(s.a, s.b);
      const y = this.mid[i * 3 + 1];
      let b = 0;
      while (y > BANDS[b]) b++;
      this.band[i] = b;
      if (y > 620) this.cloudBand[i] = Math.min(7, Math.floor((y - 620) / 190));
    });
    // later strokes down the same channel, 40 to 80 ms apart in physical time
    this.later = [
      { us: sim.tAttach + 52000, amp: 0.2 },
      { us: sim.tAttach + 118000, amp: 0.14 },
      { us: sim.tAttach + 176000, amp: 0.09 },
    ].map((s) => ({ ...s, film: map.film(s.us) }));
    // buffers for the renderer
    this.inst = new Float32Array((n + 3000) * 12);
    this.count = 0;
    this.buildExposureTable();
  }

  // light of the later strokes at film time t: [white-hot, cooling orange]
  laterPulse(t) {
    let v = 0, o = 0;
    for (const s of this.later) {
      const x = t - s.film;
      if (x <= -0.16 || x > 5) continue;
      v += s.amp * smoothstep(-0.16, 0.05, x) * Math.exp(-Math.max(0, x - 0.05) / 0.16);
      o += s.amp * smoothstep(0.0, 0.35, x) * Math.exp(-Math.max(0, x - 0.35) / 0.55);
    }
    return [v, o];
  }

  // emission of segment i at film time t, written into out [r,g,b]
  emission(i, t, us, later, out) {
    const s = this.sim.segments[i];
    const tA = this.sim.tAttach;
    const y = this.mid[i * 3 + 1];
    const age = t - this.born[i];
    out[0] = out[1] = out[2] = 0;
    if (age <= -0.04) return false;
    const rise = smoothstep(-0.04, 0.12, age);
    const below = smoothstep(1640, 1430, y);
    const dtA = us - tA;
    if (s.kind === 3) {
      // the unconnected streamers collapse as the stroke drains the field
      const die = dtA > 0 ? Math.exp(-dtA / 7) : 1;
      if (die < 0.003) return false;
      const head = 1 + 2.2 * Math.exp(-Math.max(0, age) / 0.35);
      const fork = s.stall !== tA ? Math.exp(-Math.max(0, t - this.stallFilm[i]) / 0.7) : 1;
      const k = 1.1 * rise * head * die * fork;
      out[0] = COL.streamer[0] * k; out[1] = COL.streamer[1] * k; out[2] = COL.streamer[2] * k;
      return true;
    }
    const arrived = s.arrA >= 0 && dtA > Math.min(s.arrA, s.arrB);
    // the leader's own light
    let lead = 0;
    if (s.kind !== 2) {
      const pulse = Math.exp(-Math.max(0, age) / 0.42);
      const recent = Math.exp(-Math.max(0, age) / 3.2);
      lead = (s.kind === 0 ? 0.34 : 0.2) + recent * 0.42 + pulse * 1.15;
      if (s.kind === 1) {
        const dead = t - this.stallFilm[i];
        if (dead > 0) lead *= Math.exp(-dead / 3.4);
        lead *= 0.4 + 0.6 * Math.min(1, s.shA * 3 + 0.35);
      }
      // the whole channel brightens a little as the gap closes
      lead *= 1 + 1.4 * smoothstep(this.filmAttach - 7, this.filmAttach, t);
      lead *= rise * below;
      const col = COL.leader;
      out[0] = col[0] * lead; out[1] = col[1] * lead; out[2] = col[2] * lead;
    } else {
      const head = 1 + 2.0 * Math.exp(-Math.max(0, age) / 0.4);
      lead = 2.1 * head * rise;
      out[0] = COL.streamer[0] * lead; out[1] = COL.streamer[1] * lead; out[2] = COL.streamer[2] * lead;
    }
    if (arrived || (s.arrA >= 0 && dtA > 0 && Math.max(s.arrA, s.arrB) < dtA + 1)) {
      const arr = (s.arrA + s.arrB) / 2;
      const dt = dtA - arr;
      if (dt > -0.2) {
        const [hot, glow] = returnLight(Math.max(0, dt), y);
        const sh = (s.shA + s.shB) / 2;
        const branch = s.kind === 1 ? 0.55 * sh : sh;
        const atten = Math.exp(-Math.max(0, y) / 5200) * smoothstep(2600, 1500, y) ;
        const wave = smoothstep(-0.2, 0.9, dt);
        out[0] *= 1 - wave; out[1] *= 1 - wave; out[2] *= 1 - wave;
        const h = hot * LAMBDA * branch * atten;
        // the young core is blue-white, cooling through violet-pink to orange
        const pinkness = smoothstep(6, 90, dt);
        const g = glow * LAMBDA * 0.055 * branch * atten * (s.kind === 1 ? Math.exp(-dt / 12000) : 1);
        out[0] += h * (COL.hot[0] + (COL.pink[0] - COL.hot[0]) * pinkness) + g * COL.after[0];
        out[1] += h * (COL.hot[1] + (COL.pink[1] - COL.hot[1]) * pinkness) + g * COL.after[1];
        out[2] += h * (COL.hot[2] + (COL.pink[2] - COL.hot[2]) * pinkness) + g * COL.after[2];
      }
    }
    if (later[0] + later[1] > 0 && (s.kind === 0 || s.kind === 2)) {
      const fade = LAMBDA * smoothstep(2200, 1400, y);
      const h = later[0] * fade, o = later[1] * fade * 0.09;
      out[0] += h * COL.hot[0] + o * COL.after[0];
      out[1] += h * COL.hot[1] + o * COL.after[1];
      out[2] += h * COL.hot[2] + o * COL.after[2];
    }
    return out[0] + out[1] + out[2] > 0.004;
  }

  /**
   * Fill the instance buffer (segment ends, widths, colour) and gather the
   * lights for film time t. jitter in [-0.5, 0.5] spreads the point lights along
   * the channel between sub-frames so their shadows soften.
   */
  frame(t, jitter = 0, withInstances = true) {
    const us = this.map.tau(t);
    const later = this.laterPulse(t);
    const sim = this.sim;
    const bands = BANDS.map(() => ({ p: [0, 0, 0], p2: [0, 0, 0], I: [0, 0, 0], w: 0 }));
    const clouds = Array.from({ length: 8 }, () => ({ p: [0, 0, 0], I: [0, 0, 0], w: 0 }));
    const out = [0, 0, 0];
    const inst = this.inst;
    let c = 0;
    const gather = (g, x, y, z, I, w) => {
      g.p[0] += x * w; g.p[1] += y * w; g.p[2] += z * w;
      if (g.p2) { g.p2[0] += x * x * w; g.p2[1] += y * y * w; g.p2[2] += z * z * w; }
      g.I[0] += I[0]; g.I[1] += I[1]; g.I[2] += I[2];
      g.w += w;
    };
    const I = [0, 0, 0];
    for (let i = 0; i < this.n; i++) {
      if (!this.emission(i, t, us, later, out)) continue;
      const s = sim.segments[i];
      const x = this.mid[i * 3], y = this.mid[i * 3 + 1], z = this.mid[i * 3 + 2];
      const L = this.len[i];
      // upward leaders burn just above the roofs: let their light reach the slates
      const reach = s.kind === 3 || (s.kind === 2 && us < sim.tAttach) ? 7 : 1;
      I[0] = out[0] * L * reach; I[1] = out[1] * L * reach; I[2] = out[2] * L * reach;
      const w = I[0] + I[1] + I[2];
      gather(bands[this.band[i]], x, y, z, I, w);
      if (this.cloudBand[i] >= 0) gather(clouds[this.cloudBand[i]], x, y, z, I, w);
      if (withInstances) {
        const hot = clamp((Math.max(out[0], out[1], out[2]) - 6) / 90);
        // luminous radius in metres: faint leaders are threads, the return stroke thickens them
        const r = s.kind === 3 ? (s.twig ? 0.007 : 0.012) : s.kind === 2 ? 0.022 + hot * 0.11 : s.kind === 1 ? 0.045 + hot * 0.07 : 0.07 + hot * 0.12;
        const o = c * 12;
        inst[o] = s.a[0]; inst[o + 1] = s.a[1]; inst[o + 2] = s.a[2]; inst[o + 3] = r;
        inst[o + 4] = s.b[0]; inst[o + 5] = s.b[1]; inst[o + 6] = s.b[2]; inst[o + 7] = r;
        inst[o + 8] = out[0]; inst[o + 9] = out[1]; inst[o + 10] = out[2]; inst[o + 11] = s.kind;
        c++;
      }
    }

    // St Elmo's fire: grows with the field as the leader closes, gone at the stroke
    const field = smoothstep(11, 22, t) * (0.55 + 0.45 * smoothstep(24, this.filmAttach, t));
    const quench = us > sim.tAttach ? Math.exp(-(us - sim.tAttach) / 14) : 1;
    const coronaI = field * quench;
    const siteLights = [];
    if (coronaI > 0.004) {
      for (const site of this.sites) {
        let sum = 0;
        for (const f of site.fil) {
          const flick = 0.72 + 0.28 * Math.sin(f.ph + t * f.rate);
          const k = coronaI * flick * f.w;
          sum += k;
          if (!withInstances) continue;
          for (let j = 0; j < 3; j++) {
            const a = f.pts[j], b = f.pts[j + 1];
            const o = c * 12;
            const fade = (1 - j * 0.3) * k * 1.5;
            inst[o] = a[0]; inst[o + 1] = a[1]; inst[o + 2] = a[2]; inst[o + 3] = 0.0022 * (1 - j * 0.25);
            inst[o + 4] = b[0]; inst[o + 5] = b[1]; inst[o + 6] = b[2]; inst[o + 7] = 0.0022 * (1 - (j + 1) * 0.25);
            inst[o + 8] = COL.corona[0] * fade; inst[o + 9] = COL.corona[1] * fade; inst[o + 10] = COL.corona[2] * fade; inst[o + 11] = 4;
            c++;
          }
        }
        siteLights.push({ p: v3.add(site.p, [0, site.len * 0.8, 0]), k: sum * site.len, kind: site.kind });
      }
    }
    this.count = c;

    const lights = [];
    let total = [0, 0, 0];
    for (let b = 0; b < bands.length; b++) {
      const g = bands[b];
      if (g.w < 0.02) continue;
      const p = [g.p[0] / g.w, g.p[1] / g.w, g.p[2] / g.w];
      const sd = [0, 1, 2].map((k) => Math.sqrt(Math.max(0, g.p2[k] / g.w - p[k] * p[k])));
      const jp = [p[0] + jitter * sd[0] * 1.8, p[1] + jitter * sd[1] * 1.8, p[2] - jitter * sd[2] * 1.4];
      lights.push({ p: jp, I: g.I.slice(), soft: Math.max(2.5, (sd[0] + sd[1] + sd[2]) * 0.5) });
      total = v3.add(total, g.I);
    }
    const cloud = [];
    for (const g of clouds) {
      if (g.w < 0.02) { cloud.push(null); continue; }
      cloud.push({ p: [g.p[0] / g.w, g.p[1] / g.w, g.p[2] / g.w], I: g.I });
    }
    return { us, lights, siteLights, cloud, total, corona: coronaI, later };
  }

  // irradiance the town square receives from the channel, used by the eye
  squareLight(f) {
    let E = 0;
    for (const l of f.lights) {
      const dx = l.p[0] - 0, dy = l.p[1] - 8, dz = l.p[2] - 0;
      E += (l.I[0] * 0.3 + l.I[1] * 0.5 + l.I[2] * 0.2) / (dx * dx + dy * dy + dz * dz + l.soft * l.soft);
    }
    return E;
  }

  buildExposureTable() {
    const RATE = 20;
    const n = 61 * RATE + 1;
    const table = new Float64Array(n);
    for (let i = 0; i < n; i++) table[i] = this.squareLight(this.frame(i / RATE, 0, false));
    this.eTable = table;
    this.eRate = RATE;
  }

  rawLight(t) {
    const x = Math.max(0, Math.min(this.eTable.length - 1.001, t * this.eRate));
    const i = Math.floor(x);
    return this.eTable[i] + (this.eTable[i + 1] - this.eTable[i]) * (x - i);
  }

  // the eye: closes as the light rises, opening again afterwards, never faster than ~0.3 s
  adaptedLight(t) {
    let s = 0, w = 0;
    for (let k = -8; k <= 24; k++) {
      const dt = k / 20;
      const g = dt < 0 ? Math.exp(-0.5 * (dt / 0.22) ** 2) : Math.exp(-dt / 0.45);
      s += Math.log(this.rawLight(t - dt) + 0.12) * g;
      w += g;
    }
    return Math.exp(s / w) - 0.12;
  }
}
