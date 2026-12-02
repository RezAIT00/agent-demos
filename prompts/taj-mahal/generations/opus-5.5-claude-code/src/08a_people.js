// ============================================================================
//  Life I — instanced voxel box system, people, animals
// ============================================================================
const BOXCAP = 60000;
const boxMat = voxelMaterial('inst', { rough: 0.8, bevelW: 0.2, bevelK: 0.6, pixA: 0.05, pixB: 0.2 });
const boxes = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), boxMat, BOXCAP);
boxes.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(BOXCAP * 3), 3);
boxes.castShadow = true; boxes.receiveShadow = true; boxes.frustumCulled = false;
scene.add(boxes);
const BM = boxes.instanceMatrix.array, BC = boxes.instanceColor.array;
let NB = 0;
const lin = (hex) => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };
function boxC(o, col) { BC[o * 3] = col[0]; BC[o * 3 + 1] = col[1]; BC[o * 3 + 2] = col[2]; }
// axis-aligned (heading only)
function box(x, y, z, sx, sy, sz, h, col) {
  if (NB >= BOXCAP) return;
  const c = Math.cos(h), s = Math.sin(h), o = NB * 16;
  BM[o] = c * sx; BM[o + 1] = 0; BM[o + 2] = -s * sx; BM[o + 3] = 0;
  BM[o + 4] = 0; BM[o + 5] = sy; BM[o + 6] = 0; BM[o + 7] = 0;
  BM[o + 8] = s * sz; BM[o + 9] = 0; BM[o + 10] = c * sz; BM[o + 11] = 0;
  BM[o + 12] = x; BM[o + 13] = y; BM[o + 14] = z; BM[o + 15] = 1;
  boxC(NB, col); NB++;
}
// heading h then pitch rx about local x
function boxP(x, y, z, sx, sy, sz, h, rx, col) {
  if (NB >= BOXCAP) return;
  const c = Math.cos(h), s = Math.sin(h), a = Math.cos(rx), b = Math.sin(rx), o = NB * 16;
  BM[o] = c * sx; BM[o + 1] = 0; BM[o + 2] = -s * sx; BM[o + 3] = 0;
  BM[o + 4] = s * b * sy; BM[o + 5] = a * sy; BM[o + 6] = c * b * sy; BM[o + 7] = 0;
  BM[o + 8] = s * a * sz; BM[o + 9] = -b * sz; BM[o + 10] = c * a * sz; BM[o + 11] = 0;
  BM[o + 12] = x; BM[o + 13] = y; BM[o + 14] = z; BM[o + 15] = 1;
  boxC(NB, col); NB++;
}
// heading h then roll rz about local z (forward)
function boxR(x, y, z, sx, sy, sz, h, rz, col) {
  if (NB >= BOXCAP) return;
  const c = Math.cos(h), s = Math.sin(h), a = Math.cos(rz), b = Math.sin(rz), o = NB * 16;
  BM[o] = c * a * sx; BM[o + 1] = b * sx; BM[o + 2] = -s * a * sx; BM[o + 3] = 0;
  BM[o + 4] = -c * b * sy; BM[o + 5] = a * sy; BM[o + 6] = s * b * sy; BM[o + 7] = 0;
  BM[o + 8] = s * sz; BM[o + 9] = 0; BM[o + 10] = c * sz; BM[o + 11] = 0;
  BM[o + 12] = x; BM[o + 13] = y; BM[o + 14] = z; BM[o + 15] = 1;
  boxC(NB, col); NB++;
}
// local->world offset for a parent at (px,pz) with heading h (forward = (sin h, cos h))
const lwx = (px, h, lx, lz) => px + lx * Math.cos(h) + lz * Math.sin(h);
const lwz = (pz, h, lx, lz) => pz - lx * Math.sin(h) + lz * Math.cos(h);
// a limb hanging from a pivot, swung by angle a about the local x axis
function limb(px, py, pz, h, lx, ly, lz, sx, len, sz, a, col) {
  const cy = py + ly - Math.cos(a) * len / 2, cz = lz + Math.sin(a) * len / 2;
  boxP(lwx(px, h, lx, cz), cy, lwz(pz, h, lx, cz), sx, len, sz, h, a, col);
}

// ---------------------------------------------------------------- ground height
function groundY(x, z, ceil = 3) {
  if (x > F.ox && x < F.ox + F.nx * F.s && z > F.oz && z < F.oz + F.nz * F.s) {
    const i = F.ci(x), k = F.ck(z);
    for (let j = Math.min(F.ny - 1, F.cj(ceil)); j >= 0; j--) if (F.get(i, j, k)) return (j + 1) * F.s + F.oy;
  }
  const i = G.ci(x), k = G.ck(z);
  for (let j = Math.min(G.ny - 1, G.cj(ceil)); j >= 0; j--) if (G.get(i, j, k)) return G.oy + j + 1;
  return 0;
}

// ---------------------------------------------------------------- people
const SKIN = ['#8a5a3c', '#9c6646', '#7a4b32', '#a87454', '#6e4430'].map(lin);
const MEN = ['#efe9dd', '#efe9dd', '#e9e1cf', '#e3a23a', '#2f4f9a', '#7a2430', '#2f7a50', '#c88a3a', '#f2f0ea'].map(lin);
const WOMEN = ['#c8282c', '#e0558c', '#ef8a1e', '#f0c830', '#2f8a58', '#7a3a9a', '#d23a5a', '#1f6a8a'].map(lin);
const TURBAN = ['#f2efe6', '#f2efe6', '#e8a020', '#c8302c', '#f0d040', '#d6508c', '#2f8a58', '#e06a20'].map(lin);
const COURT = ['#e8c050', '#f4f0e6', '#7a3a9a', '#2a7a6a', '#c8302c', '#e8a020'].map(lin);
const DHOTI = ['#f0ebe0', '#e8e0cc', '#d8cdb4'].map(lin);
const C_STEEL = lin('#8a8c90'), C_GOLD = lin('#e8b048'), C_POT = lin('#b8643c'), C_BRASS = lin('#d8a040'), C_DARK = lin('#2a2420'), C_WOOD = lin('#6e4a2c');
const C_BAMBOO = lin('#c9a866'), C_WATERSKIN = lin('#5a3c26'), C_SPEAR = lin('#b0b0b0');
function mkStyle(kind) {
  const skin = pick(SKIN);
  if (kind === 'woman') { const s = pick(WOMEN); return { skin, top: s, bot: s, hat: rng() < 0.7 ? pick(WOMEN) : s, ht: 2 }; }
  if (kind === 'court') return { skin, top: pick(COURT), bot: pick([lin('#f4f0e6'), lin('#c8302c'), lin('#2a2a5a')]), hat: pick(TURBAN), ht: 1, sash: C_GOLD };
  if (kind === 'soldier') return { skin, top: pick([lin('#a8282c'), lin('#2f6a3a'), lin('#c86a20')]), bot: lin('#ece6da'), hat: rng() < 0.5 ? C_STEEL : pick(TURBAN), ht: 1, item: 'spear' };
  if (kind === 'worker') return { skin, top: rng() < 0.4 ? skin : pick(DHOTI), bot: pick(DHOTI), hat: pick(TURBAN), ht: rng() < 0.8 ? 1 : 0 };
  return { skin, top: pick(MEN), bot: rng() < 0.6 ? pick(DHOTI) : pick(MEN), hat: pick(TURBAN), ht: rng() < 0.85 ? 1 : 0 };
}
const randomStyle = () => (rng() < 0.38 ? mkStyle('woman') : mkStyle('man'));
// pose: 0 walk, 1 idle, 2 beat cloth, 3 hammer, 4 crouch, 5 kite (arm up), 6 sit, 7 polish, 8 carry pot, 9 row(seated, arms fwd)
function person(x, y, z, h, st, pose, ph, extra) {
  const walk = pose === 0 || pose === 8;
  const sw = walk ? Math.sin(ph) * 0.55 : 0;
  const bob = walk ? Math.abs(Math.cos(ph)) * 0.1 : 0;
  let hip = 1.1, lean = 0;
  if (pose === 4 || pose === 7) { hip = 0.55; lean = pose === 7 ? 0.35 + 0.1 * Math.sin(ph * 2) : 0.25 + 0.15 * Math.sin(ph); }
  if (pose === 6 || pose === 9) hip = 0.45;
  const by = y + hip + bob;
  // legs
  if (pose === 6 || pose === 9) {
    limb(x, y + 0.45, z, h, 0.17, 0.2, 0, 0.3, 1.0, 0.32, 1.45, st.bot);
    limb(x, y + 0.45, z, h, -0.17, 0.2, 0, 0.3, 1.0, 0.32, 1.45, st.bot);
  } else if (pose === 4 || pose === 7) {
    limb(x, y + 0.55, z, h, 0.17, 0, 0.1, 0.3, 0.6, 0.32, 0.9, st.bot);
    limb(x, y + 0.55, z, h, -0.17, 0, 0.1, 0.3, 0.6, 0.32, 0.9, st.bot);
  } else {
    limb(x, y + bob, z, h, 0.17, 1.1, 0, 0.3, 1.1, 0.32, sw, st.bot);
    limb(x, y + bob, z, h, -0.17, 1.1, 0, 0.3, 1.1, 0.32, -sw, st.bot);
  }
  // torso (leans forward for some poses)
  const tl = lean;
  const tcz = Math.sin(tl) * 0.5;
  boxP(lwx(x, h, 0, tcz), by + Math.cos(tl) * 0.5, lwz(z, h, 0, tcz), 0.76, 1.0, 0.5, h, tl, st.top);
  if (st.sash) box(lwx(x, h, 0, tcz), by + 0.15, lwz(z, h, 0, tcz), 0.8, 0.14, 0.54, h, st.sash);
  const shy = by + Math.cos(tl) * 0.95, shz = Math.sin(tl) * 0.95;
  // arms
  let aL = -sw * 0.8, aR = sw * 0.8;
  if (pose === 2) { const k = Math.sin(ph); aL = aR = -1.2 - 1.6 * Math.max(0, k); }
  else if (pose === 3) { aR = -1.0 - 1.4 * Math.max(0, Math.sin(ph)); aL = -0.5; }
  else if (pose === 5) { aR = -2.7 + 0.15 * Math.sin(ph); aL = -0.8; }
  else if (pose === 7) { aL = aR = -0.9 - 0.3 * Math.sin(ph * 2); }
  else if (pose === 8) { aR = -2.9; aL = sw * 0.8; }
  else if (pose === 9) { aL = aR = -1.3 - 0.6 * Math.sin(ph); }
  else if (pose === 1) { aL = 0.1 * Math.sin(ph); aR = -0.1 * Math.sin(ph * 0.7); }
  else if (pose === 4) { aL = aR = -0.9 - 0.2 * Math.sin(ph); }
  limb(x, shy, z, h, 0.5, 0, shz, 0.22, 0.88, 0.24, aR, pose === 2 ? st.top : st.skin);
  limb(x, shy, z, h, -0.5, 0, shz, 0.22, 0.88, 0.24, aL, pose === 2 ? st.top : st.skin);
  // head + headwear
  const hy = shy + 0.33, hz = shz + Math.sin(tl) * 0.2;
  const hx = lwx(x, h, 0, hz), hzw = lwz(z, h, 0, hz);
  box(hx, hy, hzw, 0.56, 0.56, 0.56, h, st.skin);
  if (st.ht === 1) box(hx, hy + 0.36, hzw, 0.66, 0.3, 0.66, h, st.hat);
  else if (st.ht === 2) { box(lwx(x, h, 0, hz - 0.08), hy + 0.12, lwz(z, h, 0, hz - 0.08), 0.64, 0.66, 0.56, h, st.hat); }
  // carried items
  if (pose === 8) box(hx, hy + 0.62, hzw, 0.6, 0.55, 0.6, h, extra === 'brass' ? C_BRASS : C_POT);
  if (pose === 2) { const k = Math.max(0, Math.sin(ph)); const cz = 0.4 + 0.5 * (1 - k); box(lwx(x, h, 0, cz + 0.6), shy + 0.2 + 1.3 * k, lwz(z, h, 0, cz + 0.6), 0.9, 0.12, 1.2, h, extra || st.top); }
  if (pose === 3) { const k = Math.max(0, Math.sin(ph)); box(lwx(x, h, 0.5, 0.6 + 0.3 * k), shy + 0.4 + 0.5 * k, lwz(z, h, 0.5, 0.6 + 0.3 * k), 0.18, 0.18, 0.45, h, C_DARK); }
  if (st.item === 'spear' && pose !== 6) box(lwx(x, h, 0.62, 0.15), y + 2.1, lwz(z, h, 0.62, 0.15), 0.1, 4.2, 0.1, h, C_SPEAR);
  if (extra === 'banner') {
    box(lwx(x, h, 0.62, 0.15), y + 3.2, lwz(z, h, 0.62, 0.15), 0.12, 6.4, 0.12, h, C_WOOD);
    const wv = Math.sin(ph * 0.6) * 0.3;
    boxR(lwx(x, h, 0.62 + 0.9, 0.15 - 0.0), y + 5.6, lwz(z, h, 0.62 + 0.9, 0.15), 1.7, 1.2, 0.08, h + Math.PI / 2 + wv, 0, st.banner || C_GOLD);
  }
  if (extra === 'skin') box(lwx(x, h, -0.1, -0.45), shy - 0.35, lwz(z, h, -0.1, -0.45), 0.7, 0.8, 0.5, h, C_WATERSKIN);
}

// ---------------------------------------------------------------- walkers
const WALKERS = [];
function polyLen(pts) { let L = 0; for (let i = 1; i < pts.length; i++) L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); return L; }
function polyAt(pts, s) {
  for (let i = 1; i < pts.length; i++) {
    const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    if (s <= l || i === pts.length - 1) { const t = l > 0 ? clamp(s / l, 0, 1) : 0; return [lerp(pts[i - 1][0], pts[i][0], t), lerp(pts[i - 1][1], pts[i][1], t), Math.atan2(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])]; }
    s -= l;
  }
  return [pts[0][0], pts[0][1], 0];
}
function addWalker(pts, o = {}) {
  const L = polyLen(pts);
  if (L < 2) return;
  WALKERS.push({ pts, L, sp: o.speed ?? R(0.9, 1.5), s0: o.s0 ?? R(0, 2 * L), st: o.style ?? randomStyle(), lat: o.lat ?? R(-0.8, 0.8), ceil: o.ceil ?? 3, pose: o.pose ?? 0, extra: o.extra, loop: o.loop });
}
function drawWalkers(t) {
  for (const w of WALKERS) {
    let s = w.s0 + w.sp * t, back = false;
    if (w.loop) s = ((s % w.L) + w.L) % w.L;
    else { s = ((s % (2 * w.L)) + 2 * w.L) % (2 * w.L); if (s > w.L) { s = 2 * w.L - s; back = true; } }
    const [x0, z0, hh] = polyAt(w.pts, s);
    const h = back ? hh + Math.PI : hh;
    const x = x0 + Math.cos(hh) * w.lat, z = z0 - Math.sin(hh) * w.lat;
    const y = groundY(x, z, w.ceil);
    person(x, y, z, h, w.st, w.pose, (w.s0 + w.sp * t) * 3.4, w.extra);
  }
}
// people standing / working in place
const IDLERS = [];
function addIdler(x, z, o = {}) { IDLERS.push({ x, z, y: o.y, h: o.h ?? R(0, TAU), st: o.style ?? randomStyle(), pose: o.pose ?? 1, ph0: R(0, TAU), rate: o.rate ?? R(1.2, 2.2), ceil: o.ceil ?? 3, extra: o.extra }); }
function drawIdlers(t) {
  for (const p of IDLERS) {
    const y = p.y ?? groundY(p.x, p.z, p.ceil);
    person(p.x, y, p.z, p.h, p.st, p.pose, p.ph0 + t * p.rate * TAU * 0.5, p.extra);
  }
}

// ---------------------------------------------------------------- animal models (meshed voxel bodies, animated legs)
const modelMat = voxelMaterial('merged', { bevelW: 0.18, bevelK: 0.7, pixA: 0.1, pixB: 0.35 });
function ellip(x, y, z, cx, cy, cz, rx, ry, rz) { return ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 + ((z - cz) / rz) ** 2 < 1; }
// elephant in half-unit voxels; origin at body centre-bottom (model x centred)
function elephantGeo(cloth, trim, lead) {
  const NX = 16, NY = 36, NZ = 30, ox = 8, oz = 13;
  return buildModel(NX, NY, NZ, (g) => {
    for (let j = 0; j < NY; j++) for (let k = 0; k < NZ; k++) for (let i = 0; i < NX; i++) {
      const x = i + 0.5 - ox, y = j + 0.5, z = k + 0.5 - oz;
      let m = 0;
      if (ellip(x, y, z, 0, 9.5, 0, 4.2, 4.3, 7.6)) m = C.elephant;
      if (ellip(x, y, z, 0, 10.5, 8, 3.4, 3.6, 3.2)) m = C.elephant;
      if (Math.abs(x) > 2.6 && Math.abs(x) < 4.4 && ellip(Math.abs(x), y, z, 3.4, 10.5, 6.8, 1.2, 3.4, 2.8)) m = C.elephantD;
      // trunk
      { const tz = 10.4 + Math.max(0, 7 - y) * 0.18, ty = y; if (ty > 1 && ty < 9 && Math.hypot(x, z - tz) < 1.25 - (9 - ty) * 0.04) m = C.elephant; }
      // tusks
      if (Math.abs(Math.abs(x) - 1.6) < 0.6 && y > 6 && y < 7.5 && z > 9 && z < 12.5 - (7.5 - y)) m = C.ivory;
      if (z < -7 && z > -8 && Math.abs(x) < 0.6 && y > 4 && y < 9) m = C.elephantD;
      // caparison over the back and flanks, gold border
      if (m === C.elephant && z > -6.5 && z < 6 && y > 6.5 && (Math.abs(x) > 2.4 || y > 12.5)) m = (y < 7.5) ? trim : ((Math.floor(y) + Math.floor(z)) % 4 === 0 ? trim : cloth);
      // painted forehead
      if (m === C.elephant && z > 10 && y > 9 && y < 14 && Math.abs(x) < 2.6) m = ((Math.floor(x + 3) + Math.floor(y)) % 3 === 0) ? C.clothY : ((Math.floor(y) % 2) ? C.clothR : C.elephant);
      // howdah
      const hy = y - 13.5;
      if (Math.abs(x) < 3.6 && Math.abs(z + 0.5) < 3.6 && hy >= 0 && hy < 3.5) {
        const wall = Math.abs(x) > 2.6 || Math.abs(z + 0.5) > 2.6;
        if (hy < 1) m = C.gold; else if (wall) m = (hy < 2.5 || (Math.floor(x + z + 9) % 2 === 0)) ? C.gold : 0; else if (hy < 1.5) m = C.clothR;
      }
      if (lead) {
        if (Math.abs(Math.abs(x) - 3) < 0.6 && Math.abs(Math.abs(z + 0.5) - 3) < 0.6 && hy >= 3.5 && hy < 9) m = C.gold;
        const dr = 4.4 * Math.sqrt(Math.max(0, 1 - ((hy - 9) / 5.2) ** 2)) * (hy > 9 ? 1 - (hy - 9) * 0.06 : 1);
        if (hy >= 9 && hy < 15.5 && Math.hypot(x, z + 0.5) < dr) m = (hy < 10) ? C.clothR : C.gold;
        if (hy >= 15.5 && hy < 18 && Math.hypot(x, z + 0.5) < 0.7) m = C.gold;
      }
      if (m) g.set(i, j, k, m);
    }
  });
}
function quadrupedGeo(kind) {
  // horse / camel / bullock — half-unit voxels, origin centre-bottom
  const NX = 10, NY = 22, NZ = 22, ox = 5, oz = 10;
  const col = kind === 'camel' ? C.camel : kind === 'bull' ? C.bullock : kind === 'horseW' ? C.horseW : C.horse;
  return buildModel(NX, NY, NZ, (g) => {
    for (let j = 0; j < NY; j++) for (let k = 0; k < NZ; k++) for (let i = 0; i < NX; i++) {
      const x = i + 0.5 - ox, y = j + 0.5, z = k + 0.5 - oz;
      let m = 0;
      if (kind === 'camel') {
        if (ellip(x, y, z, 0, 10, 0, 2.2, 2.3, 5)) m = col;
        if (ellip(x, y, z, 0, 13, -0.5, 1.8, 2.2, 2.6)) m = col;
        if (Math.abs(x) < 0.9 && z > 3.5 && z < 7.5 && y > 9 && y < 9 + (z - 3.5) * 1.4 + 1.5) m = col;
        if (ellip(x, y, z, 0, 15, 8, 1, 1.1, 1.8)) m = col;
        if (ellip(x, y, z, 0, 12.3, -0.5, 2.6, 1.0, 2.2)) m = C.clothR;
      } else if (kind === 'bull') {
        if (ellip(x, y, z, 0, 6.5, 0, 2.3, 2.4, 4.6)) m = col;
        if (ellip(x, y, z, 0, 9, 2.5, 1.4, 1.2, 1.2)) m = col;
        if (ellip(x, y, z, 0, 7, 5.6, 1.4, 1.5, 1.6)) m = col;
        if (Math.abs(Math.abs(x) - 1.2) < 0.5 && y > 8 && y < 10 && z > 5 && z < 6) m = C.trunk;
      } else {
        if (ellip(x, y, z, 0, 7.5, 0, 1.9, 2.0, 4.4)) m = col;
        if (Math.abs(x) < 0.9 && z > 3 && z < 6 && y > 7 && y < 7.5 + (z - 3) * 1.5 + 1.5) m = col;
        if (ellip(x, y, z, 0, 11.5, 6.4, 0.9, 1.1, 1.9)) m = col;
        if (Math.abs(x) < 0.6 && z > 2 && z < 4.5 && y > 9 && y < 11.5) m = C.woodD;   // mane
        if (z < -4 && z > -5.5 && Math.abs(x) < 0.6 && y > 4 && y < 8) m = C.woodD;      // tail
        if (ellip(x, y, z, 0, 9.4, -0.5, 2.1, 0.7, 1.8)) m = C.clothR;                 // saddle cloth
      }
      if (m) g.set(i, j, k, m);
    }
  });
}
const ANIM_GEO = {};
function animalMesh(geo) { const m = new THREE.Mesh(geo, modelMat); m.scale.setScalar(0.5); m.castShadow = m.receiveShadow = true; scene.add(m); return m; }
function placeModel(mesh, x, y, z, h, pitch = 0, roll = 0) {
  mesh.position.set(x, y, z); mesh.rotation.set(pitch, h, roll, 'YXZ');
}
