// ===================== demo: deterministic cinematic, window.renderAt(t) =====================
const DEMO_SEED = 20261202;
const DUR = 30.0;
// ---- staging: deterministic edits written straight into the world's edit map (applied when chunks generate)
class Stager {
  constructor(world) { this.w = world; this.gen = world.gen; }
  set(x, y, z, id, meta = 0) { if (y < 1 || y >= WORLD_H) return; const k = this.w.key(x >> 4, z >> 4); let e = this.w.edits.get(k); if (!e) { e = new Map(); this.w.edits.set(k, e); } e.set(IDX(x & 15, y, z & 15), id | (meta << 8)); }
  get(x, y, z) { const k = this.w.key(x >> 4, z >> 4); const e = this.w.edits.get(k); if (e) { const v = e.get(IDX(x & 15, y, z & 15)); if (v !== undefined) return v & 255; } return -1; }
  top(x, z) { return Math.floor(this.gen.column(x, z, {}).h); }
  box(x0, y0, z0, x1, y1, z1, id, meta = 0) { for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) this.set(x, y, z, id, meta); }
  // flatten a round plaza to level L (ground block at L-1)
  flatten(cx, cz, R, L, groundId = B.grass) {
    for (let dz = -R - 6; dz <= R + 6; dz++) for (let dx = -R - 6; dx <= R + 6; dx++) {
      const d = Math.hypot(dx, dz); if (d > R + 6) continue; const x = cx + dx, z = cz + dz; const t = this.top(x, z);
      const blend = clamp((d - R) / 6, 0, 1); const target = Math.round(lerp(L - 1, t, blend * blend));
      for (let y = Math.min(t, target) - 3; y <= Math.max(t, target) + 18; y++) {
        if (y < target - 3) continue;
        if (y < target) this.set(x, y, z, B.dirt); else if (y === target) this.set(x, y, z, groundId); else this.set(x, y, z, 0);
      }
    }
  }
  house(x0, z0, w, d, L, door, seed) { // door: 0 +z, 1 -z, 2 +x, 3 -x
    const rng = mulberry32(seed); const H = 4;
    this.box(x0, L - 1, z0, x0 + w - 1, L - 1, z0 + d - 1, B.stone_bricks);
    for (let y = L; y < L + H; y++) for (let z = z0; z < z0 + d; z++) for (let x = x0; x < x0 + w; x++) {
      const edgeX = x === x0 || x === x0 + w - 1, edgeZ = z === z0 || z === z0 + d - 1; if (!edgeX && !edgeZ) { this.set(x, y, z, 0); continue; }
      if (edgeX && edgeZ) this.set(x, y, z, B.oak_log, 0);
      else if (y === L) this.set(x, y, z, B.cobble);
      else if (y === L + H - 1) this.set(x, y, z, edgeX ? B.oak_log : B.oak_log, edgeX ? 2 : 1);
      else { const mid = edgeX ? (z === z0 + Math.floor(d / 2) || z === z0 + Math.floor(d / 2) - 1) : (x === x0 + Math.floor(w / 2) || x === x0 + Math.floor(w / 2) + 1); this.set(x, y, z, (y === L + 1 || y === L + 2) && mid && (x + z) % 1 === 0 && rng() < 0.85 ? B.glass : B.pine_planks); }
    }
    // door
    let dx, dz, fm; const mx = x0 + Math.floor(w / 2), mz = z0 + Math.floor(d / 2);
    if (door === 0) { dx = mx; dz = z0 + d - 1; fm = 0; } else if (door === 1) { dx = mx; dz = z0; fm = 2; } else if (door === 2) { dx = x0 + w - 1; dz = mz; fm = 1; } else { dx = x0; dz = mz; fm = 3; }
    this.set(dx, L, dz, B.door, fm); this.set(dx, L + 1, dz, B.door_top, fm);
    // torches either side of the door on the outside wall
    const o = [[0, 1], [0, -1], [1, 0], [-1, 0]][door];
    const side = door < 2 ? [1, 0] : [0, 1];
    for (const s of [-1, 1]) { const tx = dx + side[0] * s * 2 + o[0], tz = dz + side[1] * s * 2 + o[1]; const tm = door === 0 ? 4 : door === 1 ? 3 : door === 2 ? 2 : 1; this.set(tx, L + 2, tz, B.torch, tm); }
    // interior lamp + bench + chest
    this.set(x0 + 1, L, z0 + 1, B.bench); this.set(x0 + w - 2, L, z0 + 1, B.chest, 0); this.set(x0 + 1, L + H - 1 - 1, z0 + d - 2, B.lamp);
    // stepped thatch roof
    for (let k = 0; k <= Math.ceil(Math.min(w, d) / 2); k++) { const y = L + H + k; const ax = x0 - 1 + k, az = z0 - 1 + k, bx = x0 + w - k, bz = z0 + d - k; if (ax > bx || az > bz) break;
      for (let z = az; z <= bz; z++) for (let x = ax; x <= bx; x++) { const rim = x === ax || x === bx || z === az || z === bz; if (rim || k === Math.ceil(Math.min(w, d) / 2) || ax + 1 > bx - 1 || az + 1 > bz - 1) this.set(x, y, z, B.thatch); } }
  }
  lampPost(x, z, L) { this.set(x, L - 1, z, B.cobble); this.set(x, L, z, B.oak_log); this.set(x, L + 1, z, B.oak_log); this.set(x, L + 2, z, B.lamp); }
  village(cx, cz) {
    const L = this.top(cx, cz) + 1; this.L = L; this.flatten(cx, cz, 24, L);
    // plaza
    for (let dz = -7; dz <= 7; dz++) for (let dx = -7; dx <= 7; dx++) { const d = Math.hypot(dx, dz); if (d > 7.4) continue; const h = hash2i(cx + dx, cz + dz, 5); this.set(cx + dx, L - 1, cz + dz, h < 0.55 ? B.stone_bricks : h < 0.85 ? B.cobble : B.mossy_cobble); }
    // well
    this.box(cx - 1, L, cz - 1, cx + 1, L, cz + 1, B.cobble); this.set(cx, L, cz, B.water); this.set(cx, L - 1, cz, B.water); this.set(cx, L - 2, cz, B.cobble);
    for (const [ox, oz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { this.set(cx + ox, L + 1, cz + oz, B.oak_log); this.set(cx + ox, L + 2, cz + oz, B.oak_log); }
    this.box(cx - 1, L + 3, cz - 1, cx + 1, L + 3, cz + 1, B.thatch); this.set(cx, L + 2, cz, B.lamp);
    // paths
    for (const [ax, az] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (let r = 7; r <= 13; r++) for (let w = -1; w <= 1; w++) { const x = cx + ax * r + (az ? w : 0), z = cz + az * r + (ax ? w : 0); this.set(x, L - 1, z, hash2i(x, z, 9) < 0.6 ? B.gravel : B.cobble); }
    this.house(cx + 9, cz - 4, 7, 6, L, 3, 1); this.house(cx - 15, cz - 3, 6, 7, L, 2, 2); this.house(cx - 4, cz + 9, 7, 6, L, 1, 3); this.house(cx - 3, cz - 15, 6, 6, L, 0, 4);
    for (const [ox, oz] of [[6, 6], [-6, 6], [6, -6], [-6, -6], [12, 2], [-12, -2], [2, 12], [-2, -12]]) this.lampPost(cx + ox, cz + oz, L);
    // forge glow + stacked logs + chest outside
    this.set(cx + 6, L, cz - 9, B.furnace_lit, 0); this.set(cx + 7, L, cz - 9, B.cobble); this.set(cx + 5, L, cz - 9, B.cobble);
    for (let i = 0; i < 3; i++) this.set(cx - 8 + i, L, cz + 7, B.oak_log, 1);
    this.set(cx - 9, L, cz + 6, B.chest, 2);
  }
  cave(ex, ez, dirA) { // tunnel from a hillside entrance down into a lava & crystal cavern
    const rng = mulberry32(777); const top0 = this.top(ex, ez);
    const dx = Math.cos(dirA), dz = Math.sin(dirA);
    const y0 = top0 + 1; this.caveEntrance = [ex, y0, ez];
    for (let dz2 = -9; dz2 <= 9; dz2++) for (let dx2 = -9; dx2 <= 9; dx2++) { const x = ex + dx2 + Math.round(dx * 4), z = ez + dz2 + Math.round(dz * 4); const r = Math.hypot(dx2, dz2); if (r > 9) continue; const t = this.top(x, z);
      for (let y = t + 1; y <= t + 16; y++) this.set(x, y, z, 0);
      for (let y = t - 5; y <= t; y++) { const h = hash3i(x, y, z, 31); const id = y === t && h < 0.45 && r > 3 ? B.moss : h < 0.35 ? B.mossy_cobble : h < 0.62 ? B.stone : h < 0.85 ? B.slate : B.basalt; this.set(x, y, z, id); }
      if (r > 3 && hash2i(x, z, 41) < 0.25) this.set(x, t + 1, z, hash2i(x, z, 42) < 0.5 ? B.fern : B.tall_grass); }
    let px = ex, py = y0 + 1, pz = ez;
    const pts = [];
    for (let i = 0; i < 26; i++) { pts.push([px, py, pz]); px += dx; pz += dz; py -= i > 5 ? 0.62 : 0.1; }
    this.tunnelY = (d) => pts[clamp(Math.round(d), 0, pts.length - 1)][1];
    const C = [px + dx * 8.5, py - 3.2, pz + dz * 8.5]; this.cavern = C; this.tunnelPts = pts;
    const carve = (x, y, z, r) => { for (let yy = Math.floor(y - r); yy <= Math.ceil(y + r); yy++) for (let zz = Math.floor(z - r); zz <= Math.ceil(z + r); zz++) for (let xx = Math.floor(x - r); xx <= Math.ceil(x + r); xx++) { const d = Math.hypot(xx - x, (yy - y) * 1.15, zz - z); if (d < r - hash3i(xx, yy, zz, 3) * 0.6) this.set(xx, yy, zz, 0); } };
    const shell = (x, y, z, r) => { for (let yy = Math.floor(y - r); yy <= Math.ceil(y + r); yy++) for (let zz = Math.floor(z - r); zz <= Math.ceil(z + r); zz++) for (let xx = Math.floor(x - r); xx <= Math.ceil(x + r); xx++) { const d = Math.hypot(xx - x, (yy - y) * 1.15, zz - z); if (d < r && this.get(xx, yy, zz) === -1) this.set(xx, yy, zz, hash3i(xx, yy, zz, 21) < 0.15 ? B.basalt : (Math.floor(yy / 3) % 3 === 0 ? B.slate : B.stone)); } };
    pts.forEach((p, i) => { if (i > 5) shell(p[0], p[1], p[2], 4.8); });
    pts.forEach((p, i) => carve(p[0], p[1], p[2], 2.75 + Math.sin(i * 0.4) * 0.3 + (i < 4 ? 0.8 : 0)));
    { const e = pts[pts.length - 1]; for (let k = 0; k <= 6; k++) carve(e[0] + dx * k, e[1] - k * 0.45, e[2] + dz * k, 3.4); }
    // wall torches along the tunnel (alternating sides) and a few glowcaps on the floor
    this.tunnelTorches = [];
    for (let i = 6; i < pts.length - 1; i += 5) { const p = pts[i]; const side = (i / 5) % 2 < 1 ? 1 : -1; const sx = -dz * side, sz = dx * side;
      for (let r = 1; r < 5; r++) { const x = Math.round(p[0] + sx * r), z = Math.round(p[2] + sz * r), y = Math.round(p[1]); if (this.get(x, y, z) !== 0 && this.get(x, y, z) !== -1) { const tx = Math.round(p[0] + sx * (r - 1)), tz = Math.round(p[2] + sz * (r - 1)); const nx = x - tx, nz = z - tz; const m = nx === 1 ? 1 : nx === -1 ? 2 : nz === 1 ? 3 : 4; this.set(tx, y, tz, B.torch, m); this.tunnelTorches.push([tx, y, tz]); break; }
        if (this.get(x, y, z) === -1) { const tx = Math.round(p[0] + sx * (r - 1)), tz = Math.round(p[2] + sz * (r - 1)); const m = Math.abs(sx) > Math.abs(sz) ? (sx > 0 ? 1 : 2) : (sz > 0 ? 3 : 4); this.set(tx, y, tz, B.torch, m); break; } } }
    // cavern: noisy ellipsoid
    const R = 11, RY = 6.5;
    for (let y = Math.floor(C[1] - RY); y <= Math.ceil(C[1] + RY); y++) for (let z = Math.floor(C[2] - R - 2); z <= Math.ceil(C[2] + R + 2); z++) for (let x = Math.floor(C[0] - R - 2); x <= Math.ceil(C[0] + R + 2); x++) {
      const d = Math.hypot((x - C[0]) / R, (y - C[1]) / RY, (z - C[2]) / R) + (hash3i(x >> 1, y >> 1, z >> 1, 11) - 0.5) * 0.18;
      if (d < 1) this.set(x, y, z, 0); else if (d < 1.12) { const h = hash3i(x, y, z, 2), band = Math.floor((y + hash2i(x >> 2, z >> 2, 5) * 2) / 3) % 3; this.set(x, y, z, h < 0.06 ? B.iron_ore : h < 0.11 ? B.coal_ore : h < 0.3 ? B.basalt : h < 0.4 ? B.cobble : band === 0 ? B.slate : band === 1 ? B.stone : B.limestone); }
    }
    // floor: lava pool with basalt & obsidian rim
    const floorY = Math.floor(C[1] - RY * 0.55);
    for (let z = Math.floor(C[2] - R); z <= C[2] + R; z++) for (let x = Math.floor(C[0] - R); x <= C[0] + R; x++) {
      const d = Math.hypot(x - C[0] - 2, z - C[2]); const fx = x, fz = z;
      if (d < R * 0.95) { this.box(fx, floorY - 3, fz, fx, floorY - 1, fz, B.basalt); for (let y = floorY; y < floorY + 1; y++) this.set(fx, y, fz, 0); }
      if (d < 5.2 + hash2i(x, z, 4)) { this.set(fx, floorY - 1, fz, B.lava); this.set(fx, floorY - 2, fz, B.lava); }
      else if (d < 6.4 + hash2i(x, z, 6)) this.set(fx, floorY - 1, fz, hash2i(x, z, 8) < 0.5 ? B.obsidian : B.basalt);
    }
    // crystals on walls/ceiling, glowcaps on floor
    for (let i = 0; i < 170; i++) {
      const a = rng() * 6.28, e = (rng() - 0.3) * 1.3; const dir = [Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)];
      for (let r = 4; r < 14; r += 0.5) { const x = Math.round(C[0] + dir[0] * r), y = Math.round(C[1] + dir[1] * r * 0.62), z = Math.round(C[2] + dir[2] * r); if (this.get(x, y, z) !== 0) { const bx = Math.round(C[0] + dir[0] * (r - 0.7)), by = Math.round(C[1] + dir[1] * (r - 0.7) * 0.62), bz = Math.round(C[2] + dir[2] * (r - 0.7)); if (this.get(bx, by, bz) === 0 && by > floorY) { const reg = Math.sin(a * 2.0) > -0.2; this.set(bx, by, bz, reg || rng() < 0.3 ? B.crystal : B.glow_fungus, rng() * 255 | 0); } break; } }
    }
    for (let i = 0; i < 35; i++) { const a = rng() * 6.28, r = 6.6 + rng() * 3.5; const x = Math.round(C[0] + 2 + Math.cos(a) * r), z = Math.round(C[2] + Math.sin(a) * r); if (this.get(x, floorY, z) === 0) this.set(x, floorY, z, B.glow_fungus, rng() * 255 | 0); }
    this.floorY = floorY;
  }
}
// ---- shots
const SHOTS = [];
function shot(o) { SHOTS.push(o); }
function smoothKeys(keys, u) { // keys: [[x,y,z,yaw,pitch,fov],...] evenly spaced; Catmull-Rom
  const n = keys.length - 1; const f = clamp(u, 0, 1) * n; const i = Math.min(n - 1, Math.floor(f)); const t = f - i;
  const P = k => keys[clamp(k, 0, n)]; const p0 = P(i - 1), p1 = P(i), p2 = P(i + 1), p3 = P(i + 2);
  return p1.map((_, j) => { const a = p0[j], b = p1[j], c = p2[j], d = p3[j]; return 0.5 * ((2 * b) + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (-a + 3 * b - 3 * c + d) * t * t * t); });
}
function evKeys(keys, lt) { if (lt <= keys[0][0]) return keys[0][1]; for (let i = 1; i < keys.length; i++) if (lt < keys[i][0]) { const a = keys[i - 1], b = keys[i]; return lerp(a[1], b[1], easeInOut((lt - a[0]) / (b[0] - a[0]))); } return keys[keys.length - 1][1]; }
class Demo {
  constructor() { this.loc = {}; this.accum = null; this.ready = false; this.deer = []; this.birds = []; }
  stage() {
    const st = new Stager(G.world); this.st = st;
    st.village(128, 160); this.loc.village = [128, st.L, 160];
    st.cave(76, -68, 5.498); this.loc.cave = { e: st.caveEntrance, c: st.cavern, floor: st.floorY, dir: 5.498, tunnelY: st.tunnelY, pts: st.tunnelPts };
  }
  defineShots() {
    const V = this.loc.village, C = this.loc.cave, st = this.st; const vy = V[1];
    const hy = (x, z) => st.top(Math.round(x), Math.round(z));
    const yawFor = (alpha) => -alpha - Math.PI / 2; // view direction angle (xz) -> camera yaw
    const sunAzFor = (time, alpha) => { const saved = ENV.sunAz; ENV.sunAz = 0; const d = sunFromTime(time, V3()); ENV.sunAz = saved; return alpha - Math.atan2(d.z, d.x); };
    const D = Math.PI / 180;
    // 1: sunrise over the ocean from a coastal mountain shoulder, panning to alpenglow peaks
    { const c = [-720, -180]; const o = [Math.cos(140 * D), Math.sin(140 * D)]; const p = (k) => [c[0] + o[0] * (48 + k * 8) - k * 6, c[1] + o[1] * (48 + k * 8) + k * 3];
      const top = Math.max(hy(...p(0)), hy(...p(1)), hy(...p(2)), hy(c[0] + o[0] * 30, c[1] + o[1] * 30)) + 16;
      shot({ t0: 0, t1: 5, time: 0.2575, sunAz: sunAzFor(0.2575, 152 * D), coverage: 0.5, haze: 0.22, fog: 0.0009, wind: 0.35, grade: { temp: 0.15 },
        keys: [[...p(0).slice(0, 1), top + 4, p(0)[1], yawFor(160 * D), -0.03, 58].map((v, i) => i === 0 ? p(0)[0] : v), [p(1)[0], top + 3, p(1)[1], yawFor(178 * D), -0.045, 58], [p(2)[0], top + 2, p(2)[1], yawFor(198 * D), -0.06, 58]], ev: [[0, -0.2]], birds: true }); }
    // 2: low glide across a forest meadow
    shot({ t0: 5, t1: 10, time: 0.315, coverage: 0.38, haze: 0.12, fog: 0.0016, wind: 0.55,
      keys: [[17, Math.max(hy(17, 70), hy(13, 64)) + 3.0, 70, 0.62, -0.1, 60], [12, Math.max(hy(12, 62), hy(9, 58)) + 2.7, 62, 0.6, -0.1, 60], [9.5, Math.max(hy(9, 57), hy(7, 54)) + 3.0, 57.5, 0.58, -0.1, 60]], ev: [[0, 0]], deer: true });
    // 3: cave: from the mossy mouth down the torch-lit tunnel into the lava & crystal cavern (6 s, keys on the tunnel centreline)
    { const ce = C.e, cc = C.c; const dA = C.dir; const dx = Math.cos(dA), dz = Math.sin(dA); const yawIn = Math.atan2(-dx, -dz); const T = C.pts;
      const on = (i, up) => [T[i][0], T[i][1] + up, T[i][2]];
      shot({ t0: 10, t1: 16, time: 0.42, sunAz: sunAzFor(0.42, dA + Math.PI), coverage: 0.4, haze: 0.1, fog: 0.001, wind: 0.4,
        keys: [[ce[0] - dx * 5, ce[1] + 1.8, ce[2] - dz * 5, yawIn, -0.06, 64], [...on(3, 0.3), yawIn, -0.08, 64], [...on(10, 0.25), yawIn, -0.14, 65], [...on(17, 0.25), yawIn, -0.16, 66], [...on(22, 0.2), yawIn + 0.08, -0.2, 68], [cc[0] - dx * 3.5, cc[1] + 1.6, cc[2] - dz * 3.5, yawIn + 0.4, -0.26, 70]],
        ev: [[0, 0], [1.5, -0.5], [2.7, -1.9], [4.2, -0.9], [6, -0.5]], cave: true }); }
    // 4: desert at golden hour: glide over dunes toward ochre mesas, sun low ahead-left
    { const a = 45 * D; const p0 = [786, -1348]; const P = k => [p0[0] + Math.cos(a) * k * 12, p0[1] + Math.sin(a) * k * 12]; const top = Math.max(...[0, 0.5, 1, 1.5, 2].map(k => hy(...P(k)))) + 26;
      shot({ t0: 16, t1: 20, time: 0.729, sunAz: sunAzFor(0.729, 28 * D), coverage: 0.3, haze: 0.2, fog: 0.0006, wind: 0.6, grade: { temp: 0.4 },
        keys: [[P(0)[0], top + 2, P(0)[1], yawFor(62 * D), -0.2, 56], [P(1)[0], top, P(1)[1], yawFor(55 * D), -0.18, 56], [P(2)[0], top - 2, P(2)[1], yawFor(48 * D), -0.16, 56]], ev: [[0, -0.2]] }); }
    // 5: thunderstorm rolling over the village, rain-soaked reflective plaza
    shot({ t0: 20, t1: 25, time: 0.6, coverage: 0.9, haze: 0.08, fog: 0.0016, rain: 1, storm: 1, wet: 1, wind: 1.0, grade: { temp: -0.75 },
      keys: [[V[0] - 15, vy + 3.0, V[2] + 14, -0.75, -0.07, 60], [V[0] - 11.5, vy + 2.6, V[2] + 10.5, -0.78, -0.09, 60], [V[0] - 8, vy + 2.3, V[2] + 7.5, -0.82, -0.1, 60]], ev: [[0, -0.55]], bolts: [0.9, 2.6, 4.1] });
    // 6: night sky over the torch-lit village (crane up)
    shot({ t0: 25, t1: 30, time: 0.985, coverage: 0.12, haze: 0.08, fog: 0.0012, rain: 0, storm: 0, wet: 0.5, wind: 0.25, grade: { temp: -0.3 },
      keys: [[V[0] + 14, vy + 3, V[2] + 14, 0.75, 0.04, 62], [V[0] + 16, vy + 6, V[2] + 16, 0.75, 0.12, 62], [V[0] + 18, vy + 10, V[2] + 18, 0.75, 0.22, 60]], ev: [[0, -2.5]] });
  }
  shotAt(t) { for (const s of SHOTS) if (t < s.t1) return s; return SHOTS[SHOTS.length - 1]; }
  poseAt(t) {
    const s = this.shotAt(t); const lt = t - s.t0, u = easeInOut(lt / (s.t1 - s.t0)) * 0.7 + (lt / (s.t1 - s.t0)) * 0.3;
    const k = smoothKeys(s.keys, u); return { s, lt, pos: V3(k[0], k[1], k[2]), yaw: k[3], pitch: k[4], fov: k[5] };
  }
  apply(t) { // pose world, camera, weather, creatures for time t (pure function of t)
    const R = RENDER_, cam = R.camera; const P = this.poseAt(t); const s = P.s;
    cam.position.copy(P.pos); cam.rotation.order = 'YXZ'; cam.rotation.set(P.pitch, P.yaw, 0); cam.fov = P.fov; cam.updateProjectionMatrix();
    G.t = t; U.uTime.value = t;
    ENV.sunAz = s.sunAz || 0; ENV.time = s.time + P.lt * 0.0006; ENV.coverage = s.coverage; ENV.haze = s.haze; ENV.fogDensity = s.fog; ENV.rain = s.rain || 0; ENV.storm = s.storm || 0; ENV.wetness = s.wet || 0;
    ENV.wind.set(1, 0.35).normalize(); ENV.windOff.set(t * 14 + 400, t * 5 + 900);
    updateEnv(0, cam.position, { fixed: true });
    U.uWind.value.set(ENV.wind.x, ENV.wind.y, s.wind, 0);
    // lightning schedule
    ENV.lightning = 0;
    if (s.bolts) { for (let i = 0; i < s.bolts.length; i++) { const dt = P.lt - s.bolts[i]; if (dt > -0.02 && dt < 1.2) { G.weather.strike(1234 + i * 77, cam.position, { t: s.t0 + s.bolts[i], r: 150 + i * 90 }); ENV.lightning = G.weather.flashCurve(dt); } } }
    G.weather.update(0, cam.position, false, { scripted: true });
    R.fogU.uCave.value = s.cave ? clamp((P.lt - 1.2) / 1.5, 0, 1) : 0;
    R.fogU.uUnderwater.value = 0; U.uUnderwater.value = 0;
    R.sunVis = sunOcclusion(cam.position);
    const g = R.grade; if (s.grade && s.grade.temp !== undefined) g.temp = s.grade.temp;
    R.finalU.uExpoBias.value = evKeys(s.ev, P.lt);
    // fade through black at cuts
    const fadeIn = clamp(P.lt / 0.3, 0, 1), fadeOut = clamp((s.t1 - t) / 0.3, 0, 1);
    R.finalU.uFade.value = (s.t0 === 0 ? 1 : easeInOut(fadeIn)) * (s.t1 >= DUR ? clamp((DUR - t) / 0.6, 0, 1) : easeInOut(fadeOut));
    // creatures
    this.poseCreatures(t, s, P);
    BLOCK_ENT.update(0.016); BLOCK_ENT.updateLights(cam.position, t);
    return P;
  }
  poseCreatures(t, s, P) {
    for (const d of this.deer) d.root.visible = !!s.deer; for (const b of this.birds) b.root.visible = !!s.birds;
    if (s.deer) this.deer.forEach((e, i) => {
      const base = [[-1, 44], [5, 41], [-6, 39]][i]; const walk = i === 1 ? (t - s.t0) * 0.5 : 0;
      e.pos.set(base[0] + walk * 0.4, 0, base[1] - walk); e.pos.y = (G.world.gen.surfaceY(Math.floor(e.pos.x), Math.floor(e.pos.z))) + 1;
      // settle onto real voxel ground
      for (let y = Math.floor(e.pos.y) + 4; y > e.pos.y - 6; y--) { if (G.world.isSolid(Math.floor(e.pos.x), y - 1, Math.floor(e.pos.z)) && !G.world.isSolid(Math.floor(e.pos.x), y, Math.floor(e.pos.z))) { e.pos.y = y; break; } }
      e.yaw = [0.6, Math.PI + 0.4, 2.2][i]; e.speedNow = i === 1 ? 0.6 : 0; e.state = i === 1 ? 'wander' : 'graze'; e.phase = t * (2 + e.speedNow * 2.2) + i;
      G.ents.animate(e, 0); e.j.neck.rotation.x = i === 1 ? 0.1 : 1.2 + Math.sin(t * 0.8 + i) * 0.08; e.j.head.rotation.y = Math.sin(t * 0.6 + i * 2) * 0.25;
    });
    if (s.birds) this.birds.forEach((e, i) => {
      const ph = t * 0.35 + i * 0.13; const c = V3(-760, 196, -235);
      e.pos.set(c.x + Math.cos(ph) * 40 + Math.sin(i * 1.7) * 3, c.y + Math.sin(ph * 2) * 4 + Math.cos(i * 2.3) * 2, c.z + Math.sin(ph) * 22 + Math.cos(i * 1.3) * 3);
      const v = V3(-Math.sin(ph) * 40, Math.cos(ph * 2) * 8, Math.cos(ph) * 22); e.yaw = Math.atan2(v.x, v.z);
      e.root.position.copy(e.pos); e.root.rotation.set(0, e.yaw, 0); const flap = Math.sin(t * 24 + i * 1.7); e.j.wings[0].rotation.z = flap; e.j.wings[1].rotation.z = -flap;
      e.mat.main.uniforms.uEntLight.value.set(0, 0, 0, 1);
    });
  }
  async ensureLoaded(pos) {
    const W = G.world; const R = QUALITY.renderDist;
    for (let i = 0; i < 4000; i++) {
      W.update(pos.x, pos.z); G.lod.update(pos);
      if (W.isMeshedAround(pos.x, pos.z, R - 1) && W.pending() === 0 && G.lod.pending.size === 0) return true;
      await sleep(25);
    }
    console.warn('ensureLoaded timeout'); return false;
  }
  // render one output frame at time t (pure in t). K sub-frames: jittered + shutter-spread (motion blur)
  async renderAt(t, opts = {}) {
    const R = RENDER_; const K = opts.K || this.K || 6; const shutter = (opts.shutter !== undefined ? opts.shutter : 0.5) / 60;
    const P = this.apply(t); await this.ensureLoaded(P.pos); G.lightVol.update(P.pos, true);
    if (!this.accum || this.accum.width !== R.W) { this.accum && this.accum.dispose(); this.accum = new THREE.WebGLRenderTarget(R.W, R.H, { type: THREE.FloatType, depthBuffer: false }); this.accMat = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: POST_VS, fragmentShader: 'precision highp float; uniform sampler2D uTex; uniform float uW; in vec2 vUv; out vec4 o; void main(){ o = vec4(texture(uTex, vUv).rgb*uW, 1.); }', uniforms: { uTex: { value: null }, uW: { value: 1 } }, depthTest: false, depthWrite: false, transparent: true, blending: THREE.AdditiveBlending }); }
    R.r.setRenderTarget(this.accum); R.r.setClearColor(0x000000, 0); R.r.clear(true, false, false);
    const sameShot = (tt) => this.shotAt(tt) === P.s;
    for (let k = 0; k < K; k++) {
      let ts = t + ((k + 0.5) / K - 0.5) * shutter; if (!sameShot(ts)) ts = t;
      this.apply(ts);
      U.uFrame.value = 1000 + k * 7;
      R.resetHistory = true;
      const tex = R.render(1 / 60, { accumulate: true, noTemporal: true, jitterIndex: k + 1, cloudJitter: (k + 0.5) / K });
      this.accMat.uniforms.uTex.value = tex; this.accMat.uniforms.uW.value = 1 / K; R.fs(this.accMat, this.accum);
    }
    this.apply(t);
    R.overrides.instant = true;
    R.post(this.accum.texture, 1 / 60, {}, opts.target || null);
    return true;
  }
}
Demo.prototype.capture = async function (t, opts = {}) {
  const R = RENDER_; const OW = opts.ow || 1920, OH = opts.oh || 1080;
  if (!this.outRT || this.outRT.width !== R.W) { this.outRT && this.outRT.dispose(); this.outRT = new THREE.WebGLRenderTarget(R.W, R.H, { type: THREE.UnsignedByteType, depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); }
  if (!this.dsRT) { this.dsRT = new THREE.WebGLRenderTarget(OW, OH, { type: THREE.UnsignedByteType, depthBuffer: false }); this.dsMat = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: POST_VS, fragmentShader: `precision highp float; uniform sampler2D uTex; uniform vec2 uScale; in vec2 vUv; out vec4 o;
    void main(){ ivec2 p = ivec2(gl_FragCoord.xy * uScale); int sx = int(uScale.x), sy = int(uScale.y); vec3 acc = vec3(0.); for (int y = 0; y < 4; y++) for (int x = 0; x < 4; x++) { if (x >= sx || y >= sy) continue; acc += pow(texelFetch(uTex, p + ivec2(x, y), 0).rgb, vec3(2.2)); } acc /= float(sx*sy); o = vec4(pow(acc, vec3(1./2.2)), 1.); }`, uniforms: { uTex: { value: null }, uScale: { value: new THREE.Vector2(2, 2) } }, depthTest: false, depthWrite: false }); this.pix = new Uint8Array(OW * OH * 4); }
  await this.renderAt(t, Object.assign({}, opts, { target: this.outRT }));
  this.dsMat.uniforms.uTex.value = this.outRT.texture; this.dsMat.uniforms.uScale.value.set(R.W / OW, R.H / OH);
  R.fs(this.dsMat, this.dsRT); R.r.readRenderTargetPixels(this.dsRT, 0, 0, OW, OH, this.pix);
  // also show the frame on the canvas
  if (opts.show !== false) { R.mCopy.uniforms.uTex.value = this.outRT.texture; R.fs(R.mCopy, null); }
  return this.pix;
};
async function DEMO_BOOT(L, R) {
  if (G.world.seed !== DEMO_SEED) { SETTINGS.seed = DEMO_SEED; saveSettings(); location.reload(); return; }
  const D = new Demo(); G.demo = D; G.allowSpawns = false; ENV.frozen = true; R.cinema.on = true; R.cinema.grain = 0.018; R.cinema.vignette = 0.32; R.cinema.ca = 0.0015;
  G.ui.title.classList.add('hidden'); G.ui.hud.classList.add('hidden');
  D.stage(); D.defineShots();
  // guarantee a clear camera path through the cave: carve a small sphere along the sampled path (part of the staging edits)
  { const cs = SHOTS.find(sh => sh.cave); for (let t = cs.t0; t < cs.t1; t += 0.05) { const p = D.poseAt(t).pos; const r = 1.5; for (let y = Math.floor(p.y - r); y <= Math.ceil(p.y + r); y++) for (let z = Math.floor(p.z - r); z <= Math.ceil(p.z + r); z++) for (let x = Math.floor(p.x - r); x <= Math.ceil(p.x + r); x++) if (Math.hypot(x + 0.5 - p.x, y + 0.5 - p.y, z + 0.5 - p.z) < r) D.st.set(x, y, z, 0); } }
  for (let i = 0; i < 3; i++) D.deer.push(G.ents.spawn('deer', V3(0, 80, 0)));
  for (let i = 0; i < 14; i++) D.birds.push(G.ents.spawn('bird', V3(0, 200, 0)));
  G.ents.list.length = 0; // keep them out of the simulation loop; posed by the demo
  for (const e of [...D.deer, ...D.birds]) { if (!e.root.parent) R.scene.add(e.root); }
  L.set(0.8, 'preparing cinematic');
  window.renderAt = (t, o) => D.renderAt(t, o);
  window.DEMO = D; Object.assign(window, { G, ENV, U, RENDER_: R, THREE, V3, B, W: G.world, SOLID, BLOCKS, OPAQUE, ITEMS });
  window.__ready = true;
  if (CINE_HASH) { const leave = () => { location.hash = ''; location.reload(); }; addEventListener('keydown', e => { if (e.code === 'Escape') leave(); }); addEventListener('dblclick', leave); const h = document.createElement('div'); h.textContent = 'Esc or double-click to leave the cinematic'; h.style.cssText = 'position:fixed;left:50%;bottom:28px;transform:translateX(-50%);font:400 14px var(--ui);color:rgba(243,239,230,.8);text-shadow:0 1px 6px #000;transition:opacity 1s;pointer-events:none;z-index:9'; document.body.appendChild(h); setTimeout(() => h.style.opacity = 0, 5000); }
  if (URLP.get('play') || CINE_HASH) { // realtime-ish playback in the browser
    let t = 0; const loop = async () => { await D.renderAt(t, { K: 1 }); t += 1 / 30; if (t > DUR) t = 0; requestAnimationFrame(loop); }; loop();
  }
}
