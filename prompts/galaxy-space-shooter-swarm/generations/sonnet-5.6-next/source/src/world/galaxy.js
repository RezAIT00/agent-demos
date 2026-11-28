// WP-D1 galaxy.js - procedural spiral galaxy (CONTRACT 4.2 `world.galaxy`). PURE (no three): runs under plain Node.
//   createGalaxy(seed, count=6000) -> Galaxy { seed, count, radiusLy, homeId, stars:{pos,color,id,cls,temp,lum,danger,giant}, system(id), near(posLy,r), nameOf(id) }
// Units: light-years, Y up (galactic plane = XZ), centre at the origin. ~6000 stars in a 520 ly disc: 4 log-spiral arms, an elongated bulge/bar,
// ~22 young blue star-forming knots along the arms, 3 old globular clusters above/below the plane, a thin halo. Danger grows toward the core.
import { Rng, hash32 } from '../core/rng.js';
import { starName } from './names.js';
import { CLS, CLS_TAB, kelvinToRGB, generateSystem } from './system.js';

export const GALAXY_RADIUS_LY = 520;
const R = GALAXY_RADIUS_LY;
const PITCH_B = 0.28, R0 = 36, ARM_OFF = [0.1, 0.1 + Math.PI / 2, 0.1 + Math.PI, 0.1 + 1.5 * Math.PI];
const W_DISK = [0.6, 3, 6, 13, 21, 25, 31.4];     // O B A F G K M (percent)
const W_YOUNG = [4, 22, 24, 20, 14, 10, 6];
const W_OLD = [0, 0.5, 1.5, 6, 18, 36, 38];

function pickClass(r, w) {
  let s = 0; for (const x of w) s += x;
  let v = r.next() * s;
  for (let i = 0; i < w.length; i++) { v -= w[i]; if (v <= 0) return i; }
  return w.length - 1;
}
function diskRadius(r, rMin = 0.1 * R, L = 0.32 * R) {
  const e0 = Math.exp(-rMin / L), e1 = Math.exp(-R / L);
  return -L * Math.log(e0 - r.next() * (e0 - e1));
}
function armAngle(rad, arm) { return ARM_OFF[arm] + Math.log(rad / R0) / PITCH_B; }
function zScatter(r, rad) { return r.gauss() * (4 + 7 * Math.exp(-rad / (0.25 * R))); }

export class Galaxy {
  constructor(seed = 1337, count = 6000) {
    this.seed = seed >>> 0; this.count = count; this.radiusLy = R;
    const rng = new Rng(hash32(seed, 'galaxy'));
    const n = count;
    const pos = new Float32Array(3 * n), color = new Float32Array(3 * n), ids = new Uint32Array(n);
    const cls = new Uint8Array(n), temp = new Float32Array(n), lum = new Float32Array(n), danger = new Float32Array(n), giant = new Uint8Array(n);
    const region = new Uint8Array(n); // 0 bulge 1 arm 2 disk 3 young 4 globular 5 halo

    // young clusters + globulars
    const young = [];
    for (let i = 0; i < 22; i++) { const arm = rng.int(0, 3), rad = rng.range(0.25 * R, 0.9 * R), th = armAngle(rad, arm); young.push({ x: rad * Math.cos(th), z: rad * Math.sin(th), y: rng.gauss() * 3, s: rng.range(4, 9) }); }
    const glob = [];
    for (let i = 0; i < 3; i++) { const th = rng.range(0, 6.283), rad = rng.range(0.35 * R, 0.85 * R); glob.push({ x: rad * Math.cos(th), z: rad * Math.sin(th), y: (rng.chance(0.5) ? 1 : -1) * rng.range(60, 160), s: rng.range(8, 12) }); }

    const barA = 0.5, cb = Math.cos(barA), sb = Math.sin(barA);
    for (let i = 0; i < n; i++) {
      const rg = rng.next();
      let reg, x, y, z;
      if (rg < 0.12) { // bulge / bar
        reg = 0;
        const u = rng.gauss() * 0.11 * R, v = rng.gauss() * 0.045 * R;
        x = u * cb - v * sb; z = u * sb + v * cb; y = rng.gauss() * 0.055 * R;
        const d = Math.hypot(x, z); if (d > 0.3 * R) { x *= 0.3 * R / d; z *= 0.3 * R / d; }
      } else if (rg < 0.64) { // spiral arms
        reg = 1;
        const arm = rng.chance(0.55) ? (rng.chance(0.5) ? 0 : 2) : (rng.chance(0.5) ? 1 : 3);
        const rad = diskRadius(rng), sig = (0.035 * R + 0.02 * rad) / rad;
        const th = armAngle(rad, arm) + rng.gauss() * sig;
        x = rad * Math.cos(th); z = rad * Math.sin(th); y = zScatter(rng, rad);
      } else if (rg < 0.83) { // inter-arm disk
        reg = 2; const rad = diskRadius(rng), th = rng.range(0, 6.2832);
        x = rad * Math.cos(th); z = rad * Math.sin(th); y = zScatter(rng, rad);
      } else if (rg < 0.94) { // young cluster
        reg = 3; const c = young[rng.int(0, young.length - 1)];
        x = c.x + rng.gauss() * c.s; z = c.z + rng.gauss() * c.s; y = c.y + rng.gauss() * c.s * 0.5;
      } else if (rg < 0.97) { // globular
        reg = 4; const c = glob[rng.int(0, glob.length - 1)];
        x = c.x + rng.gauss() * c.s; z = c.z + rng.gauss() * c.s; y = c.y + rng.gauss() * c.s;
      } else { // halo
        reg = 5; const rad = rng.range(0.15 * R, 1.05 * R), u = rng.range(-1, 1), th = rng.range(0, 6.2832), s = Math.sqrt(1 - u * u);
        x = rad * s * Math.cos(th); z = rad * s * Math.sin(th); y = rad * u * 0.5;
      }
      pos[3 * i] = x; pos[3 * i + 1] = y; pos[3 * i + 2] = z; region[i] = reg; ids[i] = i;
    }

    // ---- home: one star exactly on an arm at ~0.6 R + a guaranteed local bubble of neighbours
    const hr = 0.6 * R, hth = armAngle(hr, 1);
    const hx = hr * Math.cos(hth), hz = hr * Math.sin(hth), hy = 1.5;
    let homeId = 0, bd = 1e18;
    for (let i = 0; i < n; i++) { const d = (pos[3 * i] - hx) ** 2 + (pos[3 * i + 1] - hy) ** 2 + (pos[3 * i + 2] - hz) ** 2; if (d < bd) { bd = d; homeId = i; } }
    this.homeId = homeId;
    pos[3 * homeId] = hx; pos[3 * homeId + 1] = hy; pos[3 * homeId + 2] = hz; region[homeId] = 1;
    const hrng = new Rng(hash32(seed, 'homebubble'));
    for (let k = 0; k < 9; k++) {
      let j = hrng.int(0, n - 1); if (j === homeId) j = (j + 1) % n;
      pos[3 * j] = hx + hrng.gauss() * 9; pos[3 * j + 1] = hy + hrng.gauss() * 3.5; pos[3 * j + 2] = hz + hrng.gauss() * 9; region[j] = 1;
    }

    // ---- classes, temperatures, luminosities, colours, danger
    const crng = new Rng(hash32(seed, 'classes'));
    for (let i = 0; i < n; i++) {
      const reg = region[i];
      const w = reg === 3 ? W_YOUNG : (reg === 0 || reg === 4 || reg === 5) ? W_OLD : W_DISK;
      let c = pickClass(crng, w);
      const tab = CLS_TAB[CLS[c]];
      let T = tab.T[0] + (tab.T[1] - tab.T[0]) * Math.pow(crng.next(), c >= 4 ? 1 : 1.6);
      let L = Math.exp(Math.log(tab.L[0]) + (Math.log(tab.L[1]) - Math.log(tab.L[0])) * crng.next());
      let g = 0;
      if ((c === 5 || c === 6) && crng.chance(reg === 0 || reg === 4 ? 0.1 : 0.035)) { g = 1; L *= crng.range(8, 28); T = c === 5 ? crng.range(3900, 4800) : crng.range(3000, 3800); }
      if (i === homeId) { c = 4; T = 5780; L = 1.0; g = 0; }
      cls[i] = c; temp[i] = T; lum[i] = L; giant[i] = g;
      const col = kelvinToRGB(T); color[3 * i] = col[0]; color[3 * i + 1] = col[1]; color[3 * i + 2] = col[2];
      const d2 = Math.hypot(pos[3 * i], pos[3 * i + 2]);
      const cen = 1 - Math.min(1, d2 / R);
      let dg = 0.05 + 0.6 * Math.pow(cen, 1.5) + (c <= 1 ? 0.1 : 0) + (reg === 3 ? 0.05 : 0) + crng.gauss() * 0.07;
      const dh = Math.hypot(pos[3 * i] - hx, pos[3 * i + 1] - hy, pos[3 * i + 2] - hz);
      dg *= Math.min(1, 0.3 + dh / 45);
      danger[i] = Math.min(1, Math.max(0, i === homeId ? 0.04 : dg));
    }

    // ---- names (unique)
    const used = new Set(['Auralis']);
    const nrng = new Rng(hash32(seed, 'names'));
    const names = new Array(n);
    for (let i = 0; i < n; i++) names[i] = i === homeId ? 'Auralis' : starName(nrng, used);
    this._names = names;
    this.stars = { pos, color, id: ids, cls, temp, lum, danger, giant };

    // ---- spatial grid for near()
    this._cell = 20; this._grid = new Map();
    for (let i = 0; i < n; i++) {
      const k = this._key(Math.floor(pos[3 * i] / 20), Math.floor(pos[3 * i + 1] / 20), Math.floor(pos[3 * i + 2] / 20));
      let a = this._grid.get(k); if (!a) this._grid.set(k, (a = [])); a.push(i);
    }
    this._cache = new Map();
  }
  _key(ix, iy, iz) { return ((ix + 64) << 16) | ((iy + 64) << 8) | (iz + 64); }
  nameOf(id) { return this._names[id]; }
  posOf(id, out = [0, 0, 0]) { const p = this.stars.pos; out[0] = p[3 * id]; out[1] = p[3 * id + 1]; out[2] = p[3 * id + 2]; return out; }
  /** ids of systems within radiusLy of posLy ([x,y,z] or {x,y,z}), nearest first. */
  near(posLy, radiusLy) {
    const x = posLy.x ?? posLy[0], y = posLy.y ?? posLy[1], z = posLy.z ?? posLy[2];
    const c = this._cell, p = this.stars.pos, r2 = radiusLy * radiusLy, out = [];
    const x0 = Math.floor((x - radiusLy) / c), x1 = Math.floor((x + radiusLy) / c), y0 = Math.floor((y - radiusLy) / c), y1 = Math.floor((y + radiusLy) / c), z0 = Math.floor((z - radiusLy) / c), z1 = Math.floor((z + radiusLy) / c);
    for (let ix = x0; ix <= x1; ix++) for (let iy = y0; iy <= y1; iy++) for (let iz = z0; iz <= z1; iz++) {
      const a = this._grid.get(this._key(ix, iy, iz)); if (!a) continue;
      for (const i of a) { const d = (p[3 * i] - x) ** 2 + (p[3 * i + 1] - y) ** 2 + (p[3 * i + 2] - z) ** 2; if (d <= r2) out.push([d, i]); }
    }
    out.sort((u, v) => u[0] - v[0]);
    return out.map((e) => e[1]);
  }
  /** Cheap summary for map tooltips (no system generation): { id, name, cls, temp, lum, giant, danger, posLy:[x,y,z], color:[r,g,b] }. */
  starSummary(id) {
    const s = this.stars, p = s.pos;
    return { id, name: this._names[id], cls: CLS[s.cls[id]], temp: s.temp[id], lum: s.lum[id], giant: !!s.giant[id], danger: s.danger[id], posLy: [p[3 * id], p[3 * id + 1], p[3 * id + 2]], color: [s.color[3 * id], s.color[3 * id + 1], s.color[3 * id + 2]] };
  }
  record(id) {
    const p = this.stars.pos, s = this.stars;
    return { id, seed: hash32(this.seed, 'star', id), name: this._names[id], posLy: [p[3 * id], p[3 * id + 1], p[3 * id + 2]], cls: s.cls[id], temp: s.temp[id], lum: s.lum[id], giant: !!s.giant[id], danger: s.danger[id], home: id === this.homeId };
  }
  /** SystemDesc for a star id (cached, treat as immutable). */
  system(id) {
    if (!(id >= 0 && id < this.count)) throw new Error('bad system id ' + id);
    let d = this._cache.get(id);
    if (!d) { d = generateSystem(this.record(id)); this._cache.set(id, d); if (this._cache.size > 160) this._cache.delete(this._cache.keys().next().value); }
    return d;
  }
  /** The art-directed start: the garden planet of the home system. */
  pickHome() { const d = this.system(this.homeId); return { systemId: this.homeId, planetIndex: d.homePlanet }; }
  distanceLy(a, b) { const p = this.stars.pos; return Math.hypot(p[3 * a] - p[3 * b], p[3 * a + 1] - p[3 * b + 1], p[3 * a + 2] - p[3 * b + 2]); }
}

export function createGalaxy(seed = 1337, count = 6000) { return new Galaxy(seed, count); }
