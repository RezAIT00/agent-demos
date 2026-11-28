// B2 surface life - tile generator. PURE JS (no three import): runs in a Web Worker (surface.worker.js) or on the main thread as fallback.
// For one cube-sphere tile of one ring it samples WP-B's terrain-fn on the hashed cell grid and emits instance records (12 floats each):
//   [x y z scale | qx qy qz qw | seed hue gust tone]   positions relative to the tile origin (small floats), species chosen by the kit rules.
import { getKit, RING_CFG } from './kits.js';
import { TAU, QPI, clamp, sstep, ihash, xs32, faceDir, alignQuat, vnoise3 } from './util.js';

// vegetation suitability of each WP-B biome id (ids are stable): 0 deep_ocean 1 shallows 2 beach 3 grassland 4 forest 5 taiga 6 jungle 7 savanna 8 desert 9 rock
// 10 tundra 11 snow 12 ice 13 volcanic 14 lava 15 crystal 16 toxic 17 fungal 18 regolith 19 mesa 20 salt_flat 21 swamp
export const VEG = [0, 0, 0.12, 1, 1, 0.85, 1, 0.55, 0.12, 0.04, 0.45, 0.0, 0.0, 0.1, 0, 0.6, 0.9, 0.9, 0.05, 0.05, 0.02, 0.8];

/** deterministic per-planet wind: zonal circulation axis + gust travel direction (planet-local unit vectors) */
export function windFor(seed) {
  const a = (ihash(seed, 5, 6, 7) / 4294967296) * TAU, b = (ihash(seed, 8, 9, 10) / 4294967296) * 2 - 1, sb = Math.sqrt(1 - b * b);
  const fa = (ihash(seed, 11, 12, 13) / 4294967296) * TAU;
  const fx = Math.cos(fa), fy = 0.3, fz = Math.sin(fa), fl = Math.sqrt(fx * fx + fy * fy + fz * fz);
  return { axis: [Math.cos(a) * sb, b, Math.sin(a) * sb], flow: { x: fx / fl, y: fy / fl, z: fz / fl } };
}

const _d = { x: 0, y: 0, z: 0 }, _dA = { x: 0, y: 0, z: 0 }, _dB = { x: 0, y: 0, z: 0 };

export class TileGen {
  constructor(terrain, desc, R, density = 1) {
    this.tr = terrain; this.R = R; this.q = density;
    this.seed = (desc.seed >>> 0) || 1;
    const td = desc.terrain || {};
    this.sea = td.seaLevel == null ? -1e9 : td.seaLevel + 0.8; this.alt0 = td.seaLevel == null ? 0 : td.seaLevel;
    this.flow = windFor(this.seed).flow;
    this.env = { id: 0, alt: 0, T: 0.5, H: 0.5, S: 0, aux: 0, fert: 0, warm: 0, cold: 0, flat: 1, tl: 1, cl1: 0.5, cl2: 0.5 };
    const kit = getKit(desc.type || 'terran');
    this.rings = kit.rings.map((kr, i) => {
      const cfg = RING_CFG[i], tc = cfg.tile;
      const NT = Math.max(2, Math.round((Math.PI / 2) * R / cfg.cell / tc));
      const ca = (Math.PI / 2) / (NT * tc);
      const entryBase = []; let nslots = 0;
      for (const en of kr.species) { entryBase.push(nslots); nslots += en.n; }
      let maxSum = 0; for (const r of kr.rules) maxSum += r.max;
      return { idx: i, tc, ca, rules: kr.rules, maxSum, entryBase, species: kr.species, nslots, scratch: Array.from({ length: nslots }, () => new Float32Array(tc * tc * 12)), counts: new Int32Array(nslots) };
    });
  }

  /** @returns {{sp:Array<{arr:Float32Array,n:number}|null>, units:number}} */
  gen(ringIdx, f, ti, tj, ox, oy, oz) {
    const ring = this.rings[ringIdx], tr = this.tr, R = this.R, tc = ring.tc, ca = ring.ca, rules = ring.rules, nr = rules.length, q = this.q;
    const cnt = ring.counts; cnt.fill(0);
    const e = this.env, sea = this.sea, alt0 = this.alt0, flow = this.flow;
    const gate = ring.maxSum * q, baseSeed = (this.seed + ringIdx * 7919) | 0;
    let units = 1;
    for (let cj = 0; cj < tc; cj++) {
      const j = tj * tc + cj;
      for (let ci = 0; ci < tc; ci++) {
        const i = ti * tc + ci;
        let s = ihash(baseSeed, f, i, j) || 1;
        s = xs32(s); const usel = s / 4294967296;
        if (usel >= gate) continue;
        s = xs32(s); const jx = s / 4294967296; s = xs32(s); const jy = s / 4294967296;
        const al = -QPI + (i + 0.06 + 0.88 * jx) * ca, be = -QPI + (j + 0.06 + 0.88 * jy) * ca;
        faceDir(f, al, be, _d);
        const h = tr.height(_d.x, _d.y, _d.z); units += 1.6;
        if (h < sea) continue;
        const bi = tr.biome(_d.x, _d.y, _d.z, h); units += 2.5;
        const id = bi.id | 0;
        if (id <= 1 || id === 14) continue;               // water / lava surface: nothing grows here
        const T = bi.temp, H = bi.hum, bs = bi.slope || 0;
        const S = Math.sqrt(Math.max(0, 1 - (1 - bs) * (1 - bs)));   // sin(angle) from B's slope measure
        const px = _d.x * R, py = _d.y * R, pz = _d.z * R;
        e.id = id; e.alt = h - alt0; e.T = T; e.H = H; e.S = S; e.aux = bi.aux || 0;
        e.fert = clamp(H * (1.15 - 1.4 * Math.abs(T - 0.55)), 0, 1) * VEG[id];
        e.warm = sstep(0.35, 0.6, T); e.cold = 1 - sstep(0.3, 0.55, T);
        e.flat = 1 - sstep(0.3, 0.7, S); e.tl = 1 - sstep(2400, 4200, e.alt);
        e.cl1 = vnoise3(px / 22, py / 22, pz / 22, 0x1234); e.cl2 = vnoise3(px / 170, py / 170, pz / 170, 0x4321);
        let cum = 0, pick = -1;
        for (let k = 0; k < nr; k++) { cum += rules[k].w(e) * q; if (usel < cum) { pick = k; break; } }
        if (pick < 0) continue;
        const rule = rules[pick], en = ring.species[rule.sp];
        s = xs32(s); const us = s / 4294967296; s = xs32(s); const uyaw = s / 4294967296; s = xs32(s); const uh = s / 4294967296; s = xs32(s); const uv = s / 4294967296; s = xs32(s); const ut = s / 4294967296;
        const sc = rule.s0 + (rule.s1 - rule.s0) * us;
        const slot = ring.entryBase[rule.sp] + Math.min(en.n - 1, Math.floor(uv * en.n));
        const arr = ring.scratch[slot], o = cnt[slot]++ * 12;
        const rr = R + h - rule.sink * sc;
        let ux = _d.x, uy = _d.y, uz = _d.z;
        if (rule.tilt > 0) {   // align to the true surface normal (rocks, crystals): two extra height samples, only for those picks
          const dd = ca * 0.4;
          faceDir(f, al + dd, be, _dA); faceDir(f, al, be + dd, _dB);
          const hA = tr.height(_dA.x, _dA.y, _dA.z), hB = tr.height(_dB.x, _dB.y, _dB.z); units += 2;
          const r0 = R + h, rA = R + hA, rB = R + hB;
          const ax = _dA.x * rA - _d.x * r0, ay = _dA.y * rA - _d.y * r0, az = _dA.z * rA - _d.z * r0;
          const bx = _dB.x * rB - _d.x * r0, by = _dB.y * rB - _d.y * r0, bz = _dB.z * rB - _d.z * r0;
          let nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx;
          const nl = 1 / Math.sqrt(nx * nx + ny * ny + nz * nz); nx *= nl; ny *= nl; nz *= nl;
          ux += (nx - ux) * rule.tilt; uy += (ny - uy) * rule.tilt; uz += (nz - uz) * rule.tilt;
          const ul = 1 / Math.sqrt(ux * ux + uy * uy + uz * uz); ux *= ul; uy *= ul; uz *= ul;
        }
        const wx = _d.x * rr, wy = _d.y * rr, wz = _d.z * rr;
        arr[o] = wx - ox; arr[o + 1] = wy - oy; arr[o + 2] = wz - oz; arr[o + 3] = sc;
        alignQuat(ux, uy, uz, uyaw * TAU, arr, o + 4);
        arr[o + 8] = ut; arr[o + 9] = uh;
        arr[o + 10] = ((wx * flow.x + wy * flow.y + wz * flow.z) * 0.07) % TAU;
        arr[o + 11] = rule.tone ? rule.tone(e, uh) : uh;
      }
    }
    const sp = new Array(ring.nslots);
    for (let sI = 0; sI < ring.nslots; sI++) sp[sI] = cnt[sI] ? { arr: ring.scratch[sI].slice(0, cnt[sI] * 12), n: cnt[sI] } : null;
    return { sp, units };
  }
}
