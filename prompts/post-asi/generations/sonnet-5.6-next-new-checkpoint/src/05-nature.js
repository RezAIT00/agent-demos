// ───────────────────────── trees and vegetation ─────────────────────────
const LEAF = [
  ['#3fa844', '#55bd45', '#2f9440'], ['#6cc63c', '#87d444', '#55ae36'], ['#2f9d63', '#40b574', '#238a56'],
  ['#ff9cc4', '#ffbcd8', '#f57cae'], ['#fff1f4', '#ffd9e6', '#ffffff'], ['#f4bc34', '#ffd458', '#e69a22'], ['#f07a38', '#ff9a4c', '#dc5f2c'], ['#9f86ea', '#bda8ff', '#8a6cd8'],
];
let LEAFC, PINEC, TRUNKC;
function initTreeColors() {
  LEAFC = LEAF.map((s) => s.map((h) => col(h, { j: 0.09 })));
  PINEC = ['#1f7a4a', '#2a8c52', '#176a43', '#339a55'].map((h) => col(h, { j: 0.09 }));
  TRUNKC = ['#7a4e33', '#8a5a3a', '#6a422c'].map((h) => col(h));
}
const pickC = (arr, x, y, z) => arr[(hash3(x, y, z) * arr.length) | 0];
function roundTree(x, z, size, kind, r) {
  const g = groundY(x, z);
  if (g < -900) return;
  const th = Math.round(2 + size * 1.4);
  G.box(x, g, z, x + 1, g + th, z + 1, TRUNKC[0]);
  const lc = LEAFC[kind];
  const R = 1.5 + size * 1.25;
  G.ellipsoid(x + 0.5, g + th + R * 0.55, z + 0.5, R, R * 0.92, R, (a, b, c) => pickC(lc, a, b, c));
  if (size > 0.8) for (let k = 0; k < 3; k++) G.ellipsoid(x + 0.5 + r.range(-R, R) * 0.7, g + th + r.range(0, R), z + 0.5 + r.range(-R, R) * 0.7, R * 0.58, R * 0.52, R * 0.58, (a, b, c) => pickC(lc, a, b, c));
}
function pineTree(x, z, h) {
  const g = groundY(x, z);
  if (g < -900) return;
  G.box(x, g, z, x + 1, g + 2, z + 1, TRUNKC[2]);
  for (let y = 0; y < h; y++) {
    const u = y / h;
    const rr = (1 - u) * (h * 0.3) + 0.45 - (y % 3 === 2 ? 0.8 : 0);
    G.cyl(x + 0.5, z + 0.5, Math.max(0.6, rr), g + 2 + y, g + 3 + y, (a, b, c) => pickC(PINEC, a, b, c));
  }
  if (g > 20) G.set(x, g + 2 + h, z, TC.snow[0]);
}
function redwood(x, z, h, tr, r) {
  const g = groundY(x, z);
  if (g < -900) return;
  const bark = ['#75402f', '#653527', '#834a36'].map((c) => col(c, { j: 0.09 }));
  const canopy = ['#1d6b3f', '#277a45', '#145c38', '#34884a'].map((c) => col(c, { j: 0.09 }));
  for (let y = -2; y < h * 0.9; y++) {
    const rr = tr * (1 - 0.55 * Math.max(0, y) / h) + (y < 3 ? (3 - y) * 0.4 : 0);
    G.cyl(x, z, rr, g + y, g + y + 1, (a, b, c) => pickC(bark, a, (b / 4) | 0, c));
  }
  for (let y = Math.round(h * 0.36); y < h; y++) {
    const u = (y - h * 0.36) / (h * 0.64);
    const layer = (y % 4) < 2;
    const rr = (1 - u) * (tr * 3.1) + 1.0 + (layer ? 0.9 : -0.9) + r.range(-0.4, 0.4);
    const ox = r.range(-0.5, 0.5), oz = r.range(-0.5, 0.5);
    if (rr > 0.6) G.cyl(x + ox, z + oz, rr, g + y, g + y + 1, (a, b, c) => pickC(canopy, a, b, c), layer ? -1 : Math.max(-1, rr - 2.4));
  }
  G.box(x - 0.5, g + h, z - 0.5, x + 0.5, g + h + 2, z + 0.5, canopy[1]);
}

const REDWOODS = [];
function buildValley() {
  const V = L.valley, r = mulberry32(1200);
  // redwood stand wrapping the back and flanks of the reserve
  let tries = 0;
  while (REDWOODS.length < 22 && tries++ < 4000) {
    const a = r.range(Math.PI * 1.04, Math.PI * 1.96);
    const d = r.range(V.r * 0.66, V.r * 1.15);
    const x = Math.round(V.x + Math.cos(a) * d), z = Math.round(V.z + Math.sin(a) * d * 0.9);
    if (!isFree(x, z) || coastDist(x, z) < 5) continue;
    if (REDWOODS.some((q) => Math.hypot(q.x - x, q.z - z) < 7.2)) continue;
    if (Math.hypot(x + 92, z + 60) < 15) continue; // keep clear of the arcology tree
    const h = Math.round(r.range(19, 31) * (z < V.z - 12 ? 1.12 : 0.82));
    REDWOODS.push({ x, z });
    redwood(x, z, h, r.range(1.5, 2.4), r);
    reserve(x, z, 4);
  }
  // reflecting watering pool
  const px = V.x + 14, pz = V.z - 10;
  for (let dz = -8; dz <= 8; dz++) for (let dx = -12; dx <= 12; dx++) {
    const d = Math.hypot(dx / 11, dz / 7) + (noise2((px + dx) / 4, (pz + dz) / 4) - 0.5) * 0.35;
    const X = px + dx, Z = pz + dz, i = ci(X, Z);
    if (i < 0 || H[i] < -900 || WL[i] !== -999) continue;
    const base = 2;
    if (d < 1) {
      for (let y = -3; y < 24; y++) G.set(X, y, Z, y < base - 2 ? TC.dirt[0] : y === base - 2 ? TC.bed[0] : 0);
      H[i] = base - 2; WL[i] = base; RES[i] = 1;
    } else if (d < 1.4) {
      for (let y = -3; y < 24; y++) G.set(X, y, Z, y < base - 1 ? TC.dirt[0] : y === base - 1 ? (hash2(X, Z) < 0.5 ? TC.sand[1] : TC.grass[2]) : y === base ? (hash2(Z, X) < 0.25 ? TC.rock[0] : 0) : 0);
      H[i] = base;
    }
  }
  // timber lookout deck at the edge of the reserve
  const dx0 = V.x + 38, dz0 = V.z + 14;
  const g = groundY(dx0, dz0) + 3;
  const wood = col('#b9824f', { j: 0.08 }), wood2 = col('#8d5c36');
  G.box(dx0 - 5, g, dz0 - 4, dx0 + 5, g + 1, dz0 + 4, wood);
  for (const [a, c] of [[-5, -4], [4, -4], [-5, 3], [4, 3], [-1, 3], [-5, 0]]) G.box(dx0 + a, g - 6, dz0 + c, dx0 + a + 1, g, dz0 + c + 1, wood2);
  for (let a = -5; a < 5; a += 2) { G.set(dx0 + a, g + 1, dz0 - 4, wood2); G.set(dx0 - 5, g + 1, dz0 + a * 0.7, wood2); }
  for (let i = 0; i < 6; i++) spot('watch', dx0 - 3.8 + (i % 3) * 2.8, g + 1, dz0 - 2 + Math.floor(i / 3) * 2.8, -Math.PI / 2 - 0.4);
  reserve(dx0, dz0, 6);
}

const WILLOW_SPOTS = [];
// [x, z, rx, rz]: no trees or shrubs here (people and flowers still welcome)
const KEEPCLEAR = [
  [L.fusion.x, L.fusion.z + 8, 25, 30], [L.museum.x, L.museum.z + 6, 25, 28], [L.amphi.x, L.amphi.z + 4, 27, 27],
  [L.chess.x, L.chess.z + 8, 19, 27], [L.amphi.x, L.amphi.z + 18, 28, 24], [L.build.x, L.build.z + 8, 22, 28], [L.fab.x + 2, L.fab.z + 4, 15, 18],
  [L.library.x, L.library.z + 6, 15, 19], [L.valley.x + 4, L.valley.z + 14, 40, 38], [L.elevator.x, L.elevator.z + 4, 21, 24],
  [L.solar.x, L.solar.z + 6, 28, 24], [L.plateau.x, L.plateau.z + 34, 17, 16],
];
const kept = (x, z) => KEEPCLEAR.some(([cx, cz, rx, rz]) => ((x - cx) / rx) ** 2 + ((z - cz) / rz) ** 2 < 1);
function buildForests() {
  const r = mulberry32(2024);
  const placed = [];
  const tooClose = (x, z, d) => placed.some((p) => Math.hypot(p.x - x, p.z - z) < d);
  const clearAround = (x, z, rad) => {
    for (const [ax, az] of [[0, 0], [rad, 0], [-rad, 0], [0, rad], [0, -rad]]) {
      const i = ci(x + ax, z + az);
      if (i < 0 || H[i] < -900 || RES[i] || WL[i] !== -999 || SF[i] === SURF.path || SF[i] === SURF.soil || SF[i] === SURF.ice) return false;
    }
    return true;
  };
  // conifers on the mountain flanks
  for (let n = 0; n < 5000 && placed.length < 180; n++) {
    const x = Math.round(r.range(-166, 112)), z = Math.round(r.range(-104, -44));
    const h = groundY(x, z);
    if (h < 3 || h > 29 || !clearAround(x, z, 2) || tooClose(x, z, 4.6) || coastDist(x, z) < 4 || kept(x, z)) continue;
    if (fbm2(x / 17, z / 17, 3) < 0.42) continue;
    placed.push({ x, z }); pineTree(x, z, r.int(5, 9));
  }
  // mixed woodland, orchards and blossom groves
  let count = 0;
  for (let n = 0; n < 30000 && count < 330; n++) {
    const x = Math.round(r.range(-180, 180)), z = Math.round(r.range(-70, 94));
    if (!clearAround(x, z, 2) || tooClose(x, z, 5.6) || coastDist(x, z) < 4 || kept(x, z)) continue;
    const h = groundY(x, z);
    if (h > 24) continue;
    const i = ci(x, z);
    if (SF[i] === SURF.sand) continue;
    const grove = fbm2(x / 26 + 7, z / 26 + 3, 3);
    const inValley = Math.hypot(x - L.valley.x, z - L.valley.z) < L.valley.r - 8;
    if (inValley) continue;
    const front = z > 20;
    if (grove < (front ? 0.54 : 0.44) && r() > 0.07) continue;
    const kn = fbm2(x / 33 + 70, z / 33, 3);
    let kind = r() < 0.55 ? 0 : r() < 0.6 ? 1 : 2;
    if (kn > 0.66) kind = r() < 0.7 ? 3 : 4;
    else if (kn < 0.36) kind = r() < 0.7 ? 5 : 6;
    else if (r() < 0.04) kind = 7;
    const size = front ? r.range(0.35, 0.85) : r.range(0.5, 1.25);
    placed.push({ x, z }); count++;
    if (kind <= 2 && r() < 0.16) pineTree(x, z, r.int(4, 7));
    else roundTree(x, z, size, kind, r);
  }
  // palms along the beach
  const pc = ['#3fb64a', '#5fcb52'].map((c) => col(c));
  let palms = 0;
  for (let n = 0; n < 3000 && palms < 17; n++) {
    const x = Math.round(r.range(-86, 16)), z = Math.round(r.range(32, 72));
    const i = ci(x, z);
    if (i < 0 || SF[i] !== SURF.sand || WL[i] !== -999 || RES[i] || tooClose(x, z, 7)) continue;
    const dl = distPoly(x, z, LAGOON);
    if (dl < 5 || CD[i] < 7) continue;
    const g = H[i], h = r.int(6, 9), lx = r.range(-2, 2);
    let tx = x, tz = z;
    for (let y = 0; y < h; y++) { tx = x + Math.round(lx * (y / h) ** 2); G.set(tx, g + y, tz, TRUNKC[1]); }
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * TAU + r();
      for (let s = 0; s <= 4; s++) G.set(Math.floor(tx + 0.5 + Math.cos(a) * s), g + h - (s > 2 ? s - 2 : 0), Math.floor(tz + 0.5 + Math.sin(a) * s), pc[s & 1]);
    }
    G.set(tx, g + h, tz, pc[0]);
    placed.push({ x, z }); palms++;
  }
  // shrubs and boulders
  for (let n = 0; n < 5200; n++) {
    const x = Math.round(r.range(-184, 184)), z = Math.round(r.range(-104, 98));
    const i = ci(x, z);
    if (i < 0 || H[i] < -900 || RES[i] || WL[i] !== -999 || SF[i] === SURF.path || SF[i] === SURF.soil || SF[i] === SURF.ice) continue;
    const g = H[i];
    if (G.get(x, g, z)) continue;
    if (SF[i] === SURF.rock || SF[i] === SURF.snow) { if (r() < 0.1) G.set(x, g, z, TC.rock[r.int(0, 3)]); continue; }
    if (SF[i] === SURF.sand) { if (r() < 0.02) G.set(x, g, z, TC.rock[2]); continue; }
    if (r() < 0.13 && !kept(x, z)) {
      const lc = LEAFC[r() < 0.8 ? r.int(0, 2) : r.int(3, 6)];
      G.set(x, g, z, lc[r.int(0, 2)]);
      if (r() < 0.3) G.set(x + 1, g, z, lc[r.int(0, 2)]);
    }
  }
}

// small flowers, grass tufts and reeds at half-voxel resolution
function buildMeadows() {
  const r = mulberry32(3333);
  const m = new VModel();
  const heads = ['#ffffff', '#ffd23a', '#ff6f9f', '#b98cff', '#ff8c3a', '#ff4f5e', '#7fd4ff'].map((c) => col(c, { j: 0.02 }));
  const blade = ['#58bd3a', '#7fd046', '#9ad94f'].map((c) => col(c));
  const reed = col('#b7c95a'), reedTip = col('#8a5a34');
  const put = (x, z, kind) => {
    const g = groundY(x, z);
    const X = Math.floor(x * 2), Z = Math.floor(z * 2), Y = g * 2;
    if (G.get(Math.floor(x), g, Math.floor(z))) return;
    if (kind === 'flower') { m.set(X, Y, Z, blade[0]); m.set(X, Y + 1, Z, heads[(fbm2(x / 9, z / 9, 2) * 23 + r() * 1.6 | 0) % heads.length]); }
    else if (kind === 'tuft') { const c = r.pick(blade); m.set(X, Y, Z, c); if (r() < 0.5) m.set(X + 1, Y, Z, c); }
    else { const h = r.int(2, 5); for (let y = 0; y < h; y++) m.set(X, Y + y, Z, reed); m.set(X, Y + h, Z, reedTip); }
  };
  for (let n = 0; n < 60000; n++) {
    const x = r.range(-186, 186), z = r.range(-105, 100);
    const i = ci(x, z);
    if (i < 0 || H[i] < -900 || RES[i] || WL[i] !== -999 || SF[i] !== SURF.grass) continue;
    const meadow = fbm2(x / 17 + 90, z / 17, 3);
    const inValley = Math.hypot(x - L.valley.x, z - L.valley.z) < L.valley.r;
    if (meadow > (inValley ? 0.4 : 0.56)) { if (r() < (inValley ? 0.55 : 0.34)) put(x, z, 'flower'); else put(x, z, 'tuft'); }
    else if (r() < 0.12) put(x, z, 'tuft');
    // reeds on the river banks
    if (r() < 0.14 && (waterAt(x + 1.5, z) !== -999 || waterAt(x - 1.5, z) !== -999 || waterAt(x, z + 1.5) !== -999)) put(x, z, 'reed');
  }
  modelMesh(m, 0.5, { cast: false });
}

// ───────────────────────── hanging roots and flowering vines ─────────────────────────
function buildVines() {
  const r = mulberry32(808);
  const greens = ['#3f9a3c', '#57b441', '#2f8537', '#72c648'].map((c) => col(c));
  const blooms = ['#ffffff', '#b48cff', '#ffd24a', '#ffffff', '#d58cff'].map((c) => col(c, { j: 0.02 }));
  const root = ['#8a6244', '#6e4c36', '#a57c58'].map((c) => col(c));
  const geos = [];
  const s = 0.6;
  const strand = (ax, ay, az, len, kind, nx, nz) => {
    const m = new VModel();
    let x = 0, z = 0;
    const n = Math.round(len / s);
    const bloom = r.pick(blooms);
    const flowering = r() < 0.55;
    for (let i = 0; i < n; i++) {
      if (r() < 0.22) x += r.sign();
      if (r() < 0.22) z += r.sign();
      if (kind === 'root') {
        const c = root[(i / 5 | 0) % 3];
        m.set(x, -i, z, c);
        if (i < n * 0.35) m.set(x + 1, -i, z, c);
        if (r() < 0.07) m.set(x + r.sign(), -i, z, c);
      } else {
        m.set(x, -i, z, r.pick(greens));
        if (r() < 0.55) m.set(x + r.sign(), -i, z, r.pick(greens));
        if (r() < 0.2) m.set(x, -i, z + 1, r.pick(greens));
        if (flowering && r() < 0.24) m.set(x + r.sign(), -i, z + r.sign(), bloom);
      }
    }
    for (const part of meshVox(m, { scale: s, origin: [ax, ay, az] })) {
      const g = part.geo;
      const pos = g.attributes.position;
      const sw = new Float32Array(pos.count);
      for (let i = 0; i < pos.count; i++) sw[i] = clamp((ay - pos.getY(i)) / 14, 0, 1.3);
      g.setAttribute('sway', new THREE.BufferAttribute(sw, 1));
      geos.push(g);
    }
  };
  // drip off the rim
  for (let d = 0; d < COAST.total; d += 2.1) {
    const u = d / COAST.total;
    const c = COAST.at(u);
    const dens = fbm2(d / 23, 3.3, 3);
    if (r() > dens * 1.45 - 0.12) continue;
    let s2 = -4;
    while (s2 < 12 && !onLand(c.x + c.nx * s2, c.z + c.nz * s2)) s2 += 0.5;
    const x = c.x + c.nx * s2, z = c.z + c.nz * s2;
    const h = groundY(x, z);
    if (h < -900 || waterAt(x, z) !== -999 || h > 24) continue;
    const ox = x - c.nx * 0.9, oz = z - c.nz * 0.9;
    strand(ox, h - 0.4, oz, r.range(3, 6) + (r() < 0.2 ? r.range(6, 14) : 0), 'vine', c.nx, c.nz);
    // a tuft of greenery spilling over the lip
    for (let k = 0; k < 4; k++) if (r() < 0.7) strand(ox + r.range(-1.4, 1.4), h - 0.2, oz + r.range(-0.6, 0.6), r.range(1.2, 2.6), 'vine', c.nx, c.nz);
  }
  // long bare roots from the ledges below
  for (let k = 0; k < 150; k++) {
    const u = r();
    const h = cliffHit(u, r.int(-30, -8));
    if (!h) continue;
    strand(h.x + 0.5 + h.nx * 0.9, h.y + 0.5, h.z + 0.5 + h.nz * 0.9, r.range(6, 19), 'root', h.nx, h.nz);
  }
  const merged = mergeGeometries(geos, false);
  const mat = patchAO(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }), (sh) => {
    sh.uniforms.phase = U.phase;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float sway;\nuniform float phase;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        transformed.x += sway*0.55*sin(6.28318*(phase*3.0) + position.x*0.21 + position.z*0.13);
        transformed.z += sway*0.38*sin(6.28318*(phase*4.0) + position.x*0.37);`);
  });
  mat.customProgramCacheKey = () => 'vines';
  const mesh = new THREE.Mesh(merged, mat);
  mesh.receiveShadow = true; mesh.frustumCulled = false;
  SCENE.add(mesh);
}

// ───────────────────────── levitation crystals ─────────────────────────
function buildCrystals() {
  const facets = [['#ffffff', 0.84], ['#74ccff', 0.42], ['#ffffff', 1.12], ['#5590ff', 0.32], ['#cdeeff', 0.64], ['#92acff', 0.36]];
  const fc = facets.map(([h, i]) => glow(h, i));
  const core = glow('#ffffff', 2.4);
  const deep = [['#a8e2ff', 0.66], ['#4aa2ff', 0.34], ['#d4f2ff', 0.86], ['#4a74ee', 0.3], ['#8ccaff', 0.5], ['#7890f4', 0.3]].map(([h, i]) => glow(h, i));
  const crystal = (len, rad, seed) => {
    const m = new VModel();
    const hl = len / 2;
    for (let y = -Math.ceil(hl); y < Math.ceil(hl); y++) {
      const u = (y + 0.5) / hl;
      const w = u > 0.45 ? rad * (1 - (u - 0.45) / 0.55) : u < -0.35 ? rad * (1 - (-u - 0.35) / 0.65) : rad;
      for (let x = -Math.ceil(rad) - 1; x <= rad; x++) for (let z = -Math.ceil(rad) - 1; z <= rad; z++) {
        const px = x + 0.5, pz = z + 0.5;
        let a = Math.atan2(pz, px) + seed;
        const sector = Math.floor(mod(a, TAU) / (TAU / 6));
        const local = mod(a, TAU / 6) - TAU / 12;
        const d = Math.hypot(px, pz) * Math.cos(local);
        if (d <= w * 0.9) m.set(x, y, z, d > w * 0.9 - 1.15 && Math.abs(local) > 0.44 ? core : (u < -0.22 + 0.16 * (sector % 3) ? deep : fc)[sector]);
      }
    }
    return m;
  };
  const defs = [[-134, 66, 36, 7.8], [-68, 52, 46, 10], [2, 66, 56, 11], [74, 76, 44, 9.4], [138, 56, 38, 8], [-150, -10, 24, 5], [165, -6, 24, 5]];
  const mats = [];
  defs.forEach(([x, z, len, rad], i) => {
    const q = ci(x, z);
    const bot = q >= 0 && H[q] > -900 ? BOT[q] : -40;
    const grp = new THREE.Group();
    grp.position.set(x, bot - len * 0.2, z);
    grp.rotation.set(0.12 + (i % 3) * 0.06, i * 0.7, x < 0 ? -0.2 : 0.2);
    SCENE.add(grp);
    const mat = new THREE.MeshBasicMaterial({ vertexColors: true });
    mats.push(mat);
    const add = (mdl, s, px, py, pz, rx, rz) => {
      for (const { geo } of meshVox(mdl, { scale: s })) {
        const mesh = new THREE.Mesh(geo, mat);
        mesh.position.set(px, py, pz); mesh.rotation.set(rx, 0, rz); grp.add(mesh);
      }
    };
    add(crystal(len, rad, i), 1, 0, 0, 0, 0, 0);
    add(crystal(len * 0.55, rad * 0.48, i + 1), 1, rad * 1.05, len * 0.12, 1.5, 0.15, -0.5);
    add(crystal(len * 0.45, rad * 0.4, i + 2), 1, -rad * 1.0, len * 0.18, -1, -0.2, 0.55);
    add(crystal(len * 0.35, rad * 0.34, i + 3), 1, 0.5, len * 0.2, rad * 1.05, 0.55, 0.05);
    const h = halo('#b9f2ff', 1.0, len * 1.6, 0.34, grp);
    // shards caught in the lift field, circling each crystal
    const shardParts = meshVox(crystal(7, 1.7, i + 4), { scale: 0.85 });
    const shards = [];
    for (let k = 0; k < 6; k++) {
      const s = new THREE.Group();
      for (const { geo } of shardParts) s.add(new THREE.Mesh(geo, mat));
      s.scale.setScalar(0.65 + 0.45 * ((k * 7 + i) % 3) / 2);
      grp.add(s); shards.push(s);
    }
    animate((t, p) => {
      const pulse = Math.sin(TAU * (p * 4 + i * 0.13));
      mat.color.setScalar(0.92 + 0.2 * pulse);
      h.material.opacity = 0.28 + 0.14 * pulse;
      shards.forEach((s, k) => {
        const a = TAU * (p * (i % 2 ? -1 : 1) + k / 6 + i * 0.17);
        const R = rad * (1.6 + 0.35 * (k % 2));
        s.position.set(Math.cos(a) * R, len * (-0.2 + 0.09 * (k % 3)) + 1.6 * Math.sin(TAU * (p * 2 + k * 0.31)), Math.sin(a) * R);
        s.rotation.set(0.3 * Math.sin(a), a, 0.35 * Math.cos(a));
      });
    });
    if (i < 5) {
      const light = new THREE.PointLight(0xbdefff, 520, 52, 1.8);
      light.position.set(x, bot - len * 0.18, z + rad + 3);
      SCENE.add(light);
      animate((t, p) => { light.intensity = 520 * (1 + 0.25 * Math.sin(TAU * (p * 4 + i * 0.13))); });
    }
  });
}

// ───────────────────────── drifting rock under the island ─────────────────────────
function buildDebris() {
  const r = mulberry32(8086);
  const bands = ['#4f4a62', '#5d5874', '#6a4a42', '#46425a', '#85604c'].map((h) => col(h, { j: 0.12 }));
  const moss = ['#5fae44', '#4c9439'].map((h) => col(h, { j: 0.12 }));
  const vein = glow('#7ff4ff', 2.2);
  const models = [0, 1, 2, 3, 4].map((v) => {
    const m = new VModel();
    const rx = 1.6 + (v % 3) * 0.7, rz = 1.5 + ((v + 1) % 3) * 0.6, down = 4.5 + v * 1.1, up = 1.4 + (v % 2) * 0.7;
    for (let y = -12; y < 4; y++) for (let x = -5; x < 5; x++) for (let z = -5; z < 5; z++) {
      const px = x + 0.5, py = y + 0.5, pz = z + 0.5;
      const lean = (py < 0 ? -py : 0) * (v % 2 ? 0.14 : -0.12);   // crooked tip
      const taper = py < 0 ? Math.max(0, 1 + py / down) : Math.max(0, 1 - (py / up) * (py / up) * 0.6);
      if (py < -down || py > up) continue;
      const d = Math.hypot((px - lean) / (rx * taper + 0.25), pz / (rz * taper + 0.25)) + (hash3(x + v * 11, y, z) - 0.5) * 0.7;
      if (d > 1) continue;
      let c = bands[mod(Math.floor((y + v * 3 + (px > 0 ? 1 : 0)) / 2), bands.length)];
      if (py > up - 1 && v < 3 && hash3(x, y, z + v) < 0.75) c = moss[hash3(x, y, z) < 0.5 ? 0 : 1];
      else if (v % 2 === 0 && y === -2 && hash2(x + v, z) < 0.35) c = vein;
      m.set(x, y, z, c);
    }
    return m;
  });
  const spots = [];
  // off the front and side rim, in open air beside the cliffs
  for (let k = 0; k < 46; k++) {
    const c = COAST.at(r());
    const out = r.range(5, 19);
    spots.push([c.x - c.nx * out, r.range(-48, -12), c.z - c.nz * out, r.range(0.4, 1.05)]);   // COAST normals point inland
  }
  // below the underside, between the spikes and crystals
  for (let k = 0; k < 34; k++) {
    const c = COAST.at(r());
    const inward = r.range(2, 26);
    const x = c.x + c.nx * inward, z = c.z + c.nz * inward;
    const q = ci(x, z);
    if (q < 0 || H[q] <= -900) continue;
    spots.push([x, Math.max(-76, BOT[q] - r.range(6, 26)), z, r.range(0.45, 1.15)]);
  }
  const insts = models.map((m) => new Inst(m, 1, Math.ceil(spots.length / models.length), { cast: false }));
  insts.forEach((im, v) => { for (let j = 0; j < im.count; j++) im.set(j, ZERO_M); });
  animate((t, p) => {
    spots.forEach(([x, y, z, s], i) => {
      const v = i % models.length;
      const bob = 1.5 * Math.sin(TAU * (p * (1 + (i % 2)) + i * 0.37));
      insts[v].set(Math.floor(i / models.length), composeM(x, y + bob, z, i * 1.9 + 0.2 * Math.sin(TAU * (p + i * 0.11)), 0.08 * Math.sin(i), 0.08 * Math.cos(i * 2), s));
    });
    insts.forEach((im) => im.commit());
  });
}

// ───────────────────────── rewilded animals ─────────────────────────
function mammothModels() {
  const fur = ['#836048', '#967056', '#71503b'].map((c) => col(c, { j: 0.12 }));
  const dark = col('#4f3120'), ivory = gloss('#fffaf0'), eye = col('#17100c'), skin = col('#8a6250');
  const f = (x, y, z) => pickC(fur, x, y, z);
  const body = new VModel();
  body.ellipsoid(0, 12, -1, 6, 5.6, 8, f);
  body.ellipsoid(0, 15.5, 2, 4.6, 3.6, 4.4, f);
  body.ellipsoid(0, 13, 8.5, 3.9, 4.4, 3.6, f);
  body.ellipsoid(0, 17, 8, 2.4, 2, 2.4, (x, y, z) => (hash3(x, y, z) < 0.6 ? dark : fur[0]));
  for (let x = -6; x < 6; x++) for (let z = -8; z < 6; z++) if (hash2(x, z) < 0.55 && (Math.abs(x + 0.5) > 3.6 || z < -5)) for (let y = 6; y < 10; y++) if (hash3(x, y, z) < 0.75) body.set(x, y, z, y < 8 ? dark : fur[2]);
  // trunk
  const trunk = [[0, 12, 12], [0, 8, 13.5], [0, 4.5, 13.2], [0, 2.8, 14.6], [0, 3.8, 16]];
  for (let i = 0; i < trunk.length - 1; i++) body.line(trunk[i], trunk[i + 1], 1.7 - i * 0.25, skin, 1.45 - i * 0.25);
  for (const sx of [-1, 1]) {
    const tusk = [[sx * 2.2, 10, 11], [sx * 3.4, 6, 14], [sx * 3.6, 5, 17.5], [sx * 2.4, 6.6, 19.6], [sx * 1, 8.6, 20]];
    for (let i = 0; i < tusk.length - 1; i++) body.line(tusk[i], tusk[i + 1], 1.1 - i * 0.15, ivory, 1.05 - i * 0.15);
    body.box(sx > 0 ? 3 : -5, 11, 6, sx > 0 ? 5 : -3, 15, 8, dark);
    body.box(sx > 0 ? 2 : -3, 14, 11, sx > 0 ? 3 : -2, 15, 12, eye);
  }
  body.line([0, 13, -8.5], [0, 8, -10], 0.8, dark);
  const leg = new VModel();
  leg.box(-2, -8, -2, 2, 0, 2, f); leg.box(-2, -9, -2, 2, -7, 2, dark);
  for (const [x, z] of [[-2, 1], [0, 1], [1, 1]]) leg.set(x, -9, z, ivory);
  return { body, leg };
}

function buildAnimals() {
  const V = L.valley, r = mulberry32(555);
  const { body, leg } = mammothModels();
  const S = 0.8;
  // [centre x, z, radius x, radius z, phase, scale, direction]
  const herd = [
    [V.x - 14, V.z + 6, 9, 5, 0.0, 1.05, 1], [V.x + 12, V.z + 17, 8, 6, 0.4, 0.95, -1], [V.x - 27, V.z + 25, 6, 4, 0.7, 0.82, 1],
    [V.x + 24, V.z + 1, 6, 4, 0.15, 0.82, -1], [V.x - 5, V.z + 30, 7, 4, 0.55, 0.52, 1], [V.x - 6, V.z - 12, 11, 4, 0.82, 0.92, 1],
  ];
  const mb = new Inst(body, S, herd.length);
  const ml = new Inst(leg, S, herd.length * 4);
  const local = new THREE.Matrix4(), base = new THREE.Matrix4(), out = new THREE.Matrix4();
  const LEGS = [[-3.4, 9, 4.2, 0], [3.4, 9, 4.2, 0.5], [-3.4, 9, -5.2, 0.5], [3.4, 9, -5.2, 0]];
  herd.forEach((h) => reserve(h[0], h[1], 4));
  animate((t, p) => {
    herd.forEach(([cx, cz, rx, rz, ph, sc, dir], i) => {
      const a = TAU * (dir * p + ph);
      const x = cx + Math.cos(a) * rx, z = cz + Math.sin(a) * rz;
      const hx = -Math.sin(a) * rx * dir, hz = Math.cos(a) * rz * dir;
      const ry = Math.atan2(hx, hz);
      const step = p * Math.round(10 / sc) + ph;
      const y = groundY(x, z) + 0.12 * sc * Math.abs(Math.sin(TAU * step));
      base.copy(composeM(x, y, z, ry, 0.025 * Math.sin(TAU * step * 2), 0, sc));
      mb.set(i, base);
      LEGS.forEach(([lx, ly, lz, off], k) => {
        local.copy(composeM(lx * S, ly * S, lz * S, 0, 0.36 * Math.sin(TAU * (step + off)), 0, 1));
        ml.set(i * 4 + k, out.multiplyMatrices(base, local));
      });
    });
    mb.commit(); ml.commit();
  });

  // elk
  const hide = col('#b3753f', { j: 0.08 }), hide2 = col('#8a5530'), rump = col('#f0dcbc'), antler = col('#e8d2a6'), nose = col('#33231a');
  const eb = new VModel();
  eb.ellipsoid(0, 10, 0, 3, 3.2, 5.6, hide); eb.ellipsoid(0, 10.5, -4.4, 2.8, 2.8, 2, rump);
  const eh = new VModel();
  eh.line([0, 0, 0], [0, 5, 3], 1.4, hide2); eh.box(-2, 4, 2, 2, 7, 6, hide); eh.box(-1, 4, 6, 1, 6, 7, nose);
  for (const sx of [-1, 1]) {
    eh.line([sx * 1.2, 7, 3], [sx * 3.5, 12, 1], 0.5, antler);
    eh.line([sx * 2.4, 9.5, 2], [sx * 2.8, 11.5, 4], 0.4, antler);
    eh.line([sx * 3.1, 11, 1.4], [sx * 5, 12.5, 2.6], 0.4, antler);
    eh.line([sx * 3.5, 12, 1], [sx * 3.4, 14, -0.6], 0.4, antler);
    eh.box(sx > 0 ? 2 : -3, 6, 3, sx > 0 ? 3 : -2, 8, 4, hide2);
  }
  const el = new VModel();
  el.box(-1, -8, -1, 1, 0, 1, hide2); el.box(-1, -9, -1, 1, -8, 1, nose);
  const ES = 0.34;
  const elks = [];
  for (let n = 0; n < 400 && elks.length < 8; n++) {
    const x = V.x + r.range(-34, 32), z = V.z + r.range(-14, 32);
    if (!isFree(x, z) || herd.some((h) => Math.hypot(h[0] - x, h[1] - z) < h[2] + 3) || elks.some((e) => Math.hypot(e.x - x, e.z - z) < 7)) continue;
    elks.push({ x, z, ry: r.range(0, TAU), ph: r(), y: groundY(x, z) });
  }
  const ebI = new Inst(eb, ES, elks.length), ehI = new Inst(eh, ES, elks.length), elI = new Inst(el, ES, elks.length * 4);
  animate((t, p) => {
    elks.forEach((e, i) => {
      const s = Math.sin(TAU * (p * 2 + e.ph));
      const graze = smooth(-0.1, 0.5, s);
      base.copy(composeM(e.x, e.y, e.z, e.ry + 0.15 * Math.sin(TAU * (p + e.ph)), 0, 0, 1));
      ebI.set(i, base);
      local.copy(composeM(0, 11 * ES, 4.2 * ES, 0, graze * 1.55, 0, 1));
      ehI.set(i, out.multiplyMatrices(base, local));
      [[-2, 3.6], [2, 3.6], [-2, -3.6], [2, -3.6]].forEach(([lx, lz], k) => {
        local.copy(composeM(lx * ES, 9 * ES, lz * ES, 0, 0.05 * Math.sin(TAU * (p * 3 + e.ph + k * 0.25)), 0, 1));
        elI.set(i * 4 + k, out.multiplyMatrices(base, local));
      });
    });
    ebI.commit(); ehI.commit(); elI.commit();
  });

  // dodos
  const dodo = new VModel();
  const db = col('#8f9fc2', { j: 0.07 }), db2 = col('#6c7ca4'), beak = col('#f5b52c'), tip = col('#4a3a2c'), tail = col('#ffffff'), leg2 = col('#f0a32a');
  dodo.ellipsoid(0, 5, 0, 3, 3, 3.6, db); dodo.ellipsoid(0, 5, -0.5, 3.4, 2, 2.2, db2); dodo.ellipsoid(0, 9, 2.8, 2, 2.2, 2, db);
  dodo.box(-1, 8, 4, 1, 10, 7, beak); dodo.box(-1, 7, 6, 1, 9, 7, tip); dodo.set(-2, 9, 3, tip); dodo.set(1, 9, 3, tip);
  dodo.box(-1, 6, -5, 1, 9, -3, tail); dodo.box(-2, 0, 0, -1, 3, 1, leg2); dodo.box(1, 0, 0, 2, 3, 1, leg2); dodo.box(-2, 0, 1, -1, 1, 2, leg2); dodo.box(1, 0, 1, 2, 1, 2, leg2);
  const dodos = [];
  for (let i = 0; i < 8; i++) dodos.push({ cx: V.x + 7 + r.range(-13, 11), cz: V.z + 33 + r.range(-7, 7), rr: r.range(1.2, 3), ph: r(), dir: r.sign() });
  const dI = new Inst(dodo, 0.44, dodos.length);
  animate((t, p) => {
    dodos.forEach((d, i) => {
      const a = TAU * (d.dir * p + d.ph);
      const x = d.cx + Math.cos(a) * d.rr, z = d.cz + Math.sin(a) * d.rr;
      const ry = Math.atan2(-Math.sin(a) * d.dir, Math.cos(a) * d.dir);
      const w = Math.sin(TAU * (p * 28 + d.ph));
      dI.put(i, x, groundY(x, z) + Math.abs(w) * 0.12, z, ry, 0, w * 0.15, 1);
    });
    dI.commit();
  });
}

// ───────────────────────── birds and butterflies ─────────────────────────
function buildBirds() {
  const r = mulberry32(71);
  const white = col('#ffffff', { j: 0.02 }), grey = col('#c9d3e0'), beak = col('#ffb13a');
  const body = new VModel(); body.box(-1, 0, -3, 1, 1, 3, white); body.set(-1, 0, 3, beak); body.set(0, 0, -4, grey);
  const wl = new VModel(); wl.box(-5, 0, -1, 0, 1, 1, white); wl.box(-7, 0, -1, -5, 1, 0, grey);
  const wr = new VModel(); wr.box(0, 0, -1, 5, 1, 1, white); wr.box(5, 0, -1, 7, 1, 0, grey);
  // flocks: [cx, cy, cz, radius, count, turns, dir]
  const flocks = [[-120, 46, 20, 30, 11, 1, 1], [60, 44, 40, 38, 13, 1, -1], [-50, 66, -50, 46, 9, 1, 1], [130, 78, -10, 26, 9, 1, -1], [-20, 14, 84, 40, 8, 1, 1], [-178, -22, 30, 18, 8, 1, -1], [150, -34, 62, 20, 8, 1, 1]];
  const birds = [];
  for (const f of flocks) for (let i = 0; i < f[4]; i++) {
    const row = Math.ceil(i / 2), side = i % 2 ? 1 : -1;
    birds.push({ f, lag: row * 0.012 + r.range(-0.003, 0.003), lat: row * 1.9 * side * (i ? 1 : 0), dy: r.range(-0.8, 0.8), ph: r() });
  }
  const o = { cast: true, receive: false };
  const bI = new Inst(body, 0.3, birds.length, o), lI = new Inst(wl, 0.3, birds.length, o), rI = new Inst(wr, 0.3, birds.length, o);
  const base = new THREE.Matrix4(), local = new THREE.Matrix4(), out = new THREE.Matrix4();
  animate((t, p) => {
    birds.forEach((b, i) => {
      const [cx, cy, cz, rad, , turns, dir] = b.f;
      const a = TAU * (dir * (p * turns - b.lag));
      const rr = rad + b.lat;
      const x = cx + Math.cos(a) * rr, z = cz + Math.sin(a) * rr * 0.6;
      const y = cy + b.dy + 3 * Math.sin(a * 2);
      const ry = Math.atan2(-Math.sin(a) * dir, Math.cos(a) * 0.6 * dir);
      base.copy(composeM(x, y, z, ry, 0, -0.2 * dir, 1));
      bI.set(i, base);
      const flap = Math.sin(TAU * (p * 40 + b.ph)) * 0.75;
      local.copy(composeM(0, 0.15, 0, 0, 0, -flap, 1)); lI.set(i, out.multiplyMatrices(base, local));
      local.copy(composeM(0, 0.15, 0, 0, 0, flap, 1)); rI.set(i, out.multiplyMatrices(base, local));
    });
    bI.commit(); lI.commit(); rI.commit();
  });

  // butterflies over the meadows
  const NB = 110;
  const flies = [];
  const colors = ['#ffb020', '#ff5fa2', '#4fc3ff', '#ffffff', '#c07bff', '#ffe34a'];
  for (let n = 0; n < 4000 && flies.length < NB; n++) {
    const inValley = flies.length < 40;
    const x = inValley ? L.valley.x + r.range(-34, 34) : r.range(-150, 150), z = inValley ? L.valley.z + r.range(-8, 34) : r.range(-30, 84);
    if (!isFree(x, z)) continue;
    flies.push({ x, y: groundY(x, z) + r.range(1.2, 3.6), z, ph: r(), k: r.int(1, 3), c: r.pick(colors) });
  }
  const wing = new THREE.BoxGeometry(0.62, 0.07, 0.62); wing.translate(0.34, 0, 0);
  const mat = new THREE.MeshBasicMaterial();
  const im = new THREE.InstancedMesh(wing, mat, flies.length * 2);
  im.frustumCulled = false;
  flies.forEach((f, i) => { im.setColorAt(i * 2, hdr(f.c, 0.95)); im.setColorAt(i * 2 + 1, hdr(f.c, 0.95)); });
  SCENE.add(im);
  animate((t, p) => {
    flies.forEach((f, i) => {
      const a = TAU * (p * f.k + f.ph);
      const x = f.x + Math.cos(a) * 2.6 + Math.sin(a * 3) * 0.8, z = f.z + Math.sin(a * 2) * 2.2;
      const y = f.y + Math.sin(TAU * (p * 7 + f.ph)) * 0.7;
      const flap = Math.sin(TAU * (p * 56 + f.ph)) * 1.05;
      const ry = a;
      base.copy(composeM(x, y, z, ry, 0, 0, 1));
      local.copy(composeM(0, 0, 0, 0, 0, flap, 1)); im.setMatrixAt(i * 2, out.multiplyMatrices(base, local));
      local.copy(composeM(0, 0, 0, Math.PI, 0, flap, 1)); im.setMatrixAt(i * 2 + 1, out.multiplyMatrices(base, local));
    });
    im.instanceMatrix.needsUpdate = true;
  });
}
