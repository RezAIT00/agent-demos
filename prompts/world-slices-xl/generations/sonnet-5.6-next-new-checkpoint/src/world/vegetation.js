// Tree, palm, shrub and tuft species, each with near / mid / far levels of detail.
import * as THREE from 'three';
import { Geo, M } from './geo.js';
import { LEAF } from './leaves.js';
import { foliageMaterial } from '../render/foliage.js';
import { fadeRange } from './instances.js';
import { rng, TAU, lerp, clamp } from '../lib/math.js';

const PAD = 0.008;
const atlasUV = (tile, u, v) => [((tile % 4) + PAD + u * (1 - 2 * PAD)) / 4, (Math.floor(tile / 4) + PAD + v * (1 - 2 * PAD)) / 4];

const _n = new THREE.Vector3();
// one textured quad; c = centre, R/U = half extents, nc = crown centre used to puff the normals
function card(g, tile, c, R, U, nc, ao, shade = 1, lift = 0.35) {
  g.style({ c: [shade, shade, shade], m: M.FOLIAGE, p: ao, w: g.windAmp ?? 0.5 });
  const corners = [[-1, -1, 0, 1], [1, -1, 1, 1], [1, 1, 1, 0], [-1, 1, 0, 0]];
  const ids = corners.map(([a, b, u, v]) => {
    const x = c[0] + R[0] * a + U[0] * b, y = c[1] + R[1] * a + U[1] * b, z = c[2] + R[2] * a + U[2] * b;
    if (nc) _n.set(x - nc[0], (y - nc[1]) * 1.25, z - nc[2]).normalize();
    else _n.set(R[1] * U[2] - R[2] * U[1], R[2] * U[0] - R[0] * U[2], R[0] * U[1] - R[1] * U[0]).normalize();
    _n.y += lift;
    _n.normalize();
    const uv = atlasUV(tile, u, v);
    return g.vert(x, y, z, _n.x, _n.y, _n.z, uv[0], uv[1]);
  });
  g.idx.push(ids[0], ids[1], ids[2], ids[0], ids[2], ids[3]);
}

// scatter randomly oriented leaf cards through an ellipsoid
function crown(g, r, tile, cc, rx, ry, rz, count, size, { flat = 0, nc = cc, inner = 0.45, aspect = 1 } = {}) {
  for (let i = 0; i < count; i++) {
    // even coverage: golden-spiral directions with jittered radius
    const t = (i + 0.5) / count, phi = Math.acos(1 - 2 * t), th = i * 2.39996 + r() * 0.8;
    const rad = lerp(inner, 1, Math.pow(r(), 0.45));
    const dx = Math.sin(phi) * Math.cos(th), dy = Math.cos(phi), dz = Math.sin(phi) * Math.sin(th);
    const c = [cc[0] + dx * rx * rad, cc[1] + dy * ry * rad, cc[2] + dz * rz * rad];
    const s = size * r.range(0.75, 1.25);
    const face = new THREE.Vector3(dx + r.range(-0.7, 0.7), dy * (1 - flat) + flat * 2.2 + r.range(-0.5, 0.9), dz + r.range(-0.7, 0.7)).normalize();
    const R = new THREE.Vector3(r.range(-1, 1), r.range(-0.4, 0.4), r.range(-1, 1)).cross(face).normalize().multiplyScalar(s / 2);
    const U = new THREE.Vector3().crossVectors(face, R).normalize().multiplyScalar((s / 2) * aspect);
    const ao = clamp(0.18 + 0.82 * Math.pow(rad, 1.6) + dy * 0.12, 0.12, 1);
    card(g, tile, c, [R.x, R.y, R.z], [U.x, U.y, U.z], nc, ao, r.range(0.82, 1.0));
  }
}

const BARK = [0.12, 0.082, 0.052];
function bark(g, color = BARK, ring = 0, wind = 0.0) {
  g.style({ c: color, m: M.BARK, p: ring, w: wind });
}

function limb(g, a, b, r0, r1, sides = 5, bend = 0) {
  const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + bend, (a[2] + b[2]) / 2];
  g.tube([a, mid, b], [r0, (r0 + r1) / 2, r1], sides, { caps: false });
}

// low-poly solid crown for the distance
function blob(g, color, c, rx, ry, rz, r, detail = 0) {
  const ico = new THREE.IcosahedronGeometry(1, detail);
  const p = ico.attributes.position;
  g.style({ c: color, m: M.PLAIN, p: 0.9, w: 0 });
  const base = g.count;
  const k = r() * 10;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const bump = 0.82 + 0.36 * Math.abs(Math.sin(x * 4.1 + k) * Math.cos(z * 3.7 - k) + Math.sin(y * 5.3 + k) * 0.4);
    _n.set(x / rx, y / ry, z / rz).normalize();
    g.vert(c[0] + x * rx * bump, c[1] + y * ry * bump, c[2] + z * rz * bump, _n.x, _n.y, _n.z);
  }
  for (let i = 0; i < p.count; i += 3) g.idx.push(base + i, base + i + 1, base + i + 2);
}

function cone(g, color, y0, y1, radius, sides, r) {
  g.style({ c: color, m: M.PLAIN, p: 0.9 });
  const base = g.count;
  const tip = g.vert(0, y1, 0, 0, 1, 0);
  for (let i = 0; i <= sides; i++) {
    const a = (i / sides) * TAU, rr = radius * (i % 2 ? 0.8 : 1.15);
    const x = Math.cos(a) * rr, z = Math.sin(a) * rr;
    _n.set(x, radius * 0.5, z).normalize();
    g.vert(x, y0 + (r ? r.range(-0.3, 0.3) : 0), z, _n.x, _n.y, _n.z);
  }
  for (let i = 0; i < sides; i++) g.idx.push(tip, base + 2 + i, base + 1 + i);
}

// sway grows with height above the root
function windByHeight(g, h, amp, from = 0.25) {
  for (let i = 0; i < g.count; i++) {
    const y = g.pos[i * 3 + 1];
    const t = clamp((y / h - from) / (1 - from), 0, 1.3);
    g.mat[i * 4 + 3] = clamp(Math.pow(t, 1.4) * amp, 0, 1);
  }
}

// ---- species ----------------------------------------------------------------
function broadleaf(seed, level, { h, cr, tile, far, trunkR = 0.26, flatten = 0.82, barkCol = BARK, n = [64, 17] }) {
  const g = new Geo(), r = rng(seed);
  const cy = h - cr * flatten;
  if (level < 2) {
    bark(g, barkCol);
    g.tube([[0, -0.4, 0], [r.range(-0.2, 0.2), cy * 0.55, r.range(-0.2, 0.2)], [0, cy, 0]], [trunkR * 1.25, trunkR * 0.85, trunkR * 0.45], level ? 4 : 7, { caps: false });
    if (level === 0) {
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * TAU + r.range(-0.4, 0.4);
        const y0 = cy * r.range(0.55, 0.85);
        limb(g, [0, y0, 0], [Math.cos(a) * cr * 0.7, cy + r.range(-0.2, 0.7) * cr * 0.5, Math.sin(a) * cr * 0.7], trunkR * 0.42, 0.03, 4, 0.2);
      }
    }
    crown(g, r, tile, [0, cy, 0], cr, cr * flatten, cr, n[level], level ? cr * 0.95 : cr * 0.56);
    if (level === 0) crown(g, r, tile, [0, cy + cr * 0.1, 0], cr * 0.55, cr * 0.5, cr * 0.55, 10, cr * 0.6, { inner: 0.1 });
    windByHeight(g, h, 0.42, 0.35);
  } else {
    blob(g, far, [0, cy, 0], cr * 0.98, cr * flatten, cr * 0.98, r);
  }
  return g;
}

function cherry(seed, level) {
  const g = new Geo(), r = rng(seed);
  const h = 6.6, cr = 3.9;
  const far = [0.72, 0.40, 0.46];
  if (level < 2) {
    bark(g, [0.065, 0.040, 0.034], 0);
    g.tube([[0, -0.3, 0], [0.15, 1.3, 0.05], [-0.05, 2.1, 0]], [0.36, 0.27, 0.22], level ? 4 : 8, { caps: false });
    const tips = [];
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU + r.range(-0.3, 0.3), d = r.range(0.55, 0.9) * cr, y = r.range(3.5, 5.2);
      const p = [Math.cos(a) * d, y, Math.sin(a) * d];
      limb(g, [0, 1.9, 0], p, 0.15, 0.03, level ? 3 : 5, 0.55);
      tips.push(p);
    }
    if (level === 0) {
      for (const p of tips) crown(g, r, LEAF.BLOSSOM, p, 1.5, 1.05, 1.5, 11, 1.35, { nc: [0, 4, 0], inner: 0.2 });
      crown(g, r, LEAF.BLOSSOM, [0, 5.0, 0], cr * 0.75, 1.5, cr * 0.75, 26, 1.7);
    } else {
      crown(g, r, LEAF.BLOSSOM, [0, 4.6, 0], cr, 1.9, cr, 18, 3.0);
    }
    windByHeight(g, h, 0.3, 0.4);
  } else {
    blob(g, far, [0, 4.5, 0], cr, 2.1, cr, r);
  }
  return g;
}

function conifer(seed, level, { h, rad, tile = LEAF.CONIFER, far, bare = 0.2 }) {
  const g = new Geo(), r = rng(seed);
  if (level < 2) {
    bark(g, [0.10, 0.060, 0.042]);
    g.tube([[0, -0.4, 0], [0, h * 0.5, 0], [0, h * 0.96, 0]], [rad * 0.12, rad * 0.075, 0.03], level ? 4 : 6, { caps: false });
    const tiers = level ? 5 : 13, per = level ? 4 : 7;
    for (let i = 0; i < tiers; i++) {
      const t = i / (tiers - 1);
      const y = lerp(h * bare + 0.6, h * 0.92, t), rr = lerp(rad, rad * 0.2, Math.pow(t, 0.85)) * r.range(0.85, 1.12);
      const a0 = r() * TAU;
      for (let k = 0; k < per; k++) {
        const a = a0 + (k / per) * TAU;
        const dx = Math.cos(a), dz = Math.sin(a);
        const s = rr * (level ? 1.75 : 1.32) + 0.25;
        // a drooping sprig: half extent along the branch and across it
        card(g, tile, [dx * rr * 0.5, y - rr * 0.14, dz * rr * 0.5], [-dz * s * 0.6, 0, dx * s * 0.6], [dx * s * 0.62, -s * 0.34, dz * s * 0.62], [0, y - rr, 0], clamp(0.35 + t * 0.55 + r() * 0.15, 0, 1), r.range(0.82, 1), 0.5);
      }
    }
    // dense core so the crown never reads as a bare pole
    for (let i = 0; i < (level ? 3 : 7); i++) {
      const t = i / (level ? 3 : 7), y = lerp(h * bare + 1, h * 0.93, t), w = lerp(rad * 0.62, rad * 0.18, t), a = i * 1.9;
      card(g, tile, [0, y, 0], [Math.cos(a) * w, 0, Math.sin(a) * w], [0, h * 0.085, 0], [0, y - 1, 0], 0.4, 0.9);
    }
    card(g, tile, [0, h * 0.94, 0], [rad * 0.22, 0, 0], [0, h * 0.08, 0], null, 1, 1);
    card(g, tile, [0, h * 0.94, 0], [0, 0, rad * 0.22], [0, h * 0.08, 0], null, 1, 1);
    windByHeight(g, h, 0.28, 0.3);
  } else {
    cone(g, far, h * bare, h, rad * 0.92, 8, r);
  }
  return g;
}

function cypress(seed, level) {
  const g = new Geo(), r = rng(seed);
  const h = 9, far = [0.018, 0.052, 0.028];
  if (level < 2) {
    bark(g);
    g.cylinder(0, -0.2, 0, 0.16, 0.1, 1.2, 5, false);
    const n = level ? 12 : 56;
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n;
      const y = 0.8 + t * (h - 1.2);
      const rr = 0.95 * Math.sin(Math.PI * clamp(0.14 + t * 0.8, 0, 1)) + 0.05;
      const a = i * 2.39996;
      const s = level ? 2.1 : 1.05;
      card(g, LEAF.CONIFER, [Math.cos(a) * rr * 0.5, y, Math.sin(a) * rr * 0.5], [-Math.sin(a) * s * rr * 0.7, 0, Math.cos(a) * s * rr * 0.7], [Math.cos(a) * 0.18, s * 0.5, Math.sin(a) * 0.18], [0, y - 1, 0], 0.4 + 0.6 * r(), r.range(0.8, 1), 0.2);
    }
    windByHeight(g, h, 0.25, 0.3);
  } else {
    blob(g, far, [0, h * 0.52, 0], 0.85, h * 0.5, 0.85, r);
  }
  return g;
}

// curved pinnate frond built as a strip with the palm tile
function frond(g, base, az, len, wid, lift, droop, segs, shade) {
  const dx = Math.cos(az), dz = Math.sin(az);
  const sx = -dz, sz = dx;
  g.style({ c: [shade, shade, shade], m: M.FOLIAGE, p: 0.8, w: 0.5 });
  const ids = [];
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const out = len * t * (1 - 0.12 * t);
    const y = base[1] + len * (lift * t - droop * t * t);
    const cx = base[0] + dx * out, cz = base[2] + dz * out;
    const w = wid * (i === segs ? 0.35 : 1) * 0.5;
    const fold = wid * 0.16;
    const row = [];
    for (let k = -1; k <= 1; k++) {
      const uv = atlasUV(LEAF.PALM, (k + 1) / 2, 1 - t);
      _n.set(dx * 0.3 - sx * k * 0.4, 1, dz * 0.3 - sz * k * 0.4).normalize();
      row.push(g.vert(cx + sx * w * k, y - Math.abs(k) * fold, cz + sz * w * k, _n.x, _n.y, _n.z, uv[0], uv[1]));
    }
    ids.push(row);
  }
  for (let i = 0; i < segs; i++) {
    for (let k = 0; k < 2; k++) g.idx.push(ids[i][k], ids[i][k + 1], ids[i + 1][k + 1], ids[i][k], ids[i + 1][k + 1], ids[i + 1][k]);
  }
}

function palm(seed, level, { h, lean = 0.6, trunkR = 0.28, fronds = 17, len = 4.4, dates = true, col = [0.155, 0.105, 0.062] }) {
  const g = new Geo(), r = rng(seed);
  const far = [0.085, 0.135, 0.036];
  const top = [lean, h, 0];
  const trunk = [];
  for (let i = 0; i <= 6; i++) {
    const t = i / 6;
    trunk.push([lean * t * t, h * t - (i ? 0 : 0.4), 0]);
  }
  if (level < 2) {
    bark(g, col, 1);
    g.tube(level ? [trunk[0], trunk[3], trunk[6]] : trunk, level ? [trunkR * 1.2, trunkR * 0.9, trunkR * 0.8] : trunk.map((_, i) => trunkR * (i === 0 ? 1.5 : 1 - i * 0.035)), level ? 5 : 9, { caps: false });
    if (level === 0) {
      bark(g, [0.19, 0.12, 0.05], 0);
      g.sphere(top[0], top[1] - 0.1, top[2], trunkR * 1.7, trunkR * 2.1, trunkR * 1.7, 8, 5);
      if (dates) {
        g.style({ c: [0.35, 0.13, 0.015], m: M.PLAIN, p: 0.6 });
        for (let i = 0; i < 5; i++) {
          const a = (i / 5) * TAU + 0.4;
          g.sphere(top[0] + Math.cos(a) * 0.55, top[1] - 0.7, Math.sin(a) * 0.55, 0.22, 0.48, 0.22, 7, 4);
        }
      }
    }
    const n = level ? 9 : fronds;
    for (let i = 0; i < n; i++) {
      const az = i * 2.39996 + r() * 0.5;
      const tier = i / n;
      const lift = lerp(1.15, 0.05, tier) + r.range(-0.1, 0.15);
      frond(g, top, az, len * r.range(0.82, 1.12), len * (level ? 0.52 : 0.4), lift, lerp(1.0, 0.75, tier), level ? 3 : 6, r.range(0.78, 1));
    }
    windByHeight(g, h + 2, 0.55, 0.55);
  } else {
    bark(g, col);
    g.tube([[0, 0, 0], [lean, h, 0]], [trunkR, trunkR * 0.8], 3, { caps: false });
    g.style({ c: far, m: M.PLAIN, p: 0.9 });
    for (let i = 0; i < 7; i++) {
      const az = (i / 7) * TAU + r();
      const dx = Math.cos(az), dz = Math.sin(az), sx = -dz * 0.65, sz = dx * 0.65;
      const mid = [lean + dx * len * 0.55, h + 0.55, dz * len * 0.55];
      const tip = [lean + dx * len * 0.92, h - 0.8, dz * len * 0.92];
      g.triangle([lean, h, 0], [mid[0] + sx, mid[1], mid[2] + sz], [mid[0] - sx, mid[1], mid[2] - sz]);
      g.triangle([mid[0] + sx, mid[1], mid[2] + sz], tip, [mid[0] - sx, mid[1], mid[2] - sz]);
    }
  }
  return g;
}

function acacia(seed, level) {
  const g = new Geo(), r = rng(seed);
  const h = 7.2, cr = 5.6;
  const far = [0.085, 0.105, 0.034];
  if (level < 2) {
    bark(g, [0.10, 0.072, 0.05]);
    g.tube([[0, -0.3, 0], [0.25, 1.4, 0.1], [0.1, 2.5, -0.1]], [0.42, 0.3, 0.26], level ? 4 : 8, { caps: false });
    const nb = 5;
    for (let i = 0; i < nb; i++) {
      const a = (i / nb) * TAU + r.range(-0.4, 0.4), d = r.range(0.45, 0.85) * cr;
      const p = [Math.cos(a) * d, h - r.range(0.7, 1.4), Math.sin(a) * d];
      bark(g, [0.10, 0.072, 0.05]);
      g.tube([[0.1, 2.4, 0], [p[0] * 0.45, 4.4, p[2] * 0.45], p], [0.2, 0.12, 0.04], level ? 3 : 5, { caps: false });
      if (level === 0) {
        limb(g, [p[0] * 0.45, 4.4, p[2] * 0.45], [p[0] * 0.2 - p[2] * 0.5, h - 0.7, p[2] * 0.2 + p[0] * 0.5], 0.07, 0.02, 4, 0.2);
        crown(g, r, LEAF.ACACIA, [p[0], p[1] + 0.45, p[2]], 2.3, 0.55, 2.3, 12, 2.1, { flat: 0.85, nc: [0, h - 4, 0], inner: 0.15 });
      }
    }
    crown(g, r, LEAF.ACACIA, [0, h - 0.35, 0], cr * (level ? 0.92 : 0.8), 0.65, cr * (level ? 0.92 : 0.8), level ? 20 : 34, level ? 3.9 : 2.6, { flat: 0.9, nc: [0, h - 5, 0], inner: 0.2 });
    // upright sprays so the canopy keeps its depth when seen edge on
    if (level === 0) crown(g, r, LEAF.ACACIA, [0, h - 0.4, 0], cr * 0.82, 0.4, cr * 0.82, 26, 1.3, { flat: 0.05, nc: [0, h - 5, 0], inner: 0.35 });
    windByHeight(g, h, 0.18, 0.55);
  } else {
    blob(g, far, [0, h - 0.5, 0], cr, 1.05, cr, r);
    bark(g, [0.10, 0.072, 0.05]);
    g.cylinder(0, 0, 0, 0.35, 0.2, h - 1, 3, false);
  }
  return g;
}

function eucalyptus(seed, level) {
  const g = new Geo(), r = rng(seed);
  const h = 15, far = [0.088, 0.125, 0.076];
  const pale = [0.38, 0.30, 0.22];
  const clumps = [];
  for (let i = 0; i < 7; i++) {
    const a = i * 2.2 + r(), d = r.range(1.2, 3.6);
    clumps.push([Math.cos(a) * d, r.range(8.5, 13.6), Math.sin(a) * d]);
  }
  clumps.push([0, 14, 0]);
  if (level < 2) {
    bark(g, pale);
    g.tube([[0, -0.4, 0], [0.2, 6, 0], [-0.1, 11, 0.1], [0, 13.6, 0]], [0.36, 0.25, 0.12, 0.03], level ? 4 : 8, { caps: false });
    for (const p of clumps) {
      bark(g, pale);
      limb(g, [0, p[1] - r.range(2.5, 4), 0], p, 0.12, 0.025, level ? 3 : 5, 0.7);
      crown(g, r, LEAF.EUCALYPT, p, 1.9, 1.6, 1.9, level ? 3 : 10, level ? 2.9 : 1.7, { nc: [0, 10, 0], inner: 0.2 });
    }
    windByHeight(g, h, 0.4, 0.45);
  } else {
    bark(g, pale);
    g.cylinder(0, 0, 0, 0.3, 0.12, 11, 3, false);
    for (const p of clumps.slice(0, 5)) blob(g, far, p, 2.0, 1.7, 2.0, r);
  }
  return g;
}

function juniper(seed, level, { h = 3.6, tile = LEAF.JUNIPER, far = [0.042, 0.072, 0.036] } = {}) {
  const g = new Geo(), r = rng(seed);
  if (level < 2) {
    bark(g, [0.13, 0.09, 0.066]);
    g.tube([[0, -0.3, 0], [0.3, h * 0.28, 0.1], [-0.1, h * 0.55, -0.15]], [0.24, 0.16, 0.08], level ? 4 : 6, { caps: false });
    const spots = [[0, h * 0.66, 0], [0.8, h * 0.48, 0.3], [-0.7, h * 0.44, -0.4], [0.1, h * 0.82, -0.1], [-0.3, h * 0.4, 0.8]];
    for (const p of spots) {
      if (level === 0) { bark(g, [0.13, 0.09, 0.066]); limb(g, [0, h * 0.3, 0], p, 0.09, 0.02, 4); }
      crown(g, r, tile, p, h * 0.27, h * 0.22, h * 0.27, level ? 2 : 9, h * (level ? 0.5 : 0.3), { nc: [0, h * 0.4, 0], inner: 0.15 });
    }
    windByHeight(g, h, 0.12);
  } else {
    blob(g, far, [0, h * 0.55, 0], h * 0.42, h * 0.45, h * 0.42, r);
  }
  return g;
}

function emergent(seed, level) {
  const g = new Geo(), r = rng(seed);
  const h = 23, far = [0.036, 0.10, 0.026];
  const spots = [[0, 20.5, 0], [4, 18.5, 1], [-3.6, 19, -2], [0.5, 18, 4], [-1, 19.5, -4]];
  if (level < 2) {
    bark(g, [0.22, 0.17, 0.12]);
    g.tube([[0, -0.5, 0], [0.2, 9, 0.1], [0, 17, 0]], [0.6, 0.4, 0.25], level ? 4 : 8, { caps: false });
    if (level === 0) for (let i = 0; i < 4; i++) { const a = i * 1.7; g.tube([[0, 2.2, 0], [Math.cos(a) * 1.5, -0.2, Math.sin(a) * 1.5]], [0.2, 0.08], 4, { caps: false }); }
    for (const p of spots) {
      bark(g, [0.22, 0.17, 0.12]);
      limb(g, [0, 15, 0], p, 0.2, 0.05, level ? 3 : 5);
      crown(g, r, LEAF.TROPIC, p, 3.4, 2.2, 3.4, level ? 6 : 22, level ? 3.9 : 2.2, { nc: [0, 17, 0], inner: 0.35 });
    }
    windByHeight(g, h, 0.35, 0.6);
  } else {
    bark(g, [0.22, 0.17, 0.12]);
    g.cylinder(0, 0, 0, 0.5, 0.25, 17, 3, false);
    blob(g, far, [0, 20, 0], 6.2, 3.2, 6.2, r, 0);
  }
  return g;
}

function bamboo(seed, level) {
  const g = new Geo(), r = rng(seed);
  const far = [0.16, 0.24, 0.055];
  const stems = [];
  for (let i = 0; i < 9; i++) {
    const a = r() * TAU, d = Math.sqrt(r()) * 1.7;
    stems.push([Math.cos(a) * d, Math.sin(a) * d, r.range(9.5, 14.5), r.range(-0.7, 0.7), r.range(-0.7, 0.7), r.range(0.055, 0.085)]);
  }
  if (level < 2) {
    for (const [x, z, h, bx, bz, rad] of stems.slice(0, level ? 6 : 9)) {
      bark(g, [0.22, 0.30, 0.055], 1);
      g.tube([[x, -0.3, z], [x + bx * 0.25, h * 0.5, z + bz * 0.25], [x + bx, h, z + bz]], [rad, rad * 0.85, rad * 0.4], level ? 3 : 7, { caps: false });
      const n = level ? 3 : 13;
      for (let i = 0; i < n; i++) {
        const t = r.range(0.45, 1.02);
        const p = [x + bx * t * t + r.range(-0.6, 0.6), h * t + r.range(-0.3, 0.3), z + bz * t * t + r.range(-0.6, 0.6)];
        const a = r() * TAU, s = level ? 1.25 : 0.72;
        card(g, LEAF.BAMBOO, p, [Math.cos(a) * s, 0, Math.sin(a) * s], [-Math.sin(a) * 0.25, s * 0.85, Math.cos(a) * 0.25], [x, h * 0.6, z], 0.35 + 0.65 * t, r.range(0.82, 1), 0.4);
      }
    }
    windByHeight(g, 14, 1.0, 0.15);
  } else {
    blob(g, far, [0, 8.5, 0], 1.9, 4.4, 1.9, r);
  }
  return g;
}

function bush(seed, level, { h, tile, far }) {
  const g = new Geo(), r = rng(seed);
  if (level < 1) {
    crown(g, r, tile, [0, h * 0.45, 0], h * 0.62, h * 0.45, h * 0.62, 17, h * 0.66, { nc: [0, 0, 0], inner: 0.15 });
    windByHeight(g, h, 0.18, 0);
  } else if (level < 2) {
    crown(g, r, tile, [0, h * 0.42, 0], h * 0.5, h * 0.35, h * 0.5, 5, h * 1.05, { nc: [0, 0, 0], inner: 0.1 });
  } else {
    blob(g, far, [0, h * 0.4, 0], h * 0.65, h * 0.5, h * 0.65, r);
  }
  return g;
}

function tuft(seed, level, { h, w, tile, cards = 3, wind = 0.45, shade = 1 }) {
  const g = new Geo(), r = rng(seed);
  const n = level ? 2 : cards;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI + r.range(-0.2, 0.2);
    const ox = level ? 0 : r.range(-0.16, 0.16) * w, oz = level ? 0 : r.range(-0.16, 0.16) * w;
    const ww = (w / 2) * (level ? 1.25 : 1), hh = h / 2;
    card(g, tile, [ox, hh - 0.04, oz], [Math.cos(a) * ww, 0, Math.sin(a) * ww], [r.range(-0.1, 0.1) * h, hh, r.range(-0.1, 0.1) * h], [ox, -h, oz], 0.9, shade * r.range(0.85, 1), 0.7);
  }
  windByHeight(g, h, wind, 0.1);
  return g;
}

export const SPECIES = {
  cedar: { build: (l) => conifer(11, l, { h: 14, rad: 2.9, far: [0.024, 0.064, 0.032] }), size: 14 },
  cedar2: { build: (l) => conifer(12, l, { h: 10.5, rad: 2.6, far: [0.032, 0.080, 0.034] }), size: 11 },
  broad: { build: (l) => broadleaf(21, l, { h: 10, cr: 3.9, tile: LEAF.BROAD, far: [0.068, 0.132, 0.032] }), size: 10 },
  broad2: { build: (l) => broadleaf(22, l, { h: 7.5, cr: 3.0, tile: LEAF.BROAD, far: [0.088, 0.150, 0.030] }), size: 8 },
  cherry: { build: (l) => cherry(31, l), size: 7 },
  cherry2: { build: (l) => cherry(37, l), size: 7 },
  maple: { build: (l) => broadleaf(41, l, { h: 7, cr: 2.9, tile: LEAF.MAPLE, far: [0.175, 0.058, 0.022], trunkR: 0.18, flatten: 0.7 }), size: 7 },
  bamboo: { build: (l) => bamboo(51, l), size: 15 },
  datepalm: { build: (l) => palm(61, l, { h: 10, lean: 0.5, trunkR: 0.3, fronds: 19, len: 4.3 }), size: 13 },
  datepalm2: { build: (l) => palm(62, l, { h: 7, lean: -0.9, trunkR: 0.27, fronds: 17, len: 3.9 }), size: 10 },
  coconut: { build: (l) => palm(63, l, { h: 12, lean: 2.4, trunkR: 0.22, fronds: 15, len: 4.9, dates: false, col: [0.24, 0.19, 0.13] }), size: 15 },
  acacia: { build: (l) => acacia(71, l), size: 8 },
  acacia2: { build: (l) => acacia(74, l), size: 8 },
  eucalypt: { build: (l) => eucalyptus(81, l), size: 15 },
  juniper: { build: (l) => juniper(91, l), size: 4 },
  pinyon: { build: (l) => juniper(92, l, { h: 4.6, tile: LEAF.CONIFER, far: [0.032, 0.062, 0.034] }), size: 5 },
  cypress: { build: (l) => cypress(95, l), size: 9 },
  jungle: { build: (l) => broadleaf(101, l, { h: 13, cr: 4.6, tile: LEAF.TROPIC, far: [0.030, 0.092, 0.024], flatten: 0.78, barkCol: [0.18, 0.13, 0.09] }), size: 13 },
  jungle2: { build: (l) => broadleaf(102, l, { h: 9.5, cr: 3.6, tile: LEAF.BROAD, far: [0.052, 0.125, 0.024], flatten: 0.9 }), size: 10 },
  emergent: { build: (l) => emergent(103, l), size: 23 },
  mango: { build: (l) => broadleaf(111, l, { h: 8.5, cr: 4.3, tile: LEAF.TROPIC, far: [0.038, 0.095, 0.022], trunkR: 0.38, flatten: 0.72 }), size: 9 },
  birch: { build: (l) => broadleaf(121, l, { h: 4.2, cr: 1.5, tile: LEAF.BROAD, far: [0.11, 0.17, 0.045], trunkR: 0.09, barkCol: [0.5, 0.47, 0.4], n: [26, 7] }), size: 4 },
  bush: { build: (l) => bush(131, l, { h: 1.6, tile: LEAF.BROAD, far: [0.072, 0.115, 0.034] }), size: 1.6, small: 1 },
  scrub: { build: (l) => bush(132, l, { h: 1.1, tile: LEAF.JUNIPER, far: [0.085, 0.105, 0.052] }), size: 1.2, small: 1 },
  drybush: { build: (l) => bush(133, l, { h: 1.3, tile: LEAF.ACACIA, far: [0.12, 0.11, 0.045] }), size: 1.4, small: 1 },
  tropicbush: { build: (l) => bush(134, l, { h: 2.4, tile: LEAF.TROPIC, far: [0.038, 0.10, 0.025] }), size: 2.4, small: 1 },
  tuft: { build: (l) => tuft(141, l, { h: 0.8, w: 0.9, tile: LEAF.GRASS }), size: 1, tiny: 1 },
  tallgrass: { build: (l) => tuft(142, l, { h: 1.35, w: 1.2, tile: LEAF.GRASS, cards: 4, wind: 0.8 }), size: 1.4, tiny: 1 },
  reed: { build: (l) => tuft(143, l, { h: 2.4, w: 1.5, tile: LEAF.REED, cards: 4, wind: 0.6 }), size: 2.4, tiny: 1 },
  lupin: { build: (l) => tuft(144, l, { h: 0.95, w: 1.1, tile: LEAF.LUPIN, cards: 4, wind: 0.35 }), size: 1.1, tiny: 1 },
  fern: { build: (l) => tuft(145, l, { h: 0.85, w: 1.2, tile: LEAF.FERN, cards: 4, wind: 0.2 }), size: 1, tiny: 1 },
  crop: { build: (l) => tuft(146, l, { h: 1.9, w: 1.6, tile: LEAF.CROP, cards: 3, wind: 0.35 }), size: 2, tiny: 1 },
  flowers: { build: (l) => tuft(147, l, { h: 0.55, w: 0.75, tile: LEAF.FLOWER, cards: 3, wind: 0.25 }), size: 0.7, tiny: 1 },
};

export function defineVegetation(world) {
  for (const [name, sp] of Object.entries(SPECIES)) {
    const ranges = sp.tiny ? [[0, 75, 48, 0b0001], [75, 330, 112, 0b0000]]
      : sp.small ? [[0, 65, 48, 0b0011], [65, 260, 128, 0b0010], [260, 1100, 384, 0b0000]]
        : [[0, 115, 48, 0b0111], [115, 560, 160, 0b0110], [560, 1e9, 640, 0b1100]];
    const levels = ranges.map(([near, far, cell, shadow], i) => {
      const geometry = sp.build(i).build({ bones: false });
      return {
        geometry, near, far, cell, shadow, size: sp.size,
        material: foliageMaterial(fadeRange(near, far)),
        keep: i === 0 ? 60 : 0, margin: 24,
        wide: !sp.small && !sp.tiny && i === 2,
      };
    });
    world.defineSet(name, levels);
  }
}

// scatter helper: jittered grid over a wedge-local region with an acceptance test
export function scatter(ctx, { x0, x1, z0 = -920, z1 = 920, spacing, jitter = 0.9, seed = 1 }, fn) {
  const r = rng(seed * 31 + ctx.i);
  let row = 0;
  for (let x = x0; x < x1; x += spacing * 0.87, row++) {
    for (let z = z0 + (row & 1) * spacing * 0.5; z < z1; z += spacing) {
      const px = x + (r() - 0.5) * spacing * jitter, pz = z + (r() - 0.5) * spacing * jitter;
      if (ctx.world.edgeDistance(px, pz) < 2.4) continue;
      fn(px, pz, r);
    }
  }
}
