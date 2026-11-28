// B2b surface life - LANDMARKS: deterministic points of interest (about 1 per ~20 km^2) visible from low flights, distance-faded at ~10 km.
//   monolith array with glowing HDR runes | alien beacon ring + pulsing light beam | crashed ship wreck with smoke and embers |
//   natural rock arch | ancient ruins | giant rock needles.
// Placement: a coarse hashed cell grid on the same cube-sphere lattice as the props; terrain sampled on the main thread (a few calls per landmark,
// at most 2 landmarks per frame). Geometry is built lazily, one type per frame, once the camera is within ~60 km of the ground.
import * as THREE from 'three';
import { MeshB, mixc, mulc, SPECIES } from './geo.js';
import { SMOKE_VS, smokeFS, EMBER_FS } from './shaders.js';
import { ATMOS_GLSL } from '../atmosphere.js';
import { TAU, QPI, clamp, sstep, ihash, xs32, FACE_N, faceDir, faceAngles, alignQuat } from './util.js';

const CELL = 4600, P_LM = 0.82, RANGE = 10800, ACTIVE_ALT = 9500, BUILD_ALT = 60000;
const LM_CFG = { fade: [7600, 10600] };
const TYPES = ['monolith', 'beacon', 'wreck', 'arch', 'ruins', 'spires'];
const CLEAR_R = [30, 26, 32, 58, 36, 72];   // flora is kept out of this radius around each landmark
const _d = { x: 0, y: 0, z: 0 }, _dA = { x: 0, y: 0, z: 0 }, _dB = { x: 0, y: 0, z: 0 }, _ang = { al: 0, be: 0 };
const _q = new THREE.Quaternion(), _v = new THREE.Vector3();
const IDENT = new THREE.Quaternion();

const GLOW = { terran: [0.2, 0.9, 1.0], ocean: [0.2, 0.9, 1.0], desert: [1.0, 0.55, 0.15], ice: [0.4, 0.75, 1.0], lava: [1.0, 0.4, 0.1], jungle: [0.25, 1.0, 0.7], crystal: [0.85, 0.35, 1.0], toxic: [0.6, 1.0, 0.12], barren: [1.0, 0.65, 0.2] };
const STONE = {
  terran: [[0.3, 0.28, 0.25], [0.18, 0.17, 0.16], [0.38, 0.34, 0.28]], ocean: [[0.4, 0.36, 0.3], [0.25, 0.23, 0.2], [0.5, 0.45, 0.36]],
  desert: [[0.55, 0.2, 0.09], [0.7, 0.38, 0.14], [0.78, 0.62, 0.4], [0.32, 0.1, 0.05]], ice: [[0.55, 0.7, 0.8], [0.4, 0.55, 0.68], [0.7, 0.8, 0.88]],
  lava: [[0.03, 0.028, 0.03], [0.015, 0.014, 0.018], [0.045, 0.04, 0.045]], jungle: [[0.12, 0.14, 0.13], [0.07, 0.09, 0.08], [0.18, 0.2, 0.17]],
  crystal: [[0.2, 0.15, 0.3], [0.1, 0.07, 0.18], [0.3, 0.22, 0.42]], toxic: [[0.2, 0.2, 0.1], [0.12, 0.12, 0.06], [0.3, 0.3, 0.16]], barren: [[0.3, 0.22, 0.18], [0.16, 0.12, 0.1], [0.38, 0.27, 0.2]],
};
// relative weights per planet type: monolith, beacon, wreck, arch, ruins, spires
const WEIGHTS = {
  terran: [1.0, 0.7, 0.9, 0.7, 0.9, 0.4], ocean: [0.8, 0.8, 1.0, 0.6, 0.8, 0.2], desert: [0.8, 0.5, 0.9, 1.4, 0.9, 0.8], ice: [1.0, 0.9, 0.8, 0.5, 0.5, 1.0],
  lava: [0.9, 0.9, 0.8, 0.4, 0.6, 1.0], jungle: [0.8, 0.8, 0.7, 0.4, 1.3, 0.3], crystal: [1.0, 1.1, 0.6, 0.6, 0.5, 0.9], toxic: [0.8, 0.8, 1.0, 0.4, 0.8, 0.5], barren: [1.0, 0.7, 1.2, 0.8, 0.7, 0.8],
};

// ================================================================ geometry helpers
function quad(b, p0, p1, p2, p3, col, glow) {
  const a = b.v(p0[0], p0[1], p0[2], col, glow, 0), c = b.v(p1[0], p1[1], p1[2], col, glow, 0), d = b.v(p2[0], p2[1], p2[2], col, glow, 0), e = b.v(p3[0], p3[1], p3[2], col, glow, 0);
  b.f(a, c, d, true); b.f(a, d, e, true);
}
/** thin glowing rectangle on a slab face (face = +1 / -1 along z) */
function bar(b, x, y, w, h, z, face, col, glow) {
  const zz = z * face;
  if (face > 0) quad(b, [x, y, zz], [x + w, y, zz], [x + w, y + h, zz], [x, y + h, zz], col, glow);
  else quad(b, [x + w, y, zz], [x, y, zz], [x, y + h, zz], [x + w, y + h, zz], col, glow);
}
function glyph(b, x, y, cs, z, face, rnd, col, glow) {
  const th = cs * 0.11, pat = Math.floor(rnd() * 5), B = (bx, by, bw, bh) => bar(b, x + bx * cs, y + by * cs, bw * cs, bh * cs, z, face, col, glow), t = 0.11;
  if (pat === 0) { B(0.45, 0.1, t, 0.8); B(0.2, 0.15, 0.6, t); B(0.2, 0.75, 0.6, t); }
  else if (pat === 1) { B(0.1, 0.1, 0.8, t); B(0.1, 0.8, 0.8, t); B(0.1, 0.1, t, 0.7); B(0.8, 0.1, t, 0.7); B(0.42, 0.42, 0.16, 0.16); }
  else if (pat === 2) { B(0.15, 0.1, t, 0.8); B(0.75, 0.1, t, 0.8); B(0.15, 0.45, 0.65, t); }
  else if (pat === 3) { B(0.1, 0.8, 0.8, t); B(0.45, 0.1, t, 0.7); B(0.2, 0.3, 0.25, t); }
  else { B(0.1, 0.2, 0.5, t); B(0.4, 0.2, t, 0.6); B(0.4, 0.8, 0.5, t); }
  void th;
}
/** rectangular slab (loft n=4): base width w, thickness tk, height h; sits at (cx, cz) rotated by yaw */
function slab(b, cx, cz, yaw, w, tk, h, col, topCol, taper = 0.88) {
  const m = new THREE.Matrix4().makeRotationY(yaw); m.setPosition(cx, 0, cz);
  b.place(m, () => {
    b.loft([
      { y: -1.5, r: w * 0.7071, sz: tk / w, col: mulc(col, 0.7) },
      { y: h * 0.96, r: w * 0.7071 * taper, sz: tk / w, col },
      { y: h, r: w * 0.7071 * taper * 0.55, sz: tk / w * 0.8, col: topCol || col },
    ], { n: 4, rot: Math.PI / 4, flat: true, capTop: true });
  });
}
/** tube along a polyline with per-point radius and optional elliptical scale; parallel-transport frames */
function tube(b, pts, radii, n, col, glow, o = {}) {
  const P = pts.map((p) => new THREE.Vector3(...p)), T = [], rows = [];
  for (let i = 0; i < P.length; i++) { const a = P[Math.max(0, i - 1)], c = P[Math.min(P.length - 1, i + 1)]; T.push(c.clone().sub(a).normalize()); }
  let N0 = new THREE.Vector3(0, 0, 1); if (Math.abs(T[0].dot(N0)) > 0.9) N0.set(1, 0, 0);
  N0.addScaledVector(T[0], -N0.dot(T[0])).normalize();
  const nvec = [N0];
  for (let i = 1; i < P.length; i++) { const nv = nvec[i - 1].clone(); nv.addScaledVector(T[i], -nv.dot(T[i])).normalize(); nvec.push(nv); }
  for (let i = 0; i < P.length; i++) {
    const Bv = new THREE.Vector3().crossVectors(T[i], nvec[i]), row = [], r = radii[i], cc = typeof col === 'function' ? col(i, P.length) : col;
    for (let k = 0; k < n; k++) {
      const a = (k / n) * TAU, jit = o.jit ? 1 + o.jit * (b.rnd() * 2 - 1) : 1;
      const px = P[i].x + (nvec[i].x * Math.cos(a) * (o.ea || 1) + Bv.x * Math.sin(a) * (o.eb || 1)) * r * jit;
      const py = P[i].y + (nvec[i].y * Math.cos(a) * (o.ea || 1) + Bv.y * Math.sin(a) * (o.eb || 1)) * r * jit;
      const pz = P[i].z + (nvec[i].z * Math.cos(a) * (o.ea || 1) + Bv.z * Math.sin(a) * (o.eb || 1)) * r * jit;
      row.push(b.v(px, py, pz, o.colf ? o.colf(i, k) : cc, typeof glow === 'function' ? glow(i, k) : glow, 0));
    }
    rows.push(row);
  }
  for (let i = 0; i < rows.length - 1; i++) for (let k = 0; k < n; k++) { const k1 = (k + 1) % n; b.f(rows[i][k], rows[i + 1][k], rows[i + 1][k1], !!o.flat); b.f(rows[i][k], rows[i + 1][k1], rows[i][k1], !!o.flat); }
  return rows;
}
function circlePath(cx, cy, cz, R, n, plane = 'xz', a0 = 0, a1 = TAU) {
  const out = []; for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * (i / n), c = Math.cos(a) * R, s = Math.sin(a) * R; out.push(plane === 'xz' ? [cx + c, cy, cz + s] : [cx + c, cy + s, cz]); }
  return out;
}
function smokeGeo(count, kind, seed) {
  const g = new THREE.InstancedBufferGeometry(), pos = new Float32Array(count * 12), aS = new Float32Array(count * 16), idx = new Uint16Array(count * 6);
  let s = (seed | 1) >>> 0; const rnd = () => { s = xs32(s); return s / 4294967296; };
  const C = [-1, -1, 1, -1, 1, 1, -1, 1];
  for (let i = 0; i < count; i++) {
    const sd = rnd(), ph = (i + rnd() * 0.8) / count, sz = kind === 0 ? 4.5 + rnd() * 5 : 0.32 + rnd() * 0.4;
    for (let k = 0; k < 4; k++) { const o = i * 4 + k; pos[o * 3] = C[k * 2]; pos[o * 3 + 1] = C[k * 2 + 1]; aS[o * 4] = sd; aS[o * 4 + 1] = ph; aS[o * 4 + 2] = sz; aS[o * 4 + 3] = kind; }
    const b = i * 4; idx.set([b, b + 1, b + 2, b, b + 2, b + 3], i * 6);
  }
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aS', new THREE.BufferAttribute(aS, 4));
  return g;
}

// ================================================================ the six landmark builders  (each returns {geo, halo?, beam?, smoke?, ember?, ext, mat})
function buildMonolith(type, seed) {
  const b = new MeshB(seed), glow = mulc(GLOW[type] || GLOW.terran, 7.5), stone = (STONE[type] || STONE.terran)[0], dark = mulc(stone, 0.45);
  const obs = type === 'lava' || type === 'crystal' ? stone : mixc([0.02, 0.022, 0.03], dark, 0.35);
  const n = 5 + Math.floor(b.rnd() * 3), R = 17 + b.rnd() * 6;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + b.rnd() * 0.12, h = 30 + b.rnd() * 34, w = 7 + b.rnd() * 2.5, tk = 1.9, cx = Math.cos(a) * R, cz = Math.sin(a) * R, yaw = -a + Math.PI / 2;
    slab(b, cx, cz, yaw, w, tk, h, obs, mulc(obs, 1.3));
    const m = new THREE.Matrix4().makeRotationY(yaw); m.setPosition(cx, 0, cz);
    b.place(m, () => {
      const rows = Math.floor((h - 9) / 5.2), cs = 3.7;
      for (let r = 0; r < rows; r++) for (const cxs of [-1.9, 1.9]) {
        if (b.rnd() > 0.72) continue;
        const gy = 6 + r * 5.2, k = 0.5 + b.rnd() * 0.9;
        glyph(b, cxs - cs * 0.5 + (b.rnd() - 0.5) * 0.4, gy, cs, tk * 0.5 * 0.9 + 0.07, 1, () => b.rnd(), obs, mulc(glow, k));
        glyph(b, cxs - cs * 0.5, gy, cs, tk * 0.5 * 0.9 + 0.07, -1, () => b.rnd(), obs, mulc(glow, k));
      }
    });
  }
  // central altar: stepped disc with a glowing ring
  b.loft([{ y: -1.2, r: 8.2, col: mulc(stone, 0.6) }, { y: 0.5, r: 7.6, col: mulc(stone, 0.8) }, { y: 0.9, r: 6.4, col: stone }], { n: 14, flat: true, capTop: true });
  b.loft([{ y: 0.95, r: 5.0, col: obs, glow }, { y: 0.97, r: 5.6, col: obs, glow }], { n: 28, flat: false });
  b.blob(0, 2.2, 0, 1.2, 0, { rough: 0.05, flat: false, col: () => obs, glow: () => mulc(GLOW[type] || GLOW.terran, 16) });
  b.halo(0, 2.4, 0, 16, mulc(GLOW[type] || GLOW.terran, 0.7), 0);
  b.halo(0, 1.0, 0, 38, mulc(GLOW[type] || GLOW.terran, 0.22), 0, true);
  return { b, ext: 90, mat: { double: true, spec: 0.8, gloss: 70, pulse: 0.25, ao: 0.3, rim: 0.8 } };
}

function buildBeacon(type, seed) {
  const b = new MeshB(seed), g = GLOW[type] || GLOW.terran, glow = mulc(g, 9), stone = (STONE[type] || STONE.terran)[1], dk = mixc([0.025, 0.028, 0.035], stone, 0.3);
  b.loft([{ y: -1.5, r: 15, col: mulc(dk, 0.7) }, { y: 0.8, r: 13.5, col: dk }, { y: 1.6, r: 11, col: mulc(dk, 1.3) }], { n: 16, flat: true, capTop: true });
  b.loft([{ y: 1.65, r: 8.6, col: dk, glow: mulc(g, 5) }, { y: 1.7, r: 9.3, col: dk, glow: mulc(g, 5) }], { n: 36, flat: false });
  for (let i = 0; i < 3; i++) {          // three leaning pylons
    const a = (i / 3) * TAU + 0.4, cx = Math.cos(a) * 11, cz = Math.sin(a) * 11;
    const m = new THREE.Matrix4().compose(new THREE.Vector3(cx, 0, cz), new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.sin(a) * 0.12, 0, -Math.cos(a) * 0.12)), new THREE.Vector3(1, 1, 1));
    b.place(m, () => b.loft([{ y: -1, r: 2.3, col: dk }, { y: 13, r: 1.2, col: mulc(dk, 1.3), glow: mulc(g, 0.4) }, { y: 15, r: 0.2, col: mulc(dk, 1.5), glow: glow }], { n: 5, flat: true, rot: i }));
  }
  // floating gyro ring (tilted) + inner orb
  const m = new THREE.Matrix4().compose(new THREE.Vector3(0, 19, 0), new THREE.Quaternion().setFromEuler(new THREE.Euler(1.15, 0.4, 0)), new THREE.Vector3(1, 1, 1));
  b.place(m, () => {
    tube(b, circlePath(0, 0, 0, 9.5, 40, 'xz'), new Array(41).fill(0.85), 6, dk, (i, k) => (k % 2 ? glow : mulc(g, 1.2)), { ea: 1, eb: 1 });
    tube(b, circlePath(0, 0, 0, 6.0, 32, 'xz'), new Array(33).fill(0.45), 5, dk, mulc(g, 6), {});
  });
  b.blob(0, 19, 0, 2.2, 1, { rough: 0.04, flat: false, col: () => dk, glow: () => mulc(g, 22) });
  b.halo(0, 19, 0, 34, mulc(g, 0.9), 0);
  b.halo(0, 1.8, 0, 48, mulc(g, 0.3), 0, true);
  // vertical light beam: additive cylinder, brighter at the base
  const bm = new MeshB(seed + 7), H = 760, rings = [];
  for (let i = 0; i <= 8; i++) { const t = i / 8, y = 8 + Math.pow(t, 1.6) * H, r = 2.2 + 5.5 * t; rings.push({ y, r, col: [0, 0, 0], glow: mulc(g, 5.5 * Math.pow(1 - t, 1.6) + 0.15) }); }
  bm.loft(rings, { n: 12, flat: false });
  return { b, beamB: bm, ext: 800, mat: { double: true, spec: 0.8, gloss: 60, pulse: 0.3, ao: 0.05, rim: 1.0 } };
}

function buildWreck(type, seed) {
  const b = new MeshB(seed), g = GLOW[type] === GLOW.lava ? [1, 0.4, 0.1] : [1.0, 0.45, 0.12];
  const hull = [0.46, 0.48, 0.52], hullD = [0.12, 0.12, 0.14], scorch = [0.03, 0.03, 0.03], blue = [0.15, 0.5, 1.0];
  // fuselage along +X: build vertical loft then lay it down
  const fus = new THREE.Matrix4().makeRotationZ(-Math.PI / 2);
  const tilt = new THREE.Matrix4().compose(new THREE.Vector3(0, 6, 0), new THREE.Quaternion().setFromEuler(new THREE.Euler(0.12, 0, -0.2)), new THREE.Vector3(1, 1, 1));
  b.place(tilt.clone(), () => {
    b.place(fus, () => {
      const rr = [], N = 11;
      for (let i = 0; i <= N; i++) {
        const t = i / N, y = -20 + 40 * t, prof = t < 0.15 ? 0.55 + t * 3 : t > 0.85 ? 1.0 - (t - 0.85) * 2.6 : 1.0 + 0.1 * Math.sin(t * 6);
        const torn = i === N;
        rr.push({ y, r: 3.5 * prof, sx: 1, sz: 0.82, col: torn ? scorch : mixc(hull, hullD, t > 0.7 ? (t - 0.7) * 2.5 : 0.05), colf: (k) => (k % 2 ? mixc(hull, hullD, 0.15 + t * 0.4) : mixc(hull, [0.7, 0.72, 0.78], 0.3)), glow: torn ? mulc(g, 5) : (i === N - 1 ? mulc(g, 1.4) : null), jit: torn ? 0.16 : 0.02 });
      }
      b.loft(rr, { n: 10, flat: true });
      b.loft([{ y: 20, r: 3.4, sz: 0.82, col: scorch, glow: mulc(g, 8) }, { y: 19.4, r: 2.2, sz: 0.82, col: scorch, glow: mulc(g, 3.4) }], { n: 10, flat: true });   // glowing tear rim + interior
    });
    // wings (one intact, one sheared) and tail fin
    for (const [side, len] of [[1, 13], [-1, 6.5]]) {
      const m = new THREE.Matrix4().compose(new THREE.Vector3(-2, -0.4, side * 4), new THREE.Quaternion().setFromEuler(new THREE.Euler(side * 0.1, -side * 0.32, side * 0.05)), new THREE.Vector3(1, 1, 1));
      b.place(m, () => b.loft([{ y: 0, r: 4.6, sz: 0.09, sx: 1.5, col: hull }, { y: len, r: 2.8, sz: 0.07, sx: 1.2, col: hullD, glow: side < 0 ? mulc(g, 2.2) : null }], { n: 4, rot: Math.PI / 4, flat: true, capTop: true }));
    }
    const mf = new THREE.Matrix4().compose(new THREE.Vector3(-15, 3.2, 0), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, 0.1)), new THREE.Vector3(1, 1, 1));
    b.place(mf, () => b.loft([{ y: 0, r: 2.4, sz: 0.1, col: hull }, { y: 8, r: 1.1, sz: 0.08, col: hullD }], { n: 4, rot: Math.PI / 4, flat: true, capTop: true }));
    // engines: two dim cylinders at the rear
    for (const side of [-1, 1]) {
      const m = new THREE.Matrix4().compose(new THREE.Vector3(-17.5, -0.4, side * 3.2), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, -Math.PI / 2)), new THREE.Vector3(1, 1, 1));
      b.place(m, () => b.loft([{ y: 0, r: 1.5, col: hullD }, { y: 4, r: 1.7, col: hull }, { y: 4.1, r: 1.1, col: scorch, glow: mulc(blue, 0.8) }], { n: 9, flat: true, capTop: { col: scorch, glow: mulc(blue, 1.4) } }));
    }
    b.blob(-15, 11.5, 0, 0.35, 0, { rough: 0.05, flat: false, col: () => [0.3, 0.02, 0.02], glow: () => [10, 0.4, 0.3], sway: 0 });      // blinking distress light (pulse)
  });
  // debris field + scorch + embers
  for (let i = 0; i < 12; i++) {
    const a = b.rnd() * TAU, d = 9 + b.rnd() * 22, r = 0.5 + b.rnd() * 1.4;
    b.blob(Math.cos(a) * d, r * 0.3, Math.sin(a) * d, r, 0, { rough: 0.35, sy: 0.55, floorY: -0.1, col: (nx, ny, nz, k) => mixc(hullD, hull, clamp(k - 0.8, 0, 1)) });
  }
  b.loft([{ y: 0.05, r: 6, col: scorch }, { y: 0.06, r: 22, col: [0.012, 0.012, 0.012], jit: 0.25 }], { n: 20, flat: true });
  for (let i = 0; i < 9; i++) { const a = b.rnd() * TAU, d = 8 + b.rnd() * 13; b.blob(Math.cos(a) * d, 0.2, Math.sin(a) * d, 0.35 + b.rnd() * 0.5, 0, { rough: 0.2, sy: 0.4, col: () => scorch, glow: () => mulc(g, 5 + b.rnd() * 4) }); }
  b.halo(9, 4.5, 0, 14, mulc(g, 0.9), 0);
  b.halo(0, 0.2, 0, 30, mulc(g, 0.22), 0, true);
  return { b, smoke: smokeGeo(34, 0, seed + 11), ember: smokeGeo(30, 1, seed + 13), ext: 120, mat: { double: true, spec: 0.5, gloss: 40, pulse: 0.35, ao: 0.4, rim: 0.4 } };
}

function buildArch(type, seed) {
  const b = new MeshB(seed), bands = STONE[type] || STONE.terran, W = 34 + b.rnd() * 14, H = 26 + b.rnd() * 12, N = 18, pts = [], rad = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N, a = Math.PI * t, x = -Math.cos(a) * W, y = Math.sin(a) * H - 4;
    pts.push([x + Math.sin(t * 7) * 0.7, y, Math.sin(t * 3.1) * 3]);
    rad.push(5.2 + 4.6 * Math.pow(Math.abs(Math.cos(a)), 2.2) + 0.7 * Math.sin(t * 9));
  }
  tube(b, pts, rad, 9, bands[0], null, { flat: true, jit: 0.14, ea: 1.15, eb: 0.85, colf: (i, k) => bands[(i + (k > 4 ? 1 : 0)) % bands.length] });
  for (const sx of [-1, 1]) for (let j = 0; j < 4; j++) b.blob(sx * (W + (b.rnd() - 0.5) * 12), 1.0 + j * 0.4, (b.rnd() - 0.5) * 12, 3 + b.rnd() * 4, 1, { rough: 0.38, sy: 0.7, floorY: -1.5, col: (nx, ny, nz, k) => mixc(bands[1 % bands.length], bands[0], clamp(k - 0.7, 0, 1)) });
  return { b, ext: 90, mat: { double: true, spec: 0.1, gloss: 20, ao: 0.5 } };
}

function buildRuins(type, seed) {
  const b = new MeshB(seed), st = STONE[type] || STONE.terran, stone = mixc(st[0], [0.34, 0.3, 0.25], 0.5), moss = [0.05, 0.12, 0.04], g = GLOW[type] || GLOW.terran;
  b.loft([{ y: -2, r: 29, col: mulc(stone, 0.6) }, { y: 0.5, r: 27, col: mulc(stone, 0.8), jit: 0.04 }, { y: 1.1, r: 24.5, col: stone }], { n: 12, flat: true, capTop: true });
  b.loft([{ y: 1.12, r: 15.4, col: stone, glow: mulc(g, 2.6) }, { y: 1.14, r: 16.4, col: stone, glow: mulc(g, 2.6) }], { n: 40, flat: false });   // faint ancient power ring
  const nC = 10;
  for (let i = 0; i < nC; i++) {
    const a = (i / nC) * TAU + b.rnd() * 0.05, R = 19.5, cx = Math.cos(a) * R, cz = Math.sin(a) * R, broken = b.rnd() < 0.45, h = broken ? 3 + b.rnd() * 6 : 11 + b.rnd() * 2.5;
    b.loft([
      { y: 0.8, r: 1.9, x: cx, z: cz, col: mixc(stone, moss, 0.25), lobe: [0.07, 8] },
      { y: h * 0.5, r: 1.55, x: cx, z: cz, col: stone, lobe: [0.07, 8] },
      { y: h, r: broken ? 1.35 : 1.7, x: cx, z: cz, col: mulc(stone, 1.1), lobe: [0.07, 8], jit: broken ? 0.18 : 0 },
    ], { n: 10, flat: true, capTop: true });
    if (!broken) b.loft([{ y: h, r: 2.4, x: cx, z: cz, col: mulc(stone, 0.9) }, { y: h + 1.0, r: 2.6, x: cx, z: cz, col: mulc(stone, 1.15) }], { n: 8, flat: true, capTop: true });
    if (broken) for (let k = 0; k < 3; k++) b.blob(cx + (b.rnd() - 0.5) * 7, 0.6, cz + (b.rnd() - 0.5) * 7, 0.7 + b.rnd() * 0.9, 0, { rough: 0.3, sy: 0.7, floorY: 0.3, col: () => mixc(stone, moss, b.rnd() * 0.3) });
  }
  // lintels between standing neighbours + a toppled column + a central pedestal
  for (let i = 0; i < nC; i += 2) {
    const a0 = (i / nC) * TAU, a1 = ((i + 1) / nC) * TAU, am = (a0 + a1) / 2, R = 19.5;
    if (b.rnd() < 0.55) slab(b, Math.cos(am) * R, Math.sin(am) * R, -am + Math.PI / 2, 8.6, 1.7, 1.5, mulc(stone, 1.05)), void 0;
  }
  const mt = new THREE.Matrix4().compose(new THREE.Vector3(-6, 1.4, 8), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0.6, Math.PI / 2)), new THREE.Vector3(1, 1, 1));
  b.place(mt, () => b.loft([{ y: -5, r: 1.8, col: stone, lobe: [0.07, 8] }, { y: 5, r: 1.6, col: mulc(stone, 1.1), lobe: [0.07, 8] }], { n: 10, flat: true, capTop: true, capBot: true }));
  b.loft([{ y: 0.9, r: 3.6, col: stone }, { y: 2.4, r: 2.9, col: mulc(stone, 1.1) }, { y: 2.6, r: 2.2, col: stone, glow: mulc(g, 3) }], { n: 8, flat: true, capTop: true });
  b.blob(0, 4.0, 0, 0.9, 0, { rough: 0.05, flat: false, col: () => stone, glow: () => mulc(g, 12) });
  b.halo(0, 4.1, 0, 12, mulc(g, 0.45), 0);
  return { b, ext: 70, mat: { double: true, spec: 0.1, gloss: 20, pulse: 0.2, ao: 0.5 } };
}

function buildSpires(type, seed) {
  const st = STONE[type] || STONE.terran;
  const r = SPECIES.spire(0, seed, { h: 38, bands: st.length >= 3 ? st : [...st, st[0]] });
  return { geo: r.geo, ext: 70, mat: { double: true, spec: type === 'lava' ? 0.5 : 0.08, gloss: 30, ao: 0.5 }, scaleMin: 2.4, scaleMax: 4.2 };
}

const BUILDERS = [buildMonolith, buildBeacon, buildWreck, buildArch, buildRuins, buildSpires];

// ================================================================ layer
export class LandmarkLayer {
  constructor(engine, sys) {
    this.engine = engine; this.sys = sys; this.type = sys.type;
    this.group = new THREE.Group(); this.group.name = 'surface-landmarks'; this.group.visible = false; sys.group.add(this.group);
    this.slots = new Array(TYPES.length).fill(null); this.built = 0;
    this.cells = new Map(); this.queue = []; this.active = false; this.lastKey = -1; this.dirty = false; this.hasAnchor = false; this.anchor = new THREE.Vector3(); this.lastBuild = -99;
    const R = sys.R; this.NC = Math.max(2, Math.round((Math.PI / 2) * R / CELL)); this.ca = (Math.PI / 2) / this.NC; this.cellM = this.ca * R;
    this.placed = [];     // for dev inspection: {type, local:[x,y,z]}
    this.weights = WEIGHTS[this.type] || WEIGHTS.terran;
    let wsum = 0; for (const w of this.weights) wsum += w; this.wsum = wsum;
  }

  _material(over, extent, variant) {
    return this.sys.makeMaterial({ shrink: 0, ...over }, LM_CFG, false, extent, null, variant);
  }
  _fxMaterial(fs, additive, extent) {
    const sys = this.sys, u = {
      ...this.engine.shared, ...sys.U, uFade: { value: new THREE.Vector2(LM_CFG.fade[0], LM_CFG.fade[1]) }, uSwayAmp: { value: 0 }, uSwaySpeed: { value: 1 }, uHue: { value: 0 }, uGlowMul: { value: 1 }, uPulse: { value: 0 },
      uExtent: { value: extent }, uClear: { value: new THREE.Vector4() }, uShrink: { value: 0 },
    };
    return new THREE.ShaderMaterial({ uniforms: u, vertexShader: SMOKE_VS, fragmentShader: fs, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending });
  }

  buildStep() {
    if (this.built >= TYPES.length) return false;
    const ti = this.built++, seed = (ihash(this.sys.seed, 0x1a4d, ti, 9) | 1) >>> 0;
    const r = BUILDERS[ti](this.type, seed);
    const cap = ti === 5 ? 160 : 48, array = new Float32Array(cap * 12);
    const ib = new THREE.InstancedInterleavedBuffer(array, 12, 1); ib.setUsage(THREE.DynamicDrawUsage);
    const aPos = new THREE.InterleavedBufferAttribute(ib, 4, 0), aQuat = new THREE.InterleavedBufferAttribute(ib, 4, 4), aData = new THREE.InterleavedBufferAttribute(ib, 4, 8);
    const rad = RANGE + 2000;
    const attach = (g) => { g.setAttribute('iPos', aPos); g.setAttribute('iQuat', aQuat); g.setAttribute('iData', aData); g.instanceCount = 0; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), rad); return g; };
    const slot = { ti, cap, array, ib, n: 0, meshes: [], geos: [] };
    const add = (geo, mat, order) => { attach(geo); const m = new THREE.Mesh(geo, mat); m.visible = false; m.renderOrder = order; this.group.add(m); slot.meshes.push(m); slot.geos.push(geo); };
    let fin = r.b ? r.b.finish() : { geo: r.geo, halo: null };
    add(fin.geo, this._material(r.mat, r.ext, 'solid'), 1);
    { // sun-cast ground shadow (one soft ellipse per landmark, long at low sun)
      let shH = 0, shR = 0; const pa = fin.geo.attributes.position.array;
      for (let i = 0; i < pa.length; i += 3) { shH = Math.max(shH, pa[i + 1]); shR = Math.max(shR, Math.hypot(pa[i], pa[i + 2])); }
      shR *= 0.62;
      if (shH > 6 && this.sys.shadows) {
        const sg = new THREE.InstancedBufferGeometry(); sg.setIndex([0, 1, 2, 0, 2, 3]);
        sg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(12), 3));
        sg.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([-1, -1, 1, -1, 1, 1, -1, 1]), 2));
        add(sg, this.sys.makeShadowMaterial({ shadowK: 0.62 }, LM_CFG, r.ext * 1.2 + shH, shR, shH, null, [3200, 6800]), 3);
      }
    }
    if (fin.halo) add(fin.halo, this._material(r.mat, r.ext, 'halo'), 5);
    if (r.beamB) add(r.beamB.build(), this._material({ ...r.mat, glow: 1 }, r.ext, 'beam'), 6);
    if (r.smoke) add(r.smoke, this._fxMaterial(smokeFS(ATMOS_GLSL), false, 40), 4);
    if (r.ember) add(r.ember, this._fxMaterial(EMBER_FS, true, 40), 6);
    slot.scaleMin = r.scaleMin || 0.9; slot.scaleMax = r.scaleMax || 1.25;
    this.slots[ti] = slot;
    return this.built < TYPES.length;
  }

  deactivate() {
    this.active = false; this.group.visible = false; this.hasAnchor = false; this.lastKey = -1; this.cells.clear(); this.queue.length = 0; this.dirty = false; this.placed.length = 0;
    for (const s of this.slots) if (s) { s.n = 0; for (const g of s.geos) g.instanceCount = 0; }
  }

  camKey(sys) {
    const c = sys.camLocal, il = 1 / sys.camR, x = c.x * il, y = c.y * il, z = c.z * il, ax = Math.abs(x), ay = Math.abs(y), az = Math.abs(z);
    const f = ax >= ay && ax >= az ? (x >= 0 ? 0 : 1) : ay >= az ? (y >= 0 ? 2 : 3) : (z >= 0 ? 4 : 5);
    faceAngles(f, x, y, z, _ang);
    return (f * this.NC + clamp(Math.floor((_ang.al + QPI) / this.ca), 0, this.NC - 1)) * this.NC + clamp(Math.floor((_ang.be + QPI) / this.ca), 0, this.NC - 1);
  }

  refresh(sys) {
    const c = sys.camLocal, r = sys.camR, ux = c.x / r, uy = c.y / r, uz = c.z / r, R = sys.R, NC = this.NC, ca = this.ca;
    const keep = RANGE + 2.2 * this.cellM, want = RANGE + 0.8 * this.cellM, ext = (want / R) * 1.5;
    for (const [k, lm] of this.cells) { const th = Math.acos(Math.min(1, lm.dx * ux + lm.dy * uy + lm.dz * uz)); if (th * R > keep) { this.cells.delete(k); this.dirty = true; } }
    for (let f = 0; f < 6; f++) {
      const n = FACE_N[f]; if (ux * n[0] + uy * n[1] + uz * n[2] < 0.3) continue;
      faceAngles(f, ux, uy, uz, _ang);
      const a0 = _ang.al - ext, a1 = _ang.al + ext, b0 = _ang.be - ext, b1 = _ang.be + ext;
      if (a1 < -QPI || a0 > QPI || b1 < -QPI || b0 > QPI) continue;
      const i0 = Math.max(0, Math.floor((a0 + QPI) / ca)), i1 = Math.min(NC - 1, Math.floor((a1 + QPI) / ca)), j0 = Math.max(0, Math.floor((b0 + QPI) / ca)), j1 = Math.min(NC - 1, Math.floor((b1 + QPI) / ca));
      for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
        const key = (f * NC + i) * NC + j; if (this.cells.has(key)) continue;
        faceDir(f, -QPI + (i + 0.5) * ca, -QPI + (j + 0.5) * ca, _d);
        const th = Math.acos(Math.min(1, _d.x * ux + _d.y * uy + _d.z * uz)); if (th * R > want) continue;
        const lm = { key, f, i, j, state: 0, items: null, dx: _d.x, dy: _d.y, dz: _d.z, dist: th * R };
        this.cells.set(key, lm); this.queue.push(lm);
      }
    }
    this.queue = this.queue.filter((q) => this.cells.get(q.key) === q); this.queue.sort((p, q) => p.dist - q.dist);
  }

  /** decide + place one cell's landmark (terrain sampled here) */
  resolve(lm) {
    const sys = this.sys, tr = sys.terrain, R = sys.R, NC = this.NC, ca = this.ca;
    let s = ihash(sys.seed ^ 0x51ab, lm.f, lm.i, lm.j) || 1;
    s = xs32(s); const u0 = s / 4294967296; s = xs32(s); const ut = s / 4294967296;
    lm.state = 2;
    if (u0 > P_LM) return;
    let acc = 0, ti = 0; const tw = ut * this.wsum; for (let k = 0; k < this.weights.length; k++) { acc += this.weights[k]; if (tw < acc) { ti = k; break; } ti = k; }
    for (let att = 0; att < 3; att++) {
      s = xs32(s); const jx = s / 4294967296; s = xs32(s); const jy = s / 4294967296;
      const al = -QPI + (lm.i + 0.15 + 0.7 * jx) * ca, be = -QPI + (lm.j + 0.15 + 0.7 * jy) * ca;
      faceDir(lm.f, al, be, _d);
      const h = tr.height(_d.x, _d.y, _d.z);
      if (h < sys.sea + 3) continue;
      const bi = tr.biome(_d.x, _d.y, _d.z, h), id = bi.id | 0;
      if (id <= 1 || id === 14 || (bi.slope || 0) > 0.1) continue;
      // surface normal from two extra samples
      const dd = ca * 0.004;
      faceDir(lm.f, al + dd, be, _dA); faceDir(lm.f, al, be + dd, _dB);
      const hA = tr.height(_dA.x, _dA.y, _dA.z), hB = tr.height(_dB.x, _dB.y, _dB.z), r0 = R + h, rA = R + hA, rB = R + hB;
      const ax = _dA.x * rA - _d.x * r0, ay = _dA.y * rA - _d.y * r0, az = _dA.z * rA - _d.z * r0, bx = _dB.x * rB - _d.x * r0, by = _dB.y * rB - _d.y * r0, bz = _dB.z * rB - _d.z * r0;
      let nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx; const nl = 1 / Math.sqrt(nx * nx + ny * ny + nz * nz); nx *= nl; ny *= nl; nz *= nl;
      const tiltK = ti === 2 ? 1.0 : ti === 4 ? 0.6 : 0.35;
      let ux = _d.x + (nx - _d.x) * tiltK, uy = _d.y + (ny - _d.y) * tiltK, uz = _d.z + (nz - _d.z) * tiltK; const ul = 1 / Math.sqrt(ux * ux + uy * uy + uz * uz); ux *= ul; uy *= ul; uz *= ul;
      s = xs32(s); const yaw = (s / 4294967296) * TAU; s = xs32(s); const us = s / 4294967296; s = xs32(s); const uh = s / 4294967296;
      const sink = ti === 2 ? 1.2 : 0.6, slot = ti, sl = this.slots[slot];
      const items = [];
      // tangent basis at the landmark (extra instances are offset on the tangent plane)
      let t1x = 0, t1y = 1, t1z = 0; if (Math.abs(_d.y) > 0.95) { t1x = 1; t1y = 0; }
      let t2x = _d.y * t1z - _d.z * t1y, t2y = _d.z * t1x - _d.x * t1z, t2z = _d.x * t1y - _d.y * t1x; const t2l = 1 / Math.hypot(t2x, t2y, t2z); t2x *= t2l; t2y *= t2l; t2z *= t2l;
      t1x = t2y * _d.z - t2z * _d.y; t1y = t2z * _d.x - t2x * _d.z; t1z = t2x * _d.y - t2y * _d.x;
      const add = (dxm, dzm, sc, yw) => {
        const rr = R + h - sink - (dxm !== 0 || dzm !== 0 ? 3 : 0);
        const px = _d.x * rr + t1x * dxm + t2x * dzm, py = _d.y * rr + t1y * dxm + t2y * dzm, pz = _d.z * rr + t1z * dxm + t2z * dzm;
        const q = [0, 0, 0, 1]; alignQuat(ux, uy, uz, yw, q, 0);
        items.push({ slot, x: px, y: py, z: pz, sc, q, seed: uh, hue: uh, gust: 0, tone: us });
      };
      const sc0 = sl ? sl.scaleMin + (sl.scaleMax - sl.scaleMin) * us : 1;
      add(0, 0, sc0, yaw);
      if (ti === 5) { for (let k = 0; k < 3; k++) { s = xs32(s); const a = (s / 4294967296) * TAU; s = xs32(s); const d = 30 + (s / 4294967296) * 40; s = xs32(s); add(Math.cos(a) * d, Math.sin(a) * d, sl.scaleMin * (0.45 + 0.8 * (s / 4294967296)), a * 3); } }
      lm.items = items; lm.state = 1; lm.type = ti; lm.cx = _d.x * (R + h); lm.cy = _d.y * (R + h); lm.cz = _d.z * (R + h); lm.cr = CLEAR_R[ti];
      for (const rg of sys.rings) rg.dirty = true;
      this.placed.push({ type: TYPES[ti], local: [_d.x * (R + h), _d.y * (R + h), _d.z * (R + h)], key: lm.key });
      this.dirty = true;
      return;
    }
  }

  update(sys) {
    const want = sys.groundAlt < ACTIVE_ALT * (this.active ? 1.15 : 1.0);
    if (sys.groundAlt < BUILD_ALT && this.built < TYPES.length) this.buildStep();
    if (!want || this.built < TYPES.length) { if (this.active) this.deactivate(); return; }
    if (!this.active) { this.active = true; this.lastKey = -1; }
    const key = this.camKey(sys);
    if (key !== this.lastKey) { this.lastKey = key; this.refresh(sys); }
    for (let n = 0; n < 2 && this.queue.length; n++) { const lm = this.queue.shift(); if (this.cells.get(lm.key) === lm && lm.state === 0) this.resolve(lm); }
    this.maybeRebuild(sys);
  }

  maybeRebuild(sys) {
    if (!this.dirty) return;
    const idle = this.queue.length === 0;
    if (!idle && sys.frameNo - this.lastBuild < 6) return;
    this.lastBuild = sys.frameNo; this.dirty = false;
    const c = sys.camLocal; this.anchor.copy(c);
    for (const s of this.slots) if (s) s.n = 0;
    for (const lm of this.cells.values()) {
      if (lm.state !== 1) continue;
      for (const it of lm.items) {
        const sl = this.slots[it.slot]; if (!sl || sl.n >= sl.cap) continue;
        const o = sl.n++ * 12, a = sl.array;
        a[o] = it.x - c.x; a[o + 1] = it.y - c.y; a[o + 2] = it.z - c.z; a[o + 3] = it.sc;
        a[o + 4] = it.q[0]; a[o + 5] = it.q[1]; a[o + 6] = it.q[2]; a[o + 7] = it.q[3];
        a[o + 8] = it.seed; a[o + 9] = it.hue; a[o + 10] = it.gust; a[o + 11] = it.tone;
      }
    }
    for (const s of this.slots) {
      if (!s) continue;
      for (const g of s.geos) g.instanceCount = s.n;
      for (const m of s.meshes) m.visible = s.n > 0;
      s.ib.clearUpdateRanges(); if (s.n > 0) s.ib.addUpdateRange(0, s.n * 12); s.ib.needsUpdate = true;
    }
    this.hasAnchor = true;
  }

  /** nearest loaded landmark to a universe position (type = null for any): { type, local:[x,y,z], univ:Vector3, dist } or null. For showcase / autopilot scripting. */
  nearest(posUniv, type = null) {
    const body = this.sys.body, lp = _v.copy(posUniv).sub(body.centerUniv).applyQuaternion(_q.copy(body.quat || IDENT).invert());
    let best = null, bd = Infinity;
    for (const lm of this.cells.values()) {
      if (lm.state !== 1 || (type && TYPES[lm.type] !== type)) continue;
      const dx = lm.cx - lp.x, dy = lm.cy - lp.y, dz = lm.cz - lp.z, d2 = dx * dx + dy * dy + dz * dz;
      if (d2 < bd) { bd = d2; best = lm; }
    }
    if (!best) return null;
    const univ = new THREE.Vector3(best.cx, best.cy, best.cz).applyQuaternion(body.quat || IDENT).add(body.centerUniv);
    return { type: TYPES[best.type], local: [best.cx, best.cy, best.cz], univ, dist: Math.sqrt(bd) };
  }

  /** landmarks within `range` metres of planet-local point c, as anchor-relative spheres {x,y,z,r2} (flora inside is not drawn) */
  clearNear(c, range) {
    const out = [];
    for (const lm of this.cells.values()) {
      if (lm.state !== 1) continue;
      const dx = lm.cx - c.x, dy = lm.cy - c.y, dz = lm.cz - c.z, lim = range + lm.cr;
      if (dx * dx + dy * dy + dz * dz < lim * lim) out.push({ x: dx, y: dy, z: dz, r2: lm.cr * lm.cr });
    }
    return out;
  }

  pending() { return (this.active ? this.queue.length + (this.dirty ? 1 : 0) : 0) + (this.sys.groundAlt < BUILD_ALT ? TYPES.length - this.built : 0); }

  sync(engine, sys) {
    const vis = this.active && this.hasAnchor;
    this.group.visible = vis;
    if (!vis) return;
    _v.copy(this.anchor).applyQuaternion(sys.body.quat || IDENT).add(sys.body.centerUniv);
    engine.rel(_v, this.group.position);
    this.group.quaternion.copy(sys.body.quat || IDENT);
  }

  dispose() {
    for (const s of this.slots) if (s) { for (const g of s.geos) g.dispose(); for (const m of s.meshes) m.material.dispose(); }
    this.sys.group.remove(this.group);
  }
}
