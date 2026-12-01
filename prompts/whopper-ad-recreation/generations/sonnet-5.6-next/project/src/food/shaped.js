// Food geometry shaped to outlines traced from the reference frames: each part is a real 3D solid
// (rounded slab, dome, ruffled sheet or tube) whose front silhouette follows measured screen curves.
import * as THREE from 'three';
import { sp } from '../core/camera.js';
import { grid, displace, normals, ribbon, inflate } from '../core/geo.js';
import { noise3, fbm3 } from '../core/util.js';
import { mesh } from './burger.js';

// interpolate y at x along a polyline given left-to-right
export function curveY(pts, x) {
  if (x <= pts[0][0]) return pts[0][1];
  const n = pts.length;
  if (x >= pts[n - 1][0]) return pts[n - 1][1];
  let i = 0;
  while (pts[i + 1][0] < x) i++;
  const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(n - 1, i + 2)];
  const t = (x - p1[0]) / (p2[0] - p1[0]);
  const m1 = ((p2[1] - p0[1]) / Math.max(1, p2[0] - p0[0])) * (p2[0] - p1[0]);
  const m2 = ((p3[1] - p1[1]) / Math.max(1, p3[0] - p1[0])) * (p2[0] - p1[0]);
  const t2 = t * t, t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * p1[1] + (t3 - 2 * t2 + t) * m1 + (-2 * t3 + 3 * t2) * p2[1] + (t3 - t2) * m2;
}

const PROFILES = {
  // [radius, height 0..1]
  slab: [[0, 0], [0.55, 0], [0.82, 0.005], [0.9, 0.03], [0.955, 0.09], [0.988, 0.2], [1, 0.38], [1, 0.62], [0.988, 0.8], [0.955, 0.91], [0.9, 0.97], [0.82, 0.995], [0.55, 1], [0, 1]],
  round: [[0, 0], [0.4, 0], [0.7, 0.02], [0.86, 0.08], [0.95, 0.2], [1, 0.45], [0.985, 0.66], [0.92, 0.82], [0.78, 0.93], [0.55, 0.99], [0, 1]],
  dome: [[0, 0], [0.6, 0], [0.86, 0.008], [0.95, 0.045], [0.99, 0.12], [1, 0.22], [0.975, 0.4], [0.91, 0.58], [0.8, 0.74], [0.65, 0.86], [0.45, 0.945], [0.22, 0.988], [0, 1]],
};
function resample(prof, per = 6) {
  const out = [];
  for (let i = 0; i < prof.length - 1; i++) for (let k = 0; k < per; k++) {
    const t = k / per;
    out.push([prof[i][0] + (prof[i + 1][0] - prof[i][0]) * t, prof[i][1] + (prof[i + 1][1] - prof[i][1]) * t]);
  }
  out.push(prof[prof.length - 1]);
  return out;
}
// lowest / highest height at which the profile still reaches radius a
function heightRange(prof, a) {
  let lo = 1, hi = 0;
  for (let i = 0; i < prof.length - 1; i++) {
    const [r0, h0] = prof[i], [r1, h1] = prof[i + 1];
    if (Math.max(r0, r1) < a) continue;
    const pts = [];
    if (r0 >= a) pts.push(h0);
    if (r1 >= a) pts.push(h1);
    if ((r0 - a) * (r1 - a) < 0) pts.push(h0 + ((a - r0) / (r1 - r0)) * (h1 - h0));
    for (const h of pts) { lo = Math.min(lo, h); hi = Math.max(hi, h); }
  }
  return [lo, Math.max(hi, lo + 1e-4)];
}

// convert vertices given as (screenX, -screenY, depth) into world space of a pxCamera
export function screenify(g, D, texScale = 1) {
  const P = g.attributes.position;
  for (let i = 0; i < P.count; i++) {
    const w = sp(D, P.getX(i), -P.getY(i), P.getZ(i));
    P.setXYZ(i, w.x / texScale, w.y / texScale, w.z / texScale);
  }
  P.needsUpdate = true;
  return normals(g);
}

/**
 * top/bot: [[x,y],...] screen curves (left to right). depth: half depth in px. z: centre depth.
 * bumps(x,y,z) -> displacement (texture units) along the normal. crinkle: {amp, len} edge corrugation.
 */
export function shapedSlab(D, { top, bot, depth = 200, z = 0, profile = 'slab', nTheta = 360, per = 7, texScale = 1.6, bumps = null, crinkle = null, wobble = 0, seed = 1, shear = 0, mat: material }) {
  const prof = resample(PROFILES[profile] || profile, per);
  const x0 = Math.min(top[0][0], bot[0][0]), x1 = Math.max(top[top.length - 1][0], bot[bot.length - 1][0]);
  const cx = (x0 + x1) / 2, hw = (x1 - x0) / 2;
  const nv = prof.length - 1;
  const ranges = new Map();
  const range = (a) => {
    const k = Math.round(a * 500);
    let r = ranges.get(k);
    if (!r) { r = heightRange(prof, Math.min(0.999, k / 500)); ranges.set(k, r); }
    return r;
  };
  const g = grid(nTheta, nv, (u, v) => {
    const [r, h] = prof[Math.round(v * nv)];
    // denser sampling toward the silhouette ends
    const th = u * Math.PI * 2;
    const jag = wobble ? 1 + wobble * noise3(Math.cos(th) * 3 + seed, Math.sin(th) * 3, h * 2) : 1;
    const nx = Math.cos(th) * r, nz = Math.sin(th) * r;
    const X = cx + nx * hw * jag;
    const Xc = Math.min(x1, Math.max(x0, X));
    let yt = curveY(top, Xc), yb = curveY(bot, Xc);
    if (crinkle) { const w = Math.sin((Xc / crinkle.len) * Math.PI * 2 + noise3(Xc * 0.01, seed, 0)) * crinkle.amp; yt += w; yb += w * (crinkle.both ?? 1); }
    const [lo, hi] = range(Math.abs(nx));
    const t = Math.min(1, Math.max(0, (h - lo) / (hi - lo)));
    const Y = yb + (yt - yb) * t;
    // same winding as lathe(): z runs with -sin so that normals point outward
    return { p: [X, -Y, z - nz * depth + shear * (t - 0.5)], uv: [r, u], d: [t, 0, 0, 0] };
  }, { wrapU: true });
  screenify(g, D, texScale);
  if (bumps) displace(g, (x, y, zz) => bumps(x, y, zz));
  const m = mesh(g, material);
  m.scale.setScalar(texScale);
  return m;
}

export const pattyBumps = (seed = 1, amp = 1) => (x, y, z) => amp * (fbm3(x * 0.016 + seed, y * 0.022, z * 0.016, 3) * 13
  + (Math.abs(noise3(x * 0.04, y * 0.045 + seed, z * 0.04)) - 0.35) * 8 + (Math.abs(noise3(x * 0.085 + seed, y * 0.09, z * 0.085)) - 0.3) * 4);
export const crustBumps = (seed = 2, amp = 1) => (x, y, z) => amp * (fbm3(x * 0.012 + seed, y * 0.018, z * 0.012, 3) * 5 + noise3(x * 0.05, y * 0.05, z * 0.05 + seed) * 1.4);

// ruffled leaf / flap filling a traced outline (screen coords)
export function leafShape(D, outline, { z = 0, h = 30, frill = 26, waves = 0.026, seed = 3, texScale = 1.5, jitter = 0.04, mat: material, tilt = 0, fold = 0.6, foldFreq = 0.0075, screenData = false, flatProf = false } = {}) {
  const pts = outline.map(([x, y]) => [x, -y]);
  const g = inflate(pts, { h, prof: flatProf ? (s) => Math.pow(Math.max(0, 1 - Math.pow(s, 9)), 0.4) : (s) => 0.35 + 0.65 * Math.sqrt(Math.max(0, 1 - s * s)), nr: 60, nt: 300, edgeJitter: jitter, seed });
  let cx = 0, cy = 0;
  for (const p of pts) { cx += p[0]; cy += p[1]; }
  cx /= pts.length; cy /= pts.length;
  const P = g.attributes.position, A = g.attributes.aData, U = g.attributes.uv;
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i), y = P.getY(i), s = A.getX(i);
    const ang = Math.atan2(y - cy, x - cx);
    const ruffle = frill * Math.pow(s, 1.6) * (noise3(x * waves + seed, y * waves, 0.3) * 1.5 + 0.22 * noise3(x * waves * 2.4, y * waves * 2.4 + seed, 1.1));
    const folds = noise3(x * foldFreq + seed * 3, y * foldFreq, 2.2) * h * fold;
    P.setZ(i, z + P.getZ(i) + ruffle + folds + (tilt * (y - cy)));
    U.setXY(i, ang / (Math.PI * 2) + 0.5, s);
    if (screenData) A.setXYZW(i, x, -y, s, 0);
    else A.setXYZW(i, s, noise3(x * 0.01, y * 0.01, seed), 0, 0);
  }
  screenify(g, D, texScale);
  const m = mesh(g, material);
  m.scale.setScalar(texScale);
  return m;
}

// tube along a screen-space path [[x, y, z, halfWidth, halfThickness?], ...]
export function screenTube(D, path, { texScale = 1.5, n = 140, ns = 40, sq = 1, noiseAmp = 0, seed = 4, mat: material, bumps = null } = {}) {
  const pts = path.map((p) => [p[0], -p[1], p[2]]);
  const lerpAt = (u, k, dflt) => {
    const f = u * (path.length - 1), i = Math.min(path.length - 2, Math.floor(f)), t = f - i;
    const a = path[i][k] ?? path[i][dflt], b = path[i + 1][k] ?? path[i + 1][dflt];
    return a + (b - a) * t;
  };
  const g = ribbon(pts, (u) => lerpAt(u, 3, 3), (u) => lerpAt(u, 4, 3), { n, ns, sq, up: [0, 0, 1], noiseAmp, seed });
  screenify(g, D, texScale);
  if (bumps) displace(g, bumps);
  const m = mesh(g, material);
  m.scale.setScalar(texScale);
  return m;
}
