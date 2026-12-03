// ------------------------------------------------------------------ ACT 2: the living bridge
// Two leaves meet at a point and diverge in a V. The bridge starts where the gap is narrowest, then migrates
// away from the apex (a longer span but a bigger short cut), recruiting ants on its leading edge and releasing
// them from its trailing edge: the behaviour measured in Eciton by Reid et al. (2015).
const APEX_Z = -6.0, V_SLOPE = 0.47;
const T_ACT2 = 5.0;
const bridgeZ = u => spline1([[0, -4.12], [1.5, -4.12], [2.3, -4.02], [3.1, -3.62], [4.3, -2.7], [5.6, -1.9], [6.8, -1.52], [7.8, -1.34]], u);
const bridgeW = u => spline1([[0, 0], [0.75, 0], [1.2, 0.42], [1.8, 0.72], [2.5, 1.15], [3.5, 1.75], [4.8, 2.3], [6.2, 2.62], [7.8, 2.8]], u);

const LEAVES2 = [
  { side: -1, z0: -9.6, z1: 15.5, wide: 12.5, y: 0.0, seed: 1.3 },
  { side: 1, z0: -11.0, z1: 14.0, wide: 11.0, y: -0.07, seed: 7.9 },
];
function innerX(L, z) {
  const d = z - APEX_Z;
  const wig = 0.11 * noise2(z * 0.9 + L.seed, 0.4) + 0.045 * noise2(z * 3.1 + L.seed, 2.2);
  if (d >= 0) return L.side * (d * V_SLOPE) + wig * smooth(0, 1.2, d);
  return L.side * d * 0.16;
}
function leafWidthAt(L, z) {
  const a = clamp((z - L.z0) / (L.z1 - L.z0));
  return L.wide * Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(a, 0.86))), 0.62) * (1 - 0.55 * smooth(0.88, 0.98, a)) + 0.02;
}
const edgeY = (L, z) => L.y + 0.030 * (z + 4) + 0.10 * Math.sin(z * 0.62 + L.seed) - 0.011 * Math.max(0, z - 3) ** 2 - 0.05 * Math.max(0, -z - 6) ** 1.5;
function leafYab(L, z, b) {
  const cup = -0.85 * Math.sin(Math.PI * clamp(b)) + 1.05 * Math.max(0, b - 0.62) ** 2 * (1 - 0.4 * Math.sin(z * 0.8));
  const midrib = -0.11 * Math.exp(-(((b - 0.5) / 0.018) ** 2));
  const ripple = 0.17 * Math.sin(z * 1.15 + b * 7 + L.seed) * smooth(0.04, 0.3, b) + 0.22 * fbm2(z * 0.42 + L.seed, b * 4.2, 3) * smooth(0.0, 0.18, b);
  return edgeY(L, z) + cup + midrib + ripple;
}
function leafB(L, x, z) { return clamp((x - innerX(L, z)) * L.side / leafWidthAt(L, z)); }
const leafY2 = (L, x, z) => leafYab(L, z, leafB(L, x, z));

function buildBridgeLeaves(scene, hf) {
  const mats = leafMaterials(HERO_TEX, { detail: 1, bump: 0.07, wet: 0.7, trans: 1.05 });
  for (const L of LEAVES2) {
    const nu = 240, nv = 90, pos = [], uv = [], info = [], idx = [];
    for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
      const a = i / nu, b = Math.pow(j / nv, 1.18), z = lerp(L.z0, L.z1, a);
      const x = innerX(L, z) + L.side * b * leafWidthAt(L, z);
      pos.push(x, leafYab(L, z, b), z); uv.push(a, L.side < 0 ? 0.5 - b * 0.5 + 0 : 0.5 + b * 0.5); info.push(4, 0.5, 1.0, 0);
    }
    // texture spans the full blade: inner margin at one side of the sheet, midrib in the middle
    for (let k = 0; k <= nu; k++) for (let j = 0; j <= nv; j++) uv[(k * (nv + 1) + j) * 2 + 1] = L.side < 0 ? 1 - Math.pow(j / nv, 1.18) : Math.pow(j / nv, 1.18);
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
      const a = i * (nv + 1) + j, b = a + nv + 1;
      if (L.side > 0) idx.push(a, b, a + 1, b, b + 1, a + 1); else idx.push(a, a + 1, b, b, a + 1, b + 1);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setAttribute('aLeaf', new THREE.Float32BufferAttribute(info, 4));
    g.setIndex(idx); g.computeVertexNormals();
    addMesh(scene, g, mats, true);
    hf.raster(g);
    // thick margin along the gap, and the midrib and side ribs standing proud of the underside
    const ribMat = solidMaterials(5, { noise: 2.2 });
    const edgePts = [], ribPts = [];
    for (let i = 0; i <= 90; i++) {
      const z = lerp(L.z0 + 0.1, L.z1 - 0.1, i / 90);
      edgePts.push(V3(innerX(L, z) + L.side * 0.02, leafYab(L, z, 0) - 0.015, z));
      const x = innerX(L, z) + L.side * 0.5 * leafWidthAt(L, z);
      ribPts.push(V3(x, leafYab(L, z, 0.5) - 0.12, z));
    }
    const parts = [tubeGeo(edgePts, () => 0.045, 220, 8, [0.075, 0.13, 0.012]), tubeGeo(ribPts, t => lerp(0.34, 0.03, t) * smooth(0, 0.03, t + 0.01), 120, 12, [0.13, 0.19, 0.035])];
    for (let k = 0; k < 11; k++) {
      for (const target of [0.03, 0.9]) {
        const z0 = lerp(L.z0 + 2, L.z1 - 5, k / 11) + (target > 0.5 ? 0.6 : 0);
        const pts = [];
        for (let i = 0; i <= 8; i++) {
          const s = i / 8, b = lerp(0.5, target, s), z = z0 + s * 2.2 + s * s * 1.7;
          pts.push(V3(innerX(L, z) + L.side * b * leafWidthAt(L, z), leafYab(L, z, b) - 0.045, z));
        }
        parts.push(tubeGeo(pts, t => lerp(0.1, 0.012, t), 30, 7, [0.12, 0.18, 0.03]));
      }
    }
    addMesh(scene, mergeGeos(parts), ribMat, true);
  }
  // petioles and the twig that carries both leaves
  const wood = [];
  for (const L of LEAVES2) {
    const x = innerX(L, L.z0) + L.side * 0.5 * leafWidthAt(L, L.z0);
    wood.push(tubeGeo([V3(x, leafYab(L, L.z0, 0.5) - 0.1, L.z0 + 0.1), V3(L.side * 0.8, -1.0, -12.4), V3(L.side * 1.6, -2.6, -14.4), V3(3.2, -4.4, -16)], () => 0.3, 30, 10, [0.09, 0.13, 0.03], 0.08, L.seed));
  }
  wood.push(tubeGeo([V3(-30, -9, -22), V3(-9, -5.5, -17), V3(3.2, -4.4, -16), V3(15, -3.2, -19), V3(33, -4, -15)], () => 0.9, 80, 18, [0.1, 0.065, 0.035], 0.16, 3));
  addMesh(scene, mergeGeos(wood), solidMaterials(1, { noise: 1.2, moss: 0.8 }), true);

  // beads of rain resting on the blades, kept clear of the trail
  const R = rng(515), drops = [];
  for (let i = 0; i < 900 && drops.length < 210; i++) {
    const L = LEAVES2[i % 2], z = R.range(-8.5, 11), b = R.range(0.03, 0.93);
    const x = innerX(L, z) + L.side * b * leafWidthAt(L, z);
    if (z > -5.4 && z < 5.5 && Math.abs(x) < 11.5 && Math.abs(z - (1.0 + 0.32 * (Math.abs(x) - 6))) < 2.7) continue;
    const e = 0.06, y = leafY2(L, x, z);
    const n = V3(-(leafY2(L, x + e, z) - leafY2(L, x - e, z)) / (2 * e), 1, -(leafY2(L, x, z + e) - leafY2(L, x, z - e)) / (2 * e)).normalize();
    drops.push({ x, y: y + 0.005, z, s: R.range(0.04, 0.15) * (R() < 0.1 ? 2.3 : 1), q: qBetween(V3(0, 1, 0), n), col: [0.05, 0.135, 0.012] });
  }
  addDroplets(scene, drops);
}

const SCRAP_GEO = lumpGeo(3, 0.16, 5);

// ---------------- structural ants: fixed slots in the V, occupied while the bridge covers them
function bridgeSag(u) {
  const z = bridgeZ(u), span = 2 * (z - APEX_Z) * V_SLOPE;
  return 0.185 * Math.pow(span, 1.22) / (1 + 0.27 * bridgeW(u));
}
function buildSlots() {
  const R = rng(808), slots = [];
  let row = 0;
  for (let p = -4.5; p <= 0.1; p += 0.29, row++) {
    const A = LEAVES2[0], B = LEAVES2[1];
    const span = innerX(B, p) - innerX(A, p);
    for (let layer = 0; layer < 3; layer++) {
      const over = layer === 0 ? 0.26 : layer === 1 ? 0.14 : -0.1;
      let n = Math.max(2, Math.round((span + 2 * over) / (layer === 2 ? 0.86 : 0.53)) + 1);
      for (let j = 0; j < n; j++) {
        if (layer === 2 && (R() < 0.45 || span < 1.5)) continue;
        const u = clamp((j + 0.5 + R.range(-0.28, 0.28) + (row % 2) * 0.25) / (n + 0.25), 0.015, 0.985);
        const dir = R() < 0.5 ? 1 : -1;
        slots.push({
          p: p + R.range(-0.2, 0.2), u, layer, over,
          yaw: (R() < 0.4 ? R.range(0.72, 1.55) * R.sign() : R.range(-0.78, 0.78)) + (dir > 0 ? 0 : Math.PI),
          roll: layer === 0 ? R.range(-0.28, 0.28) : layer === 1 ? R.range(0.5, 2.6) * R.sign() : R.range(-3, 3),
          drop: layer === 0 ? R.range(-0.11, 0.035) : layer === 1 ? R.range(-0.34, -0.16) : R.range(-0.76, -0.46),
          s: layer === 2 ? R.range(0.6, 0.76) : R.range(0.70, 0.9), seed: R(), ph: R() * TAU, pitchHang: layer === 2 ? R.range(0.9, 1.45) * R.sign() : R.range(-0.18, 0.18),
        });
      }
    }
  }
  // schedule: when does the bridge footprint reach this slot, and when does it move on?
  for (const s of slots) {
    const jitter = (s.seed - 0.5) * 0.16;
    let tj = Infinity;
    for (let u = 0.75; u < 8.2; u += 0.01) if (bridgeW(u) > 0.02 && Math.abs(s.p - bridgeZ(u)) <= bridgeW(u) * 0.5 + jitter) { tj = u; break; }
    // chains reach out from both margins and meet in the middle; lower layers cling on afterwards
    const toMiddle = 1 - Math.abs(s.u - 0.5) * 2;
    tj += toMiddle * (tj < 1.7 ? 0.72 : 0.26) + [0, 0.24, 0.62][s.layer] + s.seed * 0.12;
    let tl = Infinity;
    for (let u = tj + 0.3; u < 8.2; u += 0.01) if (s.p < bridgeZ(u) - bridgeW(u) * 0.5 - 0.06 + jitter) { tl = u + [0.28, 0.12, 0][s.layer] + (1 - toMiddle) * 0.2; break; }
    s.tj = tj; s.tl = tl;
  }
  return slots.filter(s => isFinite(s.tj));
}
const DJ = 0.9, DL = 0.9;

function slotPose(s, u, out) {
  const A = LEAVES2[0], B = LEAVES2[1];
  const xa = innerX(A, s.p), xb = innerX(B, s.p);
  const x = lerp(xa - s.over, xb + s.over, s.u);
  const k = clamp((x - xa) / Math.max(0.2, xb - xa));
  const sag = bridgeSag(u), bob = 0.022 * Math.sin(u * 9.5 + s.p * 2.4) * Math.sin(Math.PI * k) * smooth(1.8, 3, u);
  let y = lerp(edgeY(A, s.p), edgeY(B, s.p), k) - sag * 4 * k * (1 - k) + bob + s.drop - 0.06;
  const onLeaf = x < xa || x > xb;
  if (onLeaf) y = leafY2(x < xa ? A : B, x, s.p) + (s.layer === 0 ? 0.0 : s.drop * 0.8) - 0.03;
  const slope = (edgeY(B, s.p) - edgeY(A, s.p) - sag * 4 * (1 - 2 * k)) / Math.max(0.4, xb - xa);
  const wig = Math.sin(u * 3.1 + s.ph) * 0.016;
  out.x = x + wig; out.y = y + Math.sin(u * 4.3 + s.ph * 2) * 0.009; out.z = s.p + Math.cos(u * 2.6 + s.ph) * 0.012;
  const yaw = s.yaw + Math.sin(u * 2.2 + s.ph) * 0.055;
  const dx = Math.cos(yaw), dz = Math.sin(yaw);
  let fx = dx, fy = slope * dx, fz = dz;
  if (s.layer === 2) { fy -= Math.tan(Math.min(1.35, Math.abs(s.pitchHang))); }
  else fy += s.pitchHang * 0.7;
  const fl = Math.hypot(fx, fy, fz); fx /= fl; fy /= fl; fz /= fl;
  // up vector: surface normal, rolled about the body axis
  let ux = -slope, uy = 1, uz = 0;
  const d = ux * fx + uy * fy + uz * fz; ux -= fx * d; uy -= fy * d; uz -= fz * d;
  const ul = Math.hypot(ux, uy, uz) || 1; ux /= ul; uy /= ul; uz /= ul;
  const sx = fy * uz - fz * uy, sy = fz * ux - fx * uz, sz = fx * uy - fy * ux;
  const cr = Math.cos(s.roll), sr = Math.sin(s.roll);
  quatFromFU(fx, fy, fz, ux * cr + sx * sr, uy * cr + sy * sr, uz * cr + sz * sr, out.q, 0);
  return out;
}

// state of one structural ant at local time u: where it is, how firmly it is hooked in
function slotState(s, u, st) {
  st.vis = false;
  if (u < s.tj - DJ - 1.5) return st;
  const A = LEAVES2[0], B = LEAVES2[1];
  const sideL = s.u < 0.5 ? A : B;
  slotPose(s, u, st);
  st.vis = true; st.walk = 0; st.link = 1; st.dist = s.seed * 9; st.appear = 1;
  const leaving = u > s.tl;
  if (u >= s.tj && !leaving) return st;
  const q = leaving ? (u - s.tl) : (s.tj - u);     // time away from the slot
  const D = leaving ? DL : DJ;
  const k = clamp(q / D);                          // 0 at slot, 1 on the leaf beside the bridge
  // every recruit has its own way in and out, so they never queue along one line
  const r1 = (s.seed * 7.771) % 1, r2 = (s.seed * 13.37) % 1, r3 = (s.seed * 23.17) % 1;
  const zOff = (leaving ? 0.1 : 0.3) + r1 * 1.15;
  const px = innerX(sideL, s.p + zOff) + sideL.side * (0.35 + r2 * 1.2), pz = s.p + zOff;
  const py = leafY2(sideL, px, pz);
  const mx = lerp(st.x, px, 0.42), my = Math.max(st.y, py) + 0.34 + (s.layer ? 0.1 : 0), mz = lerp(st.z, pz, 0.45);
  // starts from rest at the hook and reaches walking pace as it joins the trail (no sprinting)
  const e = k * k * (2 - k);
  const bz = (a, b, c, t) => (1 - t) * (1 - t) * a + 2 * (1 - t) * t * b + t * t * c;
  let x = bz(st.x, mx, px, e), y = bz(st.y, my, py, e), z = bz(st.z, mz, pz, e);
  const tang = [2 * (1 - e) * (mx - st.x) + 2 * e * (px - mx), 2 * (1 - e) * (my - st.y) + 2 * e * (py - my), 2 * (1 - e) * (mz - st.z) + 2 * e * (pz - mz)];
  const away = leaving ? 1 : -1;
  let fx = tang[0] * away, fy = tang[1] * away * 0.5, fz = tang[2] * away;
  let travelled = e * 2.2;
  if (q > D) {
    // beyond the bridge: it simply walks off along the trail on its own leaf
    const pace = Math.hypot(px - mx, py - my, pz - mz) * 2 / D;
    const ext = (q - D) * clamp(pace, 1.4, 2.6);
    let dx = sideL.side * 1.0, dz = -0.45 + r3 * 1.7; const l = Math.hypot(dx, dz); dx /= l; dz /= l;
    const weave = Math.sin(ext * 2.4 + s.ph) * 0.3 * Math.min(1, ext);
    x = px + dx * ext - dz * weave; z = pz + dz * ext + dx * weave;
    if ((x - innerX(sideL, z)) * sideL.side < 0.12) x = innerX(sideL, z) + sideL.side * 0.12;
    y = leafY2(sideL, x, z);
    if (!leaving) st.appear = smooth(D + 1.5, D + 0.95, q);
    fx = dx * away; fz = dz * away; fy = (leafY2(sideL, x + dx * 0.3, z + dz * 0.3) - y) / 0.3 * away;
    travelled += ext;
  }
  const hook = 1 - smooth(0.0, 0.42, k);
  const tq = [0, 0, 0, 1];
  quatFromFU(fx, fy, fz, 0, 1, 0, tq, 0);
  quatSlerp4(tq, st.q, hook, st.q);
  st.x = x; st.y = y; st.z = z;
  st.link = hook; st.walk = smooth(0.05, 0.3, k);
  st.dist = leaving ? s.seed * 9 + travelled : s.seed * 9 - travelled;
  return st;
}

// choose what each claw hangs on to: a neighbour's body, or the margin of a leaf
function buildGrips(slots) {
  const spec = casteSpec('worker');
  const poses = slots.map(s => slotPose(s, Math.min(7.6, s.tj + 0.8), { q: [0, 0, 0, 1] }));
  const anchorsLocal = [[0, 0.235, 0.1], [0, 0.215, -0.09], [0, 0.245, 0.33], [0, 0.24, -0.34], [0.17, 0.27, 0.07], [-0.17, 0.27, 0.07], [0.2, 0.24, -0.2], [-0.2, 0.24, -0.2]];
  const margin = [];
  for (const L of LEAVES2) for (let z = -4.9; z < 1.2; z += 0.11) for (const inset of [0.05, 0.28, 0.55]) {
    const x = innerX(L, z) + L.side * inset;
    margin.push([x, leafY2(L, x, z) + 0.02, z]);
  }
  return slots.map((s, i) => {
    const P = poses[i], legs = [];
    const near = [];
    for (let j = 0; j < slots.length; j++) {
      if (j === i) continue;
      const Q = poses[j];
      if (Math.abs(Q.x - P.x) > 1.2 || Math.abs(Q.y - P.y) > 1.1 || Math.abs(Q.z - P.z) > 1.0) continue;
      // only grip neighbours that are there for a good part of this ant's own stint
      const overlap = Math.min(s.tl, slots[j].tl, 8) - Math.max(s.tj, slots[j].tj);
      if (overlap > 0.15) near.push(j);
    }
    for (let leg = 0; leg < 6; leg++) {
      const hip = spec.legs[leg].hip, rest = spec.legs[leg].foot;
      const hw = quatApply(P.q, 0, hip[0] * s.s, hip[1] * s.s, hip[2] * s.s);
      const nw = quatApply(P.q, 0, rest[0] * s.s * 0.95, -0.03 * s.s, rest[2] * s.s);
      const HW = [P.x + hw[0], P.y + hw[1], P.z + hw[2]], NW = [P.x + nw[0], P.y + nw[1], P.z + nw[2]];
      const cands = [];
      const consider = (pt, owner, anchor, bonus) => {
        const reach = Math.hypot(pt[0] - HW[0], pt[1] - HW[1], pt[2] - HW[2]);
        if (reach > 0.78 * s.s || reach < 0.18 * s.s) return;
        cands.push({ score: Math.hypot(pt[0] - NW[0], pt[1] - NW[1], pt[2] - NW[2]) + bonus, owner, anchor, pt });
      };
      for (const j of near) {
        const Q = poses[j];
        for (const al of anchorsLocal) {
          const w = quatApply(Q.q, 0, al[0] * slots[j].s, al[1] * slots[j].s, al[2] * slots[j].s);
          consider([Q.x + w[0], Q.y + w[1], Q.z + w[2]], j, al, 0);
        }
      }
      if (s.u < 0.3 || s.u > 0.7) for (const m of margin) if (Math.abs(m[2] - P.z) < 0.8 && Math.abs(m[0] - P.x) < 0.9) consider(m, -1, null, -0.14);
      cands.sort((a, b) => a.score - b.score);
      const first = cands[0], second = cands.find(c => first && c.owner !== first.owner);
      legs.push([first, second]);
    }
    return legs;
  });
}

// ---------------- traffic on the trail
function trailPoints(L, zE, lane) {
  const entry = [innerX(L, zE) + L.side * 0.12, zE];
  return [entry,
    [innerX(L, zE + 0.75) + L.side * (1.35 + 0.35 * Math.abs(lane)), zE + 0.75 + lane * 0.22],
    [L.side * (7.4 + lane * 0.5), 1.9 + lane * 1.25],
    [L.side * (13.5 + lane), 5.6 + lane * 2.1],
    [L.side * 24, 9 + lane * 3]];
}
const _poly = new Float64Array(2 * 49);
function alongTrail(pts, dist, out) {
  // walk "dist" units away from the entry along a Catmull-Rom through the control points
  let n = 0;
  for (let seg = 0; seg < pts.length - 1; seg++) {
    const p0 = pts[Math.max(0, seg - 1)], p1 = pts[seg], p2 = pts[seg + 1], p3 = pts[Math.min(pts.length - 1, seg + 2)];
    for (let i = seg === 0 ? 0 : 1; i <= 12; i++) {
      const t = i / 12, t2 = t * t, t3 = t2 * t;
      for (let d = 0; d < 2; d++) _poly[n * 2 + d] = 0.5 * (2 * p1[d] + (-p0[d] + p2[d]) * t + (2 * p0[d] - 5 * p1[d] + 4 * p2[d] - p3[d]) * t2 + (-p0[d] + 3 * p1[d] - 3 * p2[d] + p3[d]) * t3);
      n++;
    }
  }
  let acc = 0;
  for (let i = 1; i < n; i++) {
    const ax = _poly[i * 2 - 2], az = _poly[i * 2 - 1], bx = _poly[i * 2], bz = _poly[i * 2 + 1], l = Math.hypot(bx - ax, bz - az);
    if (acc + l >= dist || i === n - 1) {
      const k = (dist - acc) / (l || 1);
      out[0] = ax + (bx - ax) * k; out[1] = az + (bz - az) * k; out[2] = (bx - ax) / (l || 1); out[3] = (bz - az) / (l || 1);
      return out;
    }
    acc += l;
  }
  return out;
}
const U_READY = 1.82;
function simulateTraffic() {
  const R = rng(1234), list = [];
  const make = (dir, count, spacing, lead) => {
    for (let i = 0; i < count; i++) {
      const c = casteFor(R() * 0.93, R());
      list.push({ dir, c, lane: clamp(R.gauss() * 0.46, -1, 1), v: R.range(1.95, 2.5), s0: -(lead + i * spacing + R.range(0, spacing * 1.5)), rank: i, seed: R(), release: U_READY + i * (dir > 0 ? 0.088 : 0.3) + R.range(0, 0.16), carry: dir < 0 ? R() < 0.55 : R() < 0.04 });
    }
  };
  make(1, 112, 0.31, 0.25);
  make(-1, 27, 1.15, 1.6);
  const DT = 1 / 60, U0 = -0.4, U1 = 7.9, EVERY = 2;
  const frames = Math.round((U1 - U0) / (DT * EVERY)) + 1, N = list.length;
  const cache = new Float32Array(frames * N * 3);
  const s = list.map(a => a.s0 - a.v * -U0 * 0.6), dist = list.map(a => a.seed * 7), held = new Float32Array(N);
  let f = 0;
  for (let step = 0; step <= Math.round((U1 - U0) / DT); step++) {
    const u = U0 + step * DT;
    if (step % EVERY === 0 && f < frames) { for (let i = 0; i < N; i++) cache.set([s[i], dist[i], held[i]], (f * N + i) * 3); f++; }
    for (let i = 0; i < N; i++) {
      const a = list[i];
      const queueAt = -(0.1 + (a.rank % 62) * 0.145 + a.seed * 0.7);
      let v = a.v * (1 + 0.12 * noise2(i * 5.7, u * 2.4));
      let wantHeld = 0;
      if (u < a.release && s[i] + v * DT >= queueAt) { v = Math.max(0, (queueAt - s[i]) / DT); wantHeld = 1; }
      held[i] += (wantHeld - held[i]) * Math.min(1, DT * 4.5);
      s[i] += v * DT;
      dist[i] += v * DT + held[i] * 0.55 * DT;
    }
  }
  const sample = (i, u, out) => {
    const x = clamp((u - U0) / (DT * EVERY), 0, frames - 1.001), a = x | 0, w = x - a;
    const o = (a * N + i) * 3, p = o + N * 3;
    out[0] = lerp(cache[o], cache[p], w); out[1] = lerp(cache[o + 1], cache[p + 1], w); out[2] = lerp(cache[o + 2], cache[p + 2], w);
    return out;
  };
  return { list, sample };
}
// position of a traffic ant: s < 0 approaching, 0..span on the bridge, beyond that walking away
const _tr = [0, 0, 0, 0];
function trafficPos(a, s, u, held, out) {
  const from = LEAVES2[a.dir > 0 ? 0 : 1], to = LEAVES2[a.dir > 0 ? 1 : 0];
  const W = bridgeW(Math.max(u, U_READY - 0.45));
  const zc = bridgeZ(u);
  const zE = zc + a.lane * Math.min(1.25, Math.max(0.22, W * 0.40)) + ((a.seed * 9.7) % 1 - 0.5) * Math.min(0.62, W * 0.34) + (held > 0.01 ? (a.seed - 0.5) * 3.4 * held : 0);
  const entryX = innerX(from, zE) + from.side * 0.12, exitX = innerX(to, zE) + to.side * 0.12;
  const span = Math.max(0.5, Math.abs(exitX - entryX));
  const wig = 0.09 * Math.sin(s * 2.3 + a.seed * 20);
  let x, y, z;
  if (s < 0 || s > span) {
    const L = s < 0 ? from : to;
    const d = s < 0 ? -s : s - span;
    alongTrail(trailPoints(L, zE, a.lane), d, _tr);
    // the column widens away from the funnel at the gap, and spreads out along the brink while ants wait
    const side = wig + ((a.seed * 7.13) % 1 - 0.5) * (1.7 * smooth(0.1, 2.6, d) + 3.4 * held);
    x = _tr[0] - _tr[3] * side * -L.side; z = _tr[1] + _tr[2] * side * -L.side;
    if (held > 0.01 && s < 0) {
      // crowding at the brink: ants cast about, antennae out over the drop
      x += from.side * held * (0.15 + Math.abs(Math.sin(a.seed * 31)) * 0.9) + Math.sin(u * (2.2 + a.seed * 2) + a.seed * 40) * 0.17 * held;
      z += Math.cos(u * (1.7 + a.seed * 2.4) + a.seed * 17) * 0.24 * held;
    }
    if ((x - innerX(L, z)) * L.side < 0.04) x = innerX(L, z) + L.side * 0.04;
    y = leafY2(L, x, z);
    const near = smooth(0.7, 0.0, d);
    if (near > 0) y = lerp(y, Math.max(y, edgeY(L, z) + 0.2), near);
  } else {
    const k = s / span;
    // weaving across the deck, so that no two follow the same line
    x = lerp(entryX, exitX, k); z = zE + wig * 0.7 + Math.sin(Math.PI * k) * Math.sin(s * 3.7 + a.seed * 71) * 0.2;
    const kk = a.dir > 0 ? k : 1 - k;
    const deck = lerp(edgeY(LEAVES2[0], z), edgeY(LEAVES2[1], z), kk) - bridgeSag(u) * 4 * kk * (1 - kk) + 0.235 + 0.025 * Math.sin(s * 11 + a.seed * 9);
    y = lerp(edgeY(from, z) + 0.2, deck, smooth(0, 0.16, k));
    y = lerp(y, edgeY(to, z) + 0.2, smooth(0.84, 1, k));
  }
  out[0] = x; out[1] = y; out[2] = z;
  return out;
}

function buildAct2() {
  const scene = new THREE.Scene();
  const sky = addSkyDome(scene);
  buildLitter(scene, { seed: 23, x0: -34, x1: 34, z0: -42, z1: 24, leaves: 420, moss: 9, droplets: 60, twigs: 22, hfRes: 256, baseY: -17 });
  addBackgroundPlants(scene, { seed: 41, center: V3(0, 0, -6), count: 40, rMin: 24, rMax: 46, yMin: -9, yMax: 8, sizeMin: 6, sizeMax: 14, arc: [Math.PI * 0.8, Math.PI * 2.2] });
  addBackgroundPlants(scene, { seed: 42, center: V3(0, 0, -2), count: 11, rMin: 19, rMax: 27, yMin: -12, yMax: -5, sizeMin: 6, sizeMax: 10, arc: [Math.PI * 0.9, Math.PI * 2.1] });
  addFerns(scene, [{ x: -16, y: -15, z: -14, s: 14 }, { x: 17, y: -15, z: -18, s: 15 }, { x: 3, y: -16, z: -27, s: 13 }], 78);
  addTrunks(scene, [{ x: -19, z: -42, y: -18, r: 4 }, { x: 22, z: -48, y: -18, r: 3.4 }, { x: 5, z: -60, y: -18, r: 5 }], 6);

  const hf = new HeightField(-24, -14, 48, 1024, () => -60);
  buildBridgeLeaves(scene, hf);
  hf.finish(0);

  const slots = buildSlots();
  const grips = buildGrips(slots);
  const MAXROW = 640;
  const feetData = new Float32Array(6 * MAXROW * 4);
  const feetTex = new THREE.DataTexture(feetData, 6, MAXROW, THREE.RGBAFormat, THREE.FloatType);
  feetTex.needsUpdate = true;
  const env = antEnv(hf); env.uFeetTex.value = feetTex; env.uWet.value = 0.6;
  const workers = new AntField(scene, 'worker', env, [460, 900, 700, 500]);
  const soldiers = new AntField(scene, 'soldier', env, [20, 20, 20, 20]);
  const scraps = new DynSolid(scene, SCRAP_GEO, solidMaterials(7, { noise: 6, instanced: true }), 120);
  const traffic = simulateTraffic();
  const motes = makeMotes(17, 330, [-12, 12, -5, 7, -18, 7]);
  const glints = [];
  { const R = rng(63); for (let i = 0; i < 130; i++) { const a = R.range(-1.35, 1.35), r = R.range(30, 55); glints.push({ x: Math.sin(a) * r, y: R.range(-10, 20), z: -6 - Math.cos(a) * r, s: R.range(0.07, 0.28), k: R.range(0.25, 1.3), ph: R() * 9 }); } }
  // majors posted beside the trail, facing outward with jaws open
  const guards = [
    { L: LEAVES2[0], x: -4.55, z: -0.35, face: [-0.15, 1], s: 1.28 }, { L: LEAVES2[0], x: -3.3, z: -4.85, face: [0.35, -1], s: 1.2 },
    { L: LEAVES2[1], x: 4.2, z: 0.65, face: [0.2, 1], s: 1.3 }, { L: LEAVES2[1], x: 6.4, z: -1.6, face: [0.25, -1], s: 1.18 },
  ];

  const states = slots.map(() => ({ q: [0, 0, 0, 1] }));
  const rowOf = new Int32Array(slots.length);
  const tp = [0, 0, 0], tn = [0, 0, 0], sm = [0, 0, 0];
  const q = new Float32Array(4);

  function update(t) {
    const u = t - T_ACT2;
    workers.begin(); soldiers.begin(); scraps.begin();
    // structural ants first, so that grips can refer to where neighbours are right now
    for (let i = 0; i < slots.length; i++) slotState(slots[i], u, states[i]);
    let row = 0;
    for (let i = 0; i < slots.length; i++) {
      const st = states[i], s = slots[i];
      if (!st.vis || Math.abs(st.x) > 17 || st.z > 12) { st.vis = false; continue; }
      let useRow = -1;
      if (st.link > 0.01 && row < MAXROW) {
        useRow = row++; rowOf[i] = useRow;
        const inv = [-st.q[0], -st.q[1], -st.q[2], st.q[3]];
        for (let leg = 0; leg < 6; leg++) {
          const o = (useRow * 6 + leg) * 4;
          let wx = 0, wy = 0, wz = 0, wsum = 0, left = 1;
          for (const c of grips[i][leg]) {
            if (!c) continue;
            let present = 1, pt = c.pt;
            if (c.owner >= 0) {
              const O = states[c.owner];
              present = O.vis ? smooth(0.55, 1.0, O.link) : 0;
              if (present <= 0) continue;
              const os = slots[c.owner].s, w = quatApply(O.q, 0, c.anchor[0] * os, c.anchor[1] * os, c.anchor[2] * os);
              pt = [O.x + w[0], O.y + w[1], O.z + w[2]];
            }
            const w = present * left; left *= 1 - present;
            wx += pt[0] * w; wy += pt[1] * w; wz += pt[2] * w; wsum += w;
          }
          if (wsum > 0.001) {
            const l = quatApply(inv, 0, (wx / wsum - st.x) / s.s, (wy / wsum - st.y) / s.s, (wz / wsum - st.z) / s.s);
            feetData[o] = l[0]; feetData[o + 1] = l[1]; feetData[o + 2] = l[2]; feetData[o + 3] = st.link * Math.min(1, wsum);
          } else feetData[o + 3] = 0;
        }
      }
      const grounded = st.walk > 0.9 && st.link < 0.05 ? 1 : 0;
      if (st.appear < 0.05) continue;
      workers.add(st.x, st.y, st.z, s.s * st.appear, st.q, 0, st.dist / (CYCLE_LEN * s.s), st.walk, s.seed, st.link, 0.1 + 0.55 * st.link * (s.seed > 0.5 ? 1 : 0), s.layer === 0 ? 1.0 - 0.34 * st.link : s.layer === 1 ? 1.0 - 0.3 * st.link : 1.04 - 0.16 * st.link, useRow, grounded, 1.8);
    }
    feetTex.needsUpdate = true;

    // the traffic
    for (let i = 0; i < traffic.list.length; i++) {
      const a = traffic.list[i];
      traffic.sample(i, u, sm);
      const s = sm[0], held = sm[2];
      if (s < -30 || s > 24) continue;
      trafficPos(a, s, u, held, tp);
      trafficPos(a, s + 0.24, u, held, tn);
      // each picks its own footholds: a little higher, lower, or off line
      const hop = ((a.seed * 13.7) % 1 - 0.36) * 0.24 + Math.sin(s * 5.3 + a.seed * 31) * 0.04;
      const veer = Math.sin(s * 2.9 + a.seed * 57) * 0.35 + ((a.seed * 5.3) % 1 - 0.5) * 0.3;
      tp[1] += hop; tn[1] += hop + (Math.sin((s + 0.24) * 5.3 + a.seed * 31) - Math.sin(s * 5.3 + a.seed * 31)) * 0.034;
      let fx = tn[0] - tp[0], fy = tn[1] - tp[1], fz = tn[2] - tp[2] + veer * 0.24;
      const from = LEAVES2[a.dir > 0 ? 0 : 1];
      if (held > 0.02) {
        // while waiting they turn towards the gap and swing from side to side
        const tx = -from.side, tz = Math.sin(u * (1.5 + a.seed * 2.2) + a.seed * 33) * 0.9, l = Math.hypot(fx, fz) || 1;
        fx = lerp(fx / l, tx, held); fz = lerp(fz / l, tz, held); fy *= 1 - held;
      }
      let ux = 0, uy = 1, uz = 0;
      const onLeafL = (tp[0] - innerX(LEAVES2[0], tp[2])) < 0 ? LEAVES2[0] : (tp[0] - innerX(LEAVES2[1], tp[2])) > 0 ? LEAVES2[1] : null;
      if (onLeafL) {
        const e = 0.22;
        ux = -(leafY2(onLeafL, tp[0] + e, tp[2]) - leafY2(onLeafL, tp[0] - e, tp[2])) / (2 * e) * 0.7;
        uz = -(leafY2(onLeafL, tp[0], tp[2] + e) - leafY2(onLeafL, tp[0], tp[2] - e)) / (2 * e) * 0.7;
        const l = Math.hypot(ux, 1, uz); ux /= l; uy = 1 / l; uz /= l;
      }
      quatFromFU(fx, fy, fz, ux, uy, uz, q, 0);
      const sz = a.c.s * 0.86;
      const field = a.c.soldier ? soldiers : workers;
      field.add(tp[0], tp[1], tp[2], sz, q, 0, sm[1] / (CYCLE_LEN * sz), 1 - held * 0.55, a.seed, 0, a.carry ? 0.45 : 0.12, 1.22, -1, onLeafL ? 1 : 0, 1.15);
      if (a.carry) {
        const p = quatApply(q, 0, 0, 0.14 * sz, 0.57 * sz);
        const kind = i % 4;
        scraps.add(tp[0] + p[0], tp[1] + p[1], tp[2] + p[2], 0.11 * sz, q, kind < 2 ? [0.62, 0.52, 0.34] : [0.34, 0.18, 0.065], [0.7, 0.55, kind === 0 ? 2.1 : 1.5]);
      }
    }
    for (let i = 0; i < guards.length; i++) {
      const g = guards[i], y = leafY2(g.L, g.x, g.z);
      const sway = Math.sin(t * 1.4 + i * 2) * 0.22;
      quatFromFU(g.face[0] + sway * 0.5, 0.06, g.face[1], 0, 1, 0, q, 0);
      soldiers.add(g.x, y + 0.02, g.z, g.s, q, 0, 0.2 + i, 0, 0.13 + i * 0.21, 0, 0.75 + 0.25 * Math.sin(t * 3.3 + i * 4), 1, -1, 1, 1.5);
    }
    workers.end(); soldiers.end(); scraps.end();
  }

  // camera: arrive with the column, watch the first chains, drop beside the span as it grows and slides, then ride across it
  function pose(t) {
    const u = t - T_ACT2;
    const zc = bridgeZ(u);
    const ride = zc + 1.5;
    const pk = [
      [-0.3, [-5.0, 6.9, 2.4]], [0.0, [-4.7, 6.55, 2.1]], [1.15, [-2.25, 3.45, -0.75]], [2.15, [-1.25, 3.15, -0.15]], [3.25, [1.05, 5.1, 3.65]], [4.3, [3.1, 0.7, 4.35]], [4.95, [-0.4, 1.95, 3.6]],
      [5.55, [-3.9, 2.15, -0.35]], [6.35, [-2.0, 1.7, -0.72]], [7.0, [0.3, 1.78, -0.62]], [7.5, [1.5, 1.8, -0.6]]];
    const tk = [
      [-0.3, [-1.1, -0.1, -3.35]], [0.0, [-0.95, -0.1, -3.5]], [1.15, [-0.25, -0.15, -4.05]], [2.15, [0.0, -0.35, -3.95]], [3.25, [0.0, -0.42, -3.0]], [4.3, [-0.1, -0.66, -2.45]], [4.95, [0.15, -0.45, -2.15]],
      [5.55, [0.3, -0.42, -1.75]], [6.35, [1.7, -0.48, -1.66]], [7.0, [4.1, -0.35, -1.4]], [7.5, [5.6, -0.3, -1.25]]];
    const pos = splineN(pk, u, 3), tgt = splineN(tk, u, 3);
    const jx = noise2(t * 1.1, 14.1) * 0.022, jy = noise2(t * 1.4, 19.2) * 0.018;
    const focus = spline1([[0, 8.6], [1.15, 4.65], [2.15, 4.75], [3.25, 8.35], [4.3, 7.25], [4.95, 6.05], [5.55, 4.2], [6.35, 3.3], [7.0, 3.35], [7.5, 3.4]], u);
    return { pos: [pos[0] + jx, pos[1] + jy, pos[2]], target: [tgt[0] + jx * 0.4, tgt[1] + jy * 0.3, tgt[2]], fov: spline1([[0, 34], [2.2, 32], [3.25, 34], [4.3, 33], [4.95, 36], [5.6, 42], [6.4, 49], [7.5, 46]], u), focus, aperture: spline1([[0, 15], [2.2, 17], [3.3, 13], [4.3, 11.5], [5.2, 14], [6.4, 13], [7.5, 13]], u), maxCoc: 25, band: spline1([[0, 0.24], [2.6, 0.3], [3.4, 0.9], [4.5, 0.95], [5.3, 0.26], [7.5, 0.24]], u) };
  }
  function envF(t) {
    const u = t - T_ACT2;
    const dusk = smooth(5.9, 7.4, u);
    const mix3 = (a, b) => a.map((v, i) => lerp(v, b[i], dusk));
    return {
      sunDir: mix3([0.3, 0.74, -0.6], [0.55, 0.45, -0.7]), sunColor: mix3([7.2, 6.0, 4.0], [7.0, 3.9, 1.9]), skyAmb: mix3([0.5, 0.72, 0.72], [0.42, 0.46, 0.66]), groundAmb: mix3([0.17, 0.2, 0.075], [0.18, 0.13, 0.08]),
      envSky: mix3([3.4, 4.1, 3.3], [3.4, 2.6, 2.4]), envCanopy: [0.11, 0.21, 0.075], dapple: [0.17, 0.46, 0.12, 0.72], dappleOfs: [t * 0.03 + 7.7, t * 0.019 + 3.1, 20, 0],
      volDapple: [0.19, 0.57, 0.07, 1],
      fogColor: mix3([0.036, 0.08, 0.056], [0.09, 0.075, 0.1]), fogSun: mix3([0.26, 0.24, 0.11], [0.38, 0.19, 0.08]), fogStart: 14, fogDensity: 0.021, fogBase: -12, fogFalloff: 0.07,
      points: [(() => { const c = pose(t).pos; return { p: [c[0] + 1.6, c[1] + 1.2, c[2] + 0.4], r: 17, c: mix3([6.5, 7.0, 6.0], [7.5, 5.2, 3.8]) }; })(), { p: [1.2, -3.6, -0.9], r: 12, c: mix3([10.5, 12.0, 6.0], [10.0, 7.8, 4.2]) }, { p: [0.4, 2.1, bridgeZ(u) - 3.0], r: 9, c: mix3([26, 25, 17], [30, 17, 8]) }],
      volColor: mix3([1.1, 0.95, 0.56], [1.2, 0.66, 0.3]), volDensity: 0.0165, volBase: -6, volFalloff: 0.06, volMax: 52, volG: 0.5,
      exposure: 1.1 + 0.16 * smooth(5.2, 6.2, u), bloom: 0.055, bloomThresh: 1.5, sat: 1.07, contrast: 0.18, vignette: 0.34,
      shadowTint: [0.94, 1.02, 1.04], highTint: [1.05, 1.0, 0.93], lift: [0.004, 0.008, 0.008],
      aoRadA: 0.2, aoRadB: 0.85, aoPower: 0.74,
    };
  }
  function glows(t) {
    drawMotes(motes, t, [1.05, 0.9, 0.46]);
    for (const g of glints) GLOWS.add(g.x, g.y, g.z, g.s, g.k * 1.25 * (0.85 + 0.15 * Math.sin(t * 2 + g.ph)), g.k * 1.65, g.k * 1.05, 0);
  }
  sky.uFloor.value.set(0.006, 0.012, 0.005);
  const shadow = () => ({ center: V3(0, 0, -0.5), half: 22 });
  console.log(`bridge: ${slots.length} structural slots`);
  return { name: 'bridge', scene, update, pose, env: envF, glows, shadow };
}
