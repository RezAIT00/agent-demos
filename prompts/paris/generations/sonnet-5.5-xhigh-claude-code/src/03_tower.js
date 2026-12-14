// ================================================================ THE TOWER (fine 0.5-unit voxels)
// Local tower coordinates: lx,lz relative to tower axis, ly = height above ground. 1 unit = 2 fine voxels.
const FS = 0.5;
const TG = new Grid(FS, TOWER.x, GY, TOWER.z, -70, -2, -70, 140, 264, 140);
const TW = { P1: 24, P2: 48, P3: 92, TOP: 112, W0: 27, kW: 0.0249, L0: 11, kL: 0.025 };
const Wf = (y) => TW.W0 * Math.exp(-TW.kW * y);          // outer half-width of the tower at height y
const Lf = (y) => TW.L0 * Math.exp(-TW.kL * y);          // width of one leg's section
const TWM = { decks: {}, stage: [], scaff: [], walk: [], forges: [], cranes: [], rivets: [], steam: [], lamps: [] };

const fc = (v) => Math.floor(v / FS + 1e-6);
function tset(lx, ly, lz, hex) { TG.set(fc(lx), fc(ly), fc(lz), hex); }
// thick voxel line from a to b ([lx,ly,lz]); th in fine cells; col = hex or fn(cx,cy,cz)
function tline(a, b, th, col, node = 0) {
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
  const len = Math.hypot(dx, dy, dz), n = Math.max(1, Math.ceil(len / 0.18));
  const seen = new Set();
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const px = a[0] + dx * t, py = a[1] + dy * t, pz = a[2] + dz * t;
    const mx = Math.round(px / FS - th / 2), my = Math.round(py / FS - th / 2), mz = Math.round(pz / FS - th / 2);
    for (let yy = 0; yy < th; yy++) for (let zz = 0; zz < th; zz++) for (let xx = 0; xx < th; xx++) {
      const cx = mx + xx, cy = my + yy, cz = mz + zz;
      const key = (cx + 200) * 1000000 + (cy + 200) * 1000 + (cz + 200);
      if (seen.has(key)) continue; seen.add(key);
      let c = typeof col === 'function' ? col(cx * FS, cy * FS, cz * FS) : col;
      if (node && (i === 0 || i === n)) c = mixHex(c, 0xc0693a, 0.35);
      TG.set(cx, cy, cz, jitHex(c, 0.055, cx, cy, cz, 101));
    }
  }
}
// iron colours: older dark brown low down, fresher red-brown higher, bright red-lead on new members
function ironCol(y, kind) {
  const f = clamp(y / 112, 0, 1);
  let c = mixHex(0x4d2a20, 0x84432b, Math.pow(f, 0.9) * 0.95);
  if (kind === 'brace') c = mixHex(c, 0xb25a30, 0.2);
  if (kind === 'ring') c = mixHex(c, 0x3c2822, 0.25);
  if (kind === 'fresh') c = mixHex(0xb24f2a, 0xd0653a, 0.2);
  return c;
}
const iron = (kind) => (x, y, z) => ironCol(y, kind);
const post = (a, b, th = 2) => tline(a, b, th, iron('post'), 1);
const brace = (a, b, th = 1) => tline(a, b, th, iron('brace'));
const ring = (a, b, th = 2) => tline(a, b, th, iron('ring'));
const fresh = (a, b, th = 1) => tline(a, b, th, iron('fresh'));
const W = Wf, L = Lf;
const hsh = (a, b, c) => ihash(a * 7 + 3, b * 13 + 5, c * 29 + 9, 17);

// ---------------------------------------------------------------- masonry piers
for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
  const a = TW.W0 - TW.L0 / 2;
  for (let cy = -1; cy <= 5; cy++) for (let cz = -17; cz <= 17; cz++) for (let cx = -17; cx <= 17; cx++) {
    const lx = sx * a + cx * FS, lz = sz * a + cz * FS;
    const edge = Math.max(Math.abs(cx), Math.abs(cz));
    if (cy >= 4 && edge > 14) continue;
    if (cy >= 5 && edge > 12) continue;
    TG.set(fc(lx), cy, fc(lz), jitHex(((cx + cz + cy) & 1) ? 0x8b8883 : 0x7d7a76, 0.05, cx, cy, cz, 111));
  }
}

// ---------------------------------------------------------------- legs
const LV = [];
function pushSeg(a, b, n) { for (let k = LV.length ? 1 : 0; k <= n; k++) LV.push(a + (b - a) * k / n); }
pushSeg(0, 24, 4); pushSeg(24, 48, 5); pushSeg(48, 92, 11); pushSeg(92, 112, 5);

function legPost(sx, sz, i, j, y) {
  const w = W(y), l = L(y), a = w - l / 2;
  return [sx * (a + i * l / 2), y, sz * (a + j * l / 2)];
}
const FACES = [[[-1, -1], [1, -1]], [[1, -1], [1, 1]], [[1, 1], [-1, 1]], [[-1, 1], [-1, -1]]];
function buildLegs() {
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    for (let n = 0; n < LV.length; n++) {
      const y = LV[n], l = L(y);
      const multi = l >= 2.7;
      // posts between levels
      if (n < LV.length - 1) {
        const y2 = LV[n + 1];
        const th = y < 60 ? 2 : 2;
        if (multi) {
          for (const i of [-1, 1]) for (const j of [-1, 1]) post(legPost(sx, sz, i, j, y), legPost(sx, sz, i, j, y2), th);
        } else {
          post(legPost(sx, sz, 0, 0, y), legPost(sx, sz, 0, 0, y2), 3);
        }
      }
      if (!multi) continue;
      // ring beams + plan diagonals
      const heavy = (n % 2 === 0);
      if (y > 48 && n % 2) { /* sparse rings up high */ } else for (const [[i1, j1], [i2, j2]] of FACES) ring(legPost(sx, sz, i1, j1, y), legPost(sx, sz, i2, j2, y), heavy ? 2 : 1);
      // X bracing on the 4 faces
      if (n < LV.length - 1) {
        const y2 = LV[n + 1];
        for (let f = 0; f < 4; f++) {
          const [[i1, j1], [i2, j2]] = FACES[f];
          const miss = y > 40 ? hsh(sx * 5 + f, n, sz) < (y - 40) / 90 : false;
          const a1 = legPost(sx, sz, i1, j1, y), b1 = legPost(sx, sz, i2, j2, y);
          const a2 = legPost(sx, sz, i1, j1, y2), b2 = legPost(sx, sz, i2, j2, y2);
          const fr = hsh(n, f, sx * 3 + sz) > 0.93 && y > 30;
          if (!miss) { (fr ? fresh : brace)(a1, b2); (fr ? fresh : brace)(b1, a2); }
          else if (hsh(n, f, 5) > 0.5) brace(a1, b2);
        }
      }
    }
  }
}
buildLegs();

// ---------------------------------------------------------------- arches + spandrels between legs (y < P1)
function buildArches() {
  const zf = 16;
  const ys = 3, yc = 20, xs = W(ys) - L(ys) - 0.2;
  for (const face of [0, 1, 2, 3]) {
    const to = (u, y) => { // u lateral, return local coords on the face plane
      switch (face) { case 0: return [u, y, zf]; case 1: return [u, y, -zf]; case 2: return [zf, y, u]; default: return [-zf, y, u]; }
    };
    // arch ring (3 cells thick), polyline along ellipse
    const N = 56; let prev = null;
    for (let k = 0; k <= N; k++) {
      const th = PI * k / N;
      const u = xs * Math.cos(th), y = ys + (yc - ys) * Math.sin(th);
      const p = to(u, y);
      if (prev) tline(prev, p, 3, iron('ring'));
      prev = p;
    }
    // inner arch chord + radial spokes
    for (let k = 1; k < 14; k++) {
      const th = PI * k / 14;
      const u0 = xs * Math.cos(th), y0 = ys + (yc - ys) * Math.sin(th);
      brace(to(u0, y0), to(u0 * 0.86, ys + (y0 - ys) * 0.86 + 0.0), 1);
    }
    // spandrel lattice above the arch (diagonals both ways), clipped
    const sp = 2.7;
    for (let cy = fc(ys); cy <= fc(23); cy++) {
      for (let cu = fc(-xs - 3.5); cu <= fc(xs + 3.5); cu++) {
        const u = (cu + 0.5) * FS, y = (cy + 0.5) * FS;
        const yy = y - ys;
        const ell = (u / (xs + 0.9)) ** 2 + (yy / (yc - ys + 0.9)) ** 2;
        const xin = W(y) - L(y) + 0.8;
        if (ell < 1 && yy >= 0) continue;              // inside the arch opening
        if (Math.abs(u) > xin) continue;                // outside the legs
        if (y > 22.6) continue;
        const d1 = ((u + y) % sp + sp) % sp, d2 = ((u - y) % sp + sp) % sp;
        const on = d1 < 0.42 || d1 > sp - 0.06 || d2 < 0.42 || d2 > sp - 0.06;
        if (!on) continue;
        const p = to(u, y);
        TG.set(fc(p[0]), cy, fc(p[2]), jitHex(ironCol(y, 'brace'), 0.06, cu, cy, face, 121));
      }
    }
    // horizontal girder under the deck, and vertical posts at the arch springs
    ring(to(-W(22) + L(22), 22.2, 0).map((v, i) => (i === 1 ? v : v)), to(W(22) - L(22), 22.2, 0), 2);
    for (const side of [-1, 1]) { const u = side * (xs + 0.3); post(to(u, 0.5), to(u, ys + 1), 2); }
  }
}
buildArches();

// ---------------------------------------------------------------- inter-leg bracing above P1
const LV2 = [];
function pushSeg2(a, b, n) { for (let k = LV2.length ? 1 : 0; k <= n; k++) LV2.push(a + (b - a) * k / n); }
pushSeg2(24, 48, 4); pushSeg2(48, 92, 9); pushSeg2(92, 112, 5);
function faceFrame(f, y) {  // f: 0..3 -> returns function(u)->local pos on the outer face plane, and half lateral extent
  const w = W(y), g = W(y) - L(y);
  switch (f) {
    case 0: return [(u) => [u, y, w], g];
    case 1: return [(u) => [u, y, -w], g];
    case 2: return [(u) => [w, y, u], g];
    default: return [(u) => [-w, y, u], g];
  }
}
function buildFaces() {
  for (let f = 0; f < 4; f++) {
    for (let n = 0; n < LV2.length; n++) {
      const y = LV2[n];
      const [pa, g] = faceFrame(f, y);
      const heavy = (Math.abs(y - TW.P2) < 0.1 || Math.abs(y - TW.P1) < 0.1 || Math.abs(y - TW.P3) < 0.1);
      if (y > TW.P1 + 0.1) ring(pa(-g), pa(g), heavy ? 3 : 1);
      if (n < LV2.length - 1) {
        const y2 = LV2[n + 1];
        const [pb, g2] = faceFrame(f, y2);
        const miss = y > 50 ? hsh(f * 11 + 1, n, 7) < (y - 50) / 110 : false;
        const halfBuilt = (y > 47 && y < 62 && f === 2);          // east face above the second level not yet braced
        if (halfBuilt) { if (hsh(n, f, 9) > 0.5) brace(pa(-g), pb(g2)); continue; }
        if (!miss) {
          const fr = hsh(n, f, 21) > 0.9;
          (fr ? fresh : brace)(pa(-g), pb(g2)); (fr ? fresh : brace)(pa(g), pb(-g2));
        } else if (hsh(n, f, 3) > 0.45) brace(pa(g), pb(-g2));
      }
    }
  }
}
buildFaces();

// ---------------------------------------------------------------- platforms
const PLANK = [0xa77c52, 0xb3865a, 0x9a7048, 0xa97f55];
function deckSlab(y, half, holeHalf, pred) {
  for (let cx = fc(-half); cx <= fc(half); cx++) for (let cz = fc(-half); cz <= fc(half); cz++) {
    const x = (cx + 0.5) * FS, z = (cz + 0.5) * FS;
    if (Math.abs(x) < holeHalf && Math.abs(z) < holeHalf) continue;
    if (pred && !pred(x, z)) continue;
    for (const cy of [fc(y - 0.5), fc(y - 0.5) + 1]) TG.set(cx, cy, cz, jitHex(PLANK[(cx >> 1) & 3], 0.05, cx, cy, cz, 131));
  }
}
function deckJoists(y, half, spacing, pred, hole = 0) {
  for (let u = -Math.floor(half / spacing) * spacing; u <= half + 0.01; u += spacing) {
    if (pred(u, -half) || true) {
      // along z at x=u, along x at z=u
      const a = [u, y - 1.0, -half], b = [u, y - 1.0, half];
      const c = [-half, y - 1.0, u], d = [half, y - 1.0, u];
      ring(a, b, 2); ring(c, d, 2);
    }
  }
}
function railing(y, half, holeHalf) {
  const col = 0xd8ccb0;
  // perimeter wall + rail
  for (let cx = fc(-half); cx <= fc(half); cx++) for (let cz = fc(-half); cz <= fc(half); cz++) {
    const x = (cx + 0.5) * FS, z = (cz + 0.5) * FS;
    const edge = Math.max(Math.abs(x), Math.abs(z));
    if (edge < half - 0.55) continue;
    const cy0 = fc(y + 0.5);
    TG.set(cx, cy0, cz, jitHex(col, 0.04, cx, cy0, cz, 141));
    TG.set(cx, cy0 + 1, cz, jitHex(mulHex(col, 0.95), 0.04, cx, cy0 + 1, cz, 141));
    if ((cx + cz) % 4 === 0) { TG.set(cx, cy0 + 2, cz, 0x2f2c2c); TG.set(cx, cy0 + 3, cz, 0x2f2c2c); }
    else TG.set(cx, cy0 + 2, cz, 0x2f2c2c);
  }
  // hole rail
  if (holeHalf) for (let cx = fc(-holeHalf - 0.5); cx <= fc(holeHalf + 0.5); cx++) for (let cz = fc(-holeHalf - 0.5); cz <= fc(holeHalf + 0.5); cz++) {
    const x = (cx + 0.5) * FS, z = (cz + 0.5) * FS;
    const e = Math.max(Math.abs(x), Math.abs(z));
    if (e > holeHalf + 0.05 && e < holeHalf + 0.6) { const cy0 = fc(y + 0.5); TG.set(cx, cy0, cz, 0x3a2f2a); if ((cx + cz) % 3 === 0) TG.set(cx, cy0 + 1, cz, 0x3a2f2a); }
  }
}
function buildPlatforms() {
  // ---- P1 finished platform
  const h1 = W(TW.P1) + 0.5;
  deckJoists(TW.P1, h1 - 0.3, 3, () => true);
  deckSlab(TW.P1, h1, 4.2);
  railing(TW.P1, h1, 4.2);
  // edge girder frieze under the deck
  for (const [a, b] of [[[-h1, 22.5, h1], [h1, 22.5, h1]], [[-h1, 22.5, -h1], [h1, 22.5, -h1]], [[h1, 22.5, -h1], [h1, 22.5, h1]], [[-h1, 22.5, -h1], [-h1, 22.5, h1]]]) ring(a, b, 3);
  TWM.decks.P1 = { y: TW.P1 + 0.5, half: h1, hole: 4.2 };

  // ---- P2 half built: west half planked, east half bare joists
  const h2 = W(TW.P2) + 0.5;
  deckJoists(TW.P2, h2 - 0.2, 2.4, () => true);
  deckSlab(TW.P2, h2, 2.2, (x, z) => x < -0.2 || (x < 1.6 && Math.abs(z) < 1.2));
  // half railing on west + north sides only
  for (let cx = fc(-h2); cx <= fc(h2); cx++) for (let cz = fc(-h2); cz <= fc(h2); cz++) {
    const x = (cx + 0.5) * FS, z = (cz + 0.5) * FS;
    const edge = Math.max(Math.abs(x), Math.abs(z));
    if (edge < h2 - 0.55) continue;
    if (x > 0 && !(z > 3)) continue;
    const cy0 = fc(TW.P2 + 0.5);
    TG.set(cx, cy0, cz, 0xd8ccb0); if ((cx + cz) % 3 === 0) TG.set(cx, cy0 + 1, cz, 0x2f2c2c);
  }
  ring([-h2, 46.5, h2], [h2, 46.5, h2], 3); ring([-h2, 46.5, -h2], [h2, 46.5, -h2], 3); ring([h2, 46.5, -h2], [h2, 46.5, h2], 3); ring([-h2, 46.5, -h2], [-h2, 46.5, h2], 3);
  TWM.decks.P2 = { y: TW.P2 + 0.5, half: h2, joistTop: TW.P2 - 0.5 - 0.0 };

  // ---- P3 skeleton
  const h3 = W(TW.P3) + 0.4;
  deckJoists(TW.P3, h3 - 0.1, 1.6, () => true);
  ring([-h3, 94.8, h3], [h3, 94.8, h3], 2); ring([-h3, 94.8, -h3], [h3, 94.8, -h3], 2); ring([h3, 94.8, -h3], [h3, 94.8, h3], 2); ring([-h3, 94.8, -h3], [-h3, 94.8, h3], 2);
  TWM.decks.P3 = { y: TW.P3 - 0.5, half: h3 };
  // mast + hub on top
  const hub = legPost(1, 1, 0, 0, TW.TOP);
  tline([0, TW.TOP - 2, 0], [0, TW.TOP + 6, 0], 3, iron('fresh'), 0);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) ring([sx * hub[0], TW.TOP - 1, sz * hub[2]], [0, TW.TOP - 1, 0], 2);
}
buildPlatforms();

// ---------------------------------------------------------------- timber scaffolding towers (under the legs)
const WOOD = [0xb08a5a, 0xc29c68, 0x9c7a4e];
function scaffoldTower(cx0, cz0, hgt, sizeUnits) {
  const hs = sizeUnits / 2;
  const levels = []; for (let y = 0; y <= hgt + 0.01; y += 3.5) levels.push(y);
  const wc = (x, y, z) => WOOD[(Math.floor(x * 2) + Math.floor(z * 2) + Math.floor(y)) % 3 & 3 % 3];
  const col = 0xb38d5c;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) tline([cx0 + sx * hs, 0.2, cz0 + sz * hs], [cx0 + sx * hs, hgt, cz0 + sz * hs], 2, col);
  for (let n = 0; n < levels.length; n++) {
    const y = levels[n];
    for (const [a, b] of [[[-1, -1], [1, -1]], [[1, -1], [1, 1]], [[1, 1], [-1, 1]], [[-1, 1], [-1, -1]]]) tline([cx0 + a[0] * hs, y, cz0 + a[1] * hs], [cx0 + b[0] * hs, y, cz0 + b[1] * hs], 1, col);
    if (n < levels.length - 1) {
      const y2 = levels[n + 1];
      let fi = 0;
      for (const [a, b] of [[[-1, -1], [1, -1]], [[1, -1], [1, 1]], [[1, 1], [-1, 1]], [[-1, 1], [-1, -1]]]) {
        if ((n + fi++) % 2) tline([cx0 + a[0] * hs, y, cz0 + a[1] * hs], [cx0 + b[0] * hs, y2, cz0 + b[1] * hs], 1, col);
        else tline([cx0 + b[0] * hs, y, cz0 + b[1] * hs], [cx0 + a[0] * hs, y2, cz0 + a[1] * hs], 1, col);
      }
    }
    // working platforms every 7
    if (n % 2 === 0 && n > 0) {
      for (let cx = fc(cx0 - hs); cx <= fc(cx0 + hs); cx++) for (let cz = fc(cz0 - hs); cz <= fc(cz0 + hs); cz++) TG.set(cx, fc(y), cz, jitHex(PLANK[(cx + cz) & 3], 0.05, cx, y, cz, 151));
      TWM.scaff.push({ x: cx0, y: y + 0.5, z: cz0, hs: hs - 0.4 });
    }
  }
  // ladder
  for (let y = 0.5; y < hgt; y += 0.9) tline([cx0 + hs + 0.5, y, cz0 - 0.5], [cx0 + hs + 0.5, y, cz0 + 0.5], 1, 0x8a6a42);
  tline([cx0 + hs + 0.5, 0, cz0 - 0.5], [cx0 + hs + 0.5, hgt, cz0 - 0.5], 1, 0x8a6a42); tline([cx0 + hs + 0.5, 0, cz0 + 0.5], [cx0 + hs + 0.5, hgt, cz0 + 0.5], 1, 0x8a6a42);
}
for (const sx of [-1, 1]) for (const sz of [-1, 1]) scaffoldTower(sx * 11.2, sz * 11.2, 17.5, 3.6);

// ---------------------------------------------------------------- timber staging hung off the legs (riveting platforms)
function staging(sx, sz, y, face) {
  // face 'z': outward normal (0,sz) ; 'x': outward normal (sx,0)
  const w = W(y), l = L(y), a = w - l / 2;
  const len = Math.max(4.8, l + 1.5), dep = 2.4;
  let c0, nx, nz, ax, az; // centre of leg face, outward normal, tangent
  if (face === 'z') { c0 = [sx * a, sz * w]; nx = 0; nz = sz; ax = 1; az = 0; } else { c0 = [sx * w, sz * a]; nx = sx; nz = 0; ax = 0; az = 1; }
  const cxw = c0[0] + nx * (dep / 2 + 0.2), czw = c0[1] + nz * (dep / 2 + 0.2);
  for (let u = -len / 2; u <= len / 2; u += FS) for (let v = -dep / 2; v <= dep / 2; v += FS) {
    const x = cxw + ax * u + nx * v, z = czw + az * u + nz * v;
    TG.set(fc(x), fc(y), fc(z), jitHex(PLANK[(fc(x) + fc(z)) & 3], 0.05, fc(x), y, fc(z), 161));
  }
  // struts back to the leg
  for (const u of [-len / 2 + 0.3, len / 2 - 0.3]) {
    tline([cxw + ax * u - nx * dep / 2, y - 0.2, czw + az * u - nz * dep / 2], [cxw + ax * u + nx * dep / 2 * 0.9, y - 2.4, czw + az * u + nz * dep / 2 * 0.9], 1, 0x8e6c44);
  }
  // outer rail
  for (let u = -len / 2; u <= len / 2; u += FS * 2) {
    const x = cxw + ax * u + nx * dep / 2, z = czw + az * u + nz * dep / 2;
    tset(x, y + 0.5, z, 0x6e5337); tset(x, y + 1.0, z, 0x6e5337);
  }
  TWM.stage.push({ x: cxw, y: y + 0.5, z: czw, nx, nz, ax, az, len, dep, yaw: Math.atan2(-nx, -nz) });
}
for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
  for (const y of [9.5, 16.5]) { staging(sx, sz, y, 'z'); staging(sx, sz, y, 'x'); }
}
for (const sx of [-1, 1]) for (const sz of [-1, 1]) { staging(sx, sz, 34.2, sx * sz > 0 ? 'z' : 'x'); }

// ---------------------------------------------------------------- walk beams (workers balance on these)
{
  for (const y of [30, 36, 42]) for (let f = 0; f < 4; f++) {
    const [pa, g] = faceFrame(f, y);
    TWM.walk.push({ a: pa(-g + 0.6), b: pa(g - 0.6), y: y + 0.5 });
  }
  for (const y of [54, 60, 68, 76]) for (let f = 0; f < 4; f += 1) {
    if (hsh(y, f, 2) < 0.35) continue;
    const [pa, g] = faceFrame(f, LV2.reduce((p, c) => (Math.abs(c - y) < Math.abs(p - y) ? c : p), 0));
    const yy = LV2.reduce((p, c) => (Math.abs(c - y) < Math.abs(p - y) ? c : p), 0);
    TWM.walk.push({ a: faceFrame(f, yy)[0](-g + 0.5), b: faceFrame(f, yy)[0](g - 0.5), y: yy + 0.5 });
  }
}
window.__tower = TW;
