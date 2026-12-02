// ---------------------------------------------------------------------------
// Hull lines. x forward, y up (0 = design waterline), z to starboard.
// A clipper: raked hollow entry, long run, rounded counter stern.
// ---------------------------------------------------------------------------
const sheerY = x => 2.15 + 0.98 * Math.pow(Math.max(x, 0) / 32.5, 2.3) + 0.58 * Math.pow(Math.max(-x, 0) / 32.5, 2.0);
const POOP_X = -16.0, FOCS_X = 20.6;
const poopY = x => sheerY(x) + 1.55;
const focsY = x => sheerY(x) + 1.45;
const deckAt = x => (x < POOP_X ? poopY(x) : x > FOCS_X ? focsY(x) : sheerY(x));
// outer shell height (bulwarks, rising at the poop and fo'c'sle breaks)
function hullTopY(x) {
  const main = sheerY(x) + 1.16;
  const poop = poopY(x) + 0.30, fc = focsY(x) + 0.30;
  return lerp(lerp(main, poop, 1 - smooth(POOP_X - 0.25, POOP_X + 0.55, x)), fc, smooth(FOCS_X - 0.7, FOCS_X + 0.1, x));
}
const yKeelS = s => lerp(-5.98, -5.36, smooth(0, 1, s));
const xStemC = makeCurve([[-5.98, 22.2], [-5.36, 23.6], [-4.9, 25.6], [-4.0, 27.25], [-2.2, 28.55], [0, 29.35], [1.2, 30.05], [2.4, 31.05], [3.4, 31.95], [4.4, 32.85], [5.4, 33.6], [7.2, 34.6]]);
const xAftC = makeCurve([[-5.98, -27.9], [-5.2, -28.15], [-2.5, -28.4], [0.2, -28.62], [0.7, -28.95], [1.2, -29.9], [1.7, -30.95], [2.15, -31.65], [2.6, -31.95], [3.6, -32.2], [4.8, -32.45], [7, -32.7]]);
const sternBulge = y => 0.85 * smooth(0.55, 2.1, y);
const BEAM_HALF = 5.46;

function midSection(y) {
  const yk = -5.62;
  if (y <= 0) {
    const e = sat((y - yk) / -yk);
    return BEAM_HALF * Math.pow(1 - Math.pow(1 - e, 2.25), 0.80);
  }
  return BEAM_HALF * (1 + 0.016 * smooth(0, 1.3, y)) - 0.17 * Math.pow(Math.max(y - 1.3, 0) / 3.2, 1.5) * BEAM_HALF * 0.28;
}
// half breadth at fraction s along the length (0 stern .. 1 stem) and height y
function halfAt(s, y) {
  const sm = 0.515;
  const hf = smooth(-3.0, 4.0, y);
  let F, endness, minT = 0.15;
  const eta = sat((y + 5.62) / 5.62);
  if (s >= sm) {
    const u = sat((s - sm) / (1 - sm));
    const a = lerp(1.85, 3.25, hf), b = lerp(1.28, 0.82, hf);
    F = Math.pow(Math.max(0, 1 - Math.pow(u, a)), b);
    F -= 0.07 * Math.exp(-(((u - 0.80) / 0.13) ** 2)) * (1 - smooth(-0.4, 2.8, y));
    endness = smooth(0.28, 1.0, u);
  } else {
    const u = sat((sm - s) / sm);
    const under = Math.pow(Math.max(0, 1 - Math.pow(u, lerp(2.05, 2.7, hf))), 1.06);
    const tw = lerp(0.34, 0.665, smooth(0.9, 3.0, y));
    let over = tw + (1 - tw) * Math.pow(Math.max(0, 1 - Math.pow(u, 2.5)), 0.72);
    const w = smooth(0.35, 2.0, y);
    F = lerp(under, over, w);
    endness = smooth(0.35, 1.0, u) * (1 - w);
  }
  let M = midSection(y);
  if (y < 0) {
    const vee = BEAM_HALF * Math.pow(eta, 1.75);
    M = lerp(M, vee, endness);
  }
  let b = M * Math.max(F, 0);
  // flare of the clipper bow above the water
  b += 0.78 * smooth(0.60, 0.88, s) * (1 - smooth(0.935, 1.0, s)) * Math.pow(Math.max(y, 0) / 4.2, 1.35);
  return Math.max(b, minT);
}
function xAt(s, y, aftBulge = true) {
  const a = xAftC(y) + (aftBulge ? sternBulge(y) * (1 - smooth(0.0, 0.16, s)) : 0);
  return lerp(a, xStemC(y), s);
}
function sFromX(x, y) {
  const a = xAftC(y), b = xStemC(y);
  return (x - a) / (b - a);
}
// half breadth at ship coordinates; negative outside the hull
function hullHalf(x, y) {
  const s = sFromX(x, y);
  if (s < 0 || s > 1) return -10;
  if (y < yKeelS(s)) return -10;
  return halfAt(s, Math.min(y, hullTopY(x)));
}
function topYAtS(s) {
  let y = 4.0;
  for (let i = 0; i < 5; i++) y = hullTopY(xAt(s, y));
  return y;
}
const rowS = (i, n) => { const t = i / n; return lerp(t, 0.5 - 0.5 * Math.cos(Math.PI * t), 0.72); };
function hullYV(s, v) {
  const yk = yKeelS(s), yt = topYAtS(s);
  if (v < 0.40) return lerp(yk, -0.75, Math.pow(v / 0.40, 0.92));
  if (v < 0.56) return lerp(-0.75, 0.68, (v - 0.40) / 0.16);
  return lerp(0.68, yt, (v - 0.56) / 0.44);
}

function makeHullLUT() {
  const W = 720, H = 320, x0 = -36, w = 72, y0 = -7, h = 16;
  const data = new Float32Array(W * H * 4);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const x = x0 + (i + 0.5) / W * w, y = y0 + (j + 0.5) / H * h;
    let b = hullHalf(x, y);
    if (y > hullTopY(x)) b = hullHalf(x, hullTopY(x) - 0.05);
    data[(j * W + i) * 4] = b;
  }
  const tx = dataTex(data, W, H, { type: THREE.FloatType });
  const half = new Uint16Array(W * H * 4);
  for (let i = 0; i < data.length; i++) half[i] = THREE.DataUtils.toHalfFloat(data[i]);
  const ht = dataTex(half, W, H, { type: THREE.HalfFloatType, min: THREE.LinearFilter, mag: THREE.LinearFilter });
  tx.dispose();
  U.uHullLUT.value = ht;
  U.uHullLUTXf.value.set(x0, y0, w, h);
}

// rectangular-section moulding swept along a path, kept upright
function sweepRect(g, pts, w, h, o = {}) {
  const n = pts.length;
  const ring = [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]];
  const c = o.chamfer !== undefined ? o.chamfer : 0.18;
  const sec = [[-0.5, -0.5 + c], [-0.5 + c, -0.5], [0.5 - c, -0.5], [0.5, -0.5 + c], [0.5, 0.5 - c], [0.5 - c, 0.5], [-0.5 + c, 0.5], [-0.5, 0.5 - c]];
  const up = V3(0, 1, 0);
  let acc = 0;
  const frames = pts.map((p, i) => {
    const t = V3().subVectors(pts[Math.min(i + 1, n - 1)], pts[Math.max(i - 1, 0)]).normalize();
    let r = V3().crossVectors(t, up);
    if (r.lengthSq() < 1e-6) r = V3(0, 0, 1);
    r.normalize();
    const u = V3().crossVectors(r, t).normalize();
    if (i) acc += p.distanceTo(pts[i - 1]);
    return { p, r, u, acc };
  });
  for (let k = 0; k < 8; k++) {
    const a = sec[k], b = sec[(k + 1) % 8];
    g.grid(1, n - 1, (i, j) => {
      const f = frames[j], q = i === 0 ? a : b;
      const wj = typeof w === 'function' ? w(j / (n - 1)) : w, hj = typeof h === 'function' ? h(j / (n - 1)) : h;
      return { p: V3().copy(f.p).addScaledVector(f.r, q[0] * wj).addScaledVector(f.u, q[1] * hj), u: f.acc, v: (k + i) * 0.5 * (wj + hj) * 0.25 };
    }, Object.assign({}, o, { flip: !o.flip }));
  }
  for (const end of [0, n - 1]) {
    const f = frames[end];
    const wj = typeof w === 'function' ? w(end / (n - 1)) : w, hj = typeof h === 'function' ? h(end / (n - 1)) : h;
    const poly = sec.map(q => V3().copy(f.p).addScaledVector(f.r, q[0] * wj).addScaledVector(f.u, q[1] * hj));
    const out = V3().subVectors(pts[Math.min(end + 1, n - 1)], pts[Math.max(end - 1, 0)]).multiplyScalar(end === 0 ? -1 : 1);
    g.prism(poly, V3(), Object.assign({}, o, { face: out }));
  }
}

// points along the shell at a height function of x
function shellLine(yOfX, side, s0, s1, n, out = 0) {
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const s = lerp(s0, s1, rowS(i, n));
    let y = yOfX(xAt(s, 2));
    for (let k = 0; k < 3; k++) y = yOfX(xAt(s, y));
    const x = xAt(s, y);
    pts.push(V3(x, y, side * (halfAt(s, y) + out)));
  }
  return pts;
}

const STERN_WIN = { y0: 2.86, y1: 3.74, hw: 0.37, zs: [-2.1, -1.05, 0, 1.05, 2.1] };
const transomX = (y, z) => { const bt = halfAt(0, y); return xAftC(y) + sternBulge(y) * Math.pow(clamp(z / bt, -1, 1), 2); };

function buildHullShell(G) {
  const NS = 232, NV = 96;
  // girth and arc length tables for plank coordinates
  const pts = [];
  for (let j = 0; j <= NV; j++) {
    const row = [];
    for (let i = 0; i <= NS; i++) {
      const s = rowS(i, NS), y = hullYV(s, j / NV);
      row.push(V3(xAt(s, y), y, halfAt(s, y)));
    }
    pts.push(row);
  }
  const U_ = [], Gd = [];
  for (let j = 0; j <= NV; j++) {
    U_.push([pts[j][0].x]);
    for (let i = 1; i <= NS; i++) U_[j].push(U_[j][i - 1] + pts[j][i].distanceTo(pts[j][i - 1]));
  }
  for (let i = 0; i <= NS; i++) {
    let acc = 0;
    for (let j = 0; j <= NV; j++) { if (j) acc += pts[j][i].distanceTo(pts[j - 1][i]); (Gd[j] || (Gd[j] = []))[i] = acc; }
  }
  for (const side of [1, -1]) {
    G.grid(NS, NV, (i, j) => {
      const p = pts[j][i];
      return { p: V3(p.x, p.y, p.z * side), u: U_[j][i], v: Gd[j][i], a: [p.y - sheerY(p.x), 0] };
    }, { mat: MAT.HULL, flip: side < 0 });
  }
  // transom / counter face, curved in plan, with window openings cut in the shader
  const NY = 90, NZ = 44;
  const y0 = yKeelS(0), y1 = topYAtS(0);
  G.grid(NZ, NY, (i, j) => {
    const y = lerp(y0, y1, j / NY), t = (i / NZ) * 2 - 1, bt = halfAt(0, y), z = t * bt;
    const x = transomX(y, z);
    return { p: V3(x, y, z), u: z + 40, v: y - sheerY(x) + 6, a: [y - sheerY(x), 2] };
  }, { mat: MAT.HULL });
}

function buildHullTrim(G, rustList) {
  // keel, stem and sternpost timbers
  const keel = [];
  for (let i = 0; i <= 60; i++) { const s = i / 60; const y = yKeelS(s); keel.push(V3(xAt(s, y, false), y - 0.12, 0)); }
  sweepRect(G, keel, 0.34, 0.34, { mat: MAT.HULL });
  const stem = [];
  for (let i = 0; i <= 70; i++) { const y = lerp(-5.36, hullTopY(32.9) + 0.02, i / 70); stem.push(V3(xStemC(y) + 0.06, y, 0)); }
  G.tube(stem, s => lerp(0.2, 0.15, s), 10, { mat: MAT.HULL });
  const post = [];
  for (let i = 0; i <= 30; i++) { const y = lerp(-6.05, 0.5, i / 30); post.push(V3(xAftC(y) - 0.05, y, 0)); }
  G.tube(post, 0.17, 8, { mat: MAT.HULL, up: V3(0, 0, 1) });
  for (const side of [1, -1]) {
    // wales and rubbing strakes standing proud of the planking
    const wale = (off, w, h, mat, s0 = 0.004, s1 = 0.992) => sweepRect(G, shellLine(x => sheerY(x) + off, side, s0, s1, 150, w * 0.28), w, h, { mat, chamfer: 0.28 });
    wale(-0.88, 0.11, 0.20, MAT.BLACKWOOD);
    wale(-1.22, 0.11, 0.19, MAT.BLACKWOOD);
    wale(-0.10, 0.075, 0.085, MAT.BLACKWOOD);
    sweepRect(G, shellLine(x => hullTopY(x) - 0.14, side, 0.002, 0.991, 160, 0.03), 0.075, 0.075, { mat: MAT.BLACKWOOD });
    // cap rail
    const cap = shellLine(x => hullTopY(x) + 0.035, side, 0.001, 0.9925, 190, -0.07);
    sweepRect(G, cap, 0.30, 0.085, { mat: MAT.VARNISH, chamfer: 0.22 });
    // gunport lids along the ochre band
    for (let k = 0; k < 10; k++) {
      const x = -13.2 + k * 3.45;
      const y = sheerY(x) - 0.415;
      const b = hullHalf(x, y), b2 = hullHalf(x + 0.3, y), bu = hullHalf(x, y + 0.25), bd = hullHalf(x, y - 0.25);
      const yaw = Math.atan2(b2 - b, 0.3), tilt = Math.atan2(bu - bd, 0.5);
      const m = new THREE.Matrix4().compose(V3(x, y, side * (b + 0.012)), new THREE.Quaternion().setFromEuler(new THREE.Euler(side * tilt, -side * yaw, 0, 'YXZ')), V3(1, 1, 1));
      const at = (dx, dy, dz) => m.clone().multiply(mT(dx, dy, side * dz));
      for (const [dx, dy, sx, sy] of [[0, 0.215, 0.70, 0.032], [0, -0.215, 0.70, 0.032], [-0.34, 0, 0.032, 0.43], [0.34, 0, 0.032, 0.43]]) G.box(sx, sy, 0.035, at(dx, dy, 0.008), { mat: MAT.BLACKWOOD, bevel: 0.006 });
      for (const hx of [-0.2, 0.2]) { G.box(0.05, 0.2, 0.02, at(hx, 0.16, 0.04), { mat: MAT.IRON }); G.box(0.09, 0.05, 0.05, at(hx, 0.245, 0.03), { mat: MAT.IRON }); }
      G.add(new THREE.TorusGeometry(0.035, 0.008, 6, 12), at(0, -0.13, 0.045), { mat: MAT.IRON });
      rustList.push([x - 0.2, y + 0.1, side, 0.28], [x + 0.2, y + 0.1, side, 0.22]);
    }
    // freeing ports at the foot of the waist bulwark
    for (let k = 0; k < 7; k++) {
      const x = -12.4 + k * 4.85;
      const y = sheerY(x) + 0.17;
      const b = hullHalf(x, y), b2 = hullHalf(x + 0.3, y);
      const yaw = Math.atan2(b2 - b, 0.3);
      const m = new THREE.Matrix4().compose(V3(x, y, side * (b + 0.01)), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, -side * yaw, 0)), V3(1, 1, 1));
      G.box(0.82, 0.24, 0.02, m, { mat: MAT.PLAIN, tint: [0.003, 0.003, 0.003], p1: 0.9 });
      G.box(0.8, 0.21, 0.03, m.clone().multiply(mT(0, -0.012, side * 0.045)).multiply(new THREE.Matrix4().makeRotationX(-side * 0.22)), { mat: MAT.BLACKWOOD });
      for (const hx of [-0.28, 0.28]) G.box(0.06, 0.07, 0.04, m.clone().multiply(mT(hx, 0.115, side * 0.03)), { mat: MAT.IRON });
      rustList.push([x - 0.28, y + 0.08, side, 0.5]);
    }
    // hawse holes with iron rings
    for (const hx of [27.55, 28.75]) {
      const y = sheerY(hx) - 0.42;
      const b = hullHalf(hx, y), yaw = Math.atan2(hullHalf(hx + 0.25, y) - b, 0.25);
      const m = new THREE.Matrix4().compose(V3(hx, y, side * (b + 0.02)), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, -side * yaw, 0)), V3(1, 1, 1));
      G.add(new THREE.TorusGeometry(0.2, 0.065, 10, 24), m, { mat: MAT.IRON });
      G.add(new THREE.CircleGeometry(0.19, 20), side > 0 ? m.clone().multiply(mT(0, 0, 0.004)) : m.clone().multiply(mT(0, 0, -0.004)).multiply(new THREE.Matrix4().makeRotationY(Math.PI)), { mat: MAT.PLAIN, tint: [0.002, 0.002, 0.002], p1: 1 });
      rustList.push([hx, y - 0.18, side, 1.0]);
    }
  }
  buildStern(G, rustList);
  buildRudder(G, rustList);
  buildBow(G, rustList);
}

// stroke letterforms for the name, in a unit-height box
const LETTERS = {
  S: { w: 0.62, s: [[[0.58, 0.84], [0.46, 0.99], [0.24, 1.0], [0.07, 0.86], [0.1, 0.66], [0.31, 0.55], [0.5, 0.45], [0.6, 0.27], [0.52, 0.07], [0.3, -0.0], [0.12, 0.04], [0.02, 0.18]]] },
  T: { w: 0.66, s: [[[0.0, 1.0], [0.66, 1.0]], [[0.33, 1.0], [0.33, 0.0]], [[0.2, 0.0], [0.46, 0.0]], [[0.0, 1.0], [0.0, 0.84]], [[0.66, 1.0], [0.66, 0.84]]] },
  O: { w: 0.72, s: [[[0.36, 1.0], [0.12, 0.9], [0.01, 0.62], [0.01, 0.38], [0.12, 0.1], [0.36, 0.0], [0.6, 0.1], [0.71, 0.38], [0.71, 0.62], [0.6, 0.9], [0.36, 1.0]]] },
  R: { w: 0.66, s: [[[0.08, 0.0], [0.08, 1.0]], [[0.0, 1.0], [0.4, 1.0], [0.56, 0.9], [0.58, 0.73], [0.45, 0.58], [0.08, 0.54]], [[0.28, 0.54], [0.5, 0.18], [0.66, 0.0]], [[0.0, 0.0], [0.2, 0.0]]] },
  M: { w: 0.82, s: [[[0.07, 0.0], [0.1, 1.0]], [[0.1, 1.0], [0.41, 0.22]], [[0.41, 0.22], [0.72, 1.0]], [[0.72, 1.0], [0.76, 0.0]], [[0.0, 0.0], [0.17, 0.0]], [[0.66, 0.0], [0.84, 0.0]], [[0.0, 1.0], [0.1, 1.0]], [[0.72, 1.0], [0.82, 1.0]]] },
  P: { w: 0.62, s: [[[0.08, 0.0], [0.08, 1.0]], [[0.0, 1.0], [0.42, 1.0], [0.58, 0.88], [0.6, 0.7], [0.46, 0.54], [0.08, 0.5]], [[0.0, 0.0], [0.2, 0.0]]] },
  E: { w: 0.6, s: [[[0.08, 0.0], [0.08, 1.0]], [[0.0, 1.0], [0.56, 1.0], [0.57, 0.82]], [[0.08, 0.53], [0.4, 0.53]], [[0.4, 0.64], [0.4, 0.42]], [[0.0, 0.0], [0.58, 0.0], [0.6, 0.2]]] },
  L: { w: 0.58, s: [[[0.1, 1.0], [0.1, 0.0]], [[0.0, 1.0], [0.24, 1.0]], [[0.0, 0.0], [0.56, 0.0], [0.58, 0.22]]] },
  ' ': { w: 0.4, s: [] },
};

function buildName(G, text, yBase, hgt) {
  const gap = 0.2;
  let total = 0;
  for (const c of text) total += LETTERS[c].w + gap;
  total -= gap;
  let cur = -total * hgt / 2;
  for (const c of text) {
    const L = LETTERS[c];
    for (const stroke of L.s) {
      const raw = stroke.map(([px, py]) => V3(cur + px * hgt, yBase + py * hgt, 0));
      const path = [];
      for (let k = 0; k < raw.length - 1; k++) for (let q = 0; q < 5; q++) path.push(V3().lerpVectors(raw[k], raw[k + 1], q / 5));
      path.push(raw[raw.length - 1]);
      const smoothed = raw.length > 3 ? spline(raw, raw.length * 6) : path;
      const mapped = smoothed.map(p => V3(transomX(p.y, p.x) - 0.045, p.y, p.x));
      G.tube(mapped, (s, i) => (raw.length > 3 ? 0.027 + 0.008 * Math.sin(s * Math.PI) : 0.031), 8, { mat: MAT.GILT, up: V3(1, 0, 0), flat: 0.75 });
    }
    cur += (L.w + gap) * hgt;
  }
}

function volute(center, ex, ey, r0, turns, n, dir = 1, start = 0) {
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, a = start + dir * t * turns * TAU, r = r0 * (1 - 0.82 * t);
    pts.push(V3().copy(center).addScaledVector(ex, Math.cos(a) * r).addScaledVector(ey, Math.sin(a) * r));
  }
  return pts;
}

function buildStern(G, rustList) {
  const W = STERN_WIN;
  const onT = (z, y, out) => V3(transomX(y, z) - out, y, z);
  // window frames, glazing sill and carved pilasters
  for (const zc of W.zs) {
    const rim = (y, a, b) => { const p = []; for (let i = 0; i <= 8; i++) p.push(onT(lerp(a, b, i / 8), y, 0.03)); return p; };
    sweepRect(G, rim(W.y0 - 0.03, zc - W.hw - 0.05, zc + W.hw + 0.05), 0.09, 0.075, { mat: MAT.WHITE });
    sweepRect(G, rim(W.y1 + 0.03, zc - W.hw - 0.05, zc + W.hw + 0.05), 0.07, 0.065, { mat: MAT.WHITE });
    for (const e of [-1, 1]) {
      const z = zc + e * (W.hw + 0.03);
      G.tube([onT(z, W.y0 - 0.04, 0.03), onT(z, (W.y0 + W.y1) / 2, 0.035), onT(z, W.y1 + 0.04, 0.03)], 0.035, 6, { mat: MAT.WHITE, square: 1, up: V3(1, 0, 0) });
    }
    // little arched hood above each light
    const arch = [];
    for (let i = 0; i <= 14; i++) { const t = i / 14, z = zc + (t * 2 - 1) * (W.hw + 0.08); arch.push(onT(z, W.y1 + 0.09 + 0.1 * Math.sin(t * Math.PI), 0.05)); }
    G.tube(arch, 0.022, 6, { mat: MAT.GILT, up: V3(1, 0, 0) });
  }
  for (let i = 0; i <= 5; i++) {
    const z = -2.625 + i * 1.05;
    G.tube([onT(z, 2.74, 0.045), onT(z, 3.35, 0.07), onT(z, 3.9, 0.045)], s => 0.035 + 0.018 * Math.sin(s * 20), 7, { mat: MAT.GILT, up: V3(1, 0, 0) });
  }
  // mouldings across the counter
  const across = (y, r, mat, k = 0.985) => { const p = []; const bt = halfAt(0, y) * k; for (let i = 0; i <= 40; i++) p.push(onT((i / 20 - 1) * bt, y, 0.03)); G.tube(p, r, 7, { mat, up: V3(1, 0, 0) }); };
  across(2.68, 0.062, MAT.BLACKWOOD); across(2.76, 0.022, MAT.GILT);
  across(4.06, 0.05, MAT.BLACKWOOD); across(4.13, 0.018, MAT.GILT);
  across(1.86, 0.05, MAT.BLACKWOOD); across(1.93, 0.02, MAT.GILT);
  across(topYAtS(0) + 0.02, 0.075, MAT.VARNISH, 1.0);
  buildName(G, 'STORM PETREL', 2.17, 0.34);
  // scrolls flanking the name and a carved crest on the taffrail
  for (const side of [1, -1]) {
    const ez = V3(0.12 * side, 0, side).normalize(), ey = V3(0, 1, 0);
    const c = onT(side * 2.86, 2.34, 0.05);
    G.tube(volute(c, ez, ey, 0.24, 1.7, 40, 1, Math.PI), s => 0.036 * (1 - s * 0.55), 6, { mat: MAT.GILT });
    const stemS = [onT(side * 2.62, 2.34, 0.05), onT(side * 2.75, 2.12, 0.06), onT(side * 3.02, 2.07, 0.05)];
    G.tube(spline(stemS, 16), s => 0.03 * (1 - s * 0.7), 6, { mat: MAT.GILT });
    const wing = [];
    for (let i = 0; i <= 20; i++) { const t = i / 20; wing.push(onT(side * (0.16 + t * 1.45), 4.30 + 0.17 * Math.sin(t * Math.PI * 0.9) - t * 0.05, 0.05)); }
    G.tube(wing, s => 0.05 * (1 - s * 0.75), 7, { mat: MAT.GILT, up: V3(1, 0, 0) });
    for (let k = 1; k < 8; k++) {
      const t = k / 8, base = wing[Math.round(t * 20)];
      G.tube([base.clone(), onT(side * (0.28 + t * 1.55), 4.2 + 0.05 * Math.sin(t * 3), 0.05)], s => 0.028 * (1 - s * 0.8), 5, { mat: MAT.GILT });
    }
  }
  G.add(new THREE.SphereGeometry(0.13, 14, 10), new THREE.Matrix4().compose(onT(0, 4.34, 0.06), new THREE.Quaternion(), V3(0.45, 1.1, 0.9)), { mat: MAT.GILT });
  // quarter badges: small glazed galleries on each quarter
  for (const side of [1, -1]) {
    const sA = 0.024, sB = 0.098;
    const at = (s, y, out) => V3(xAt(s, y), y, side * (halfAt(s, y) + out));
    const prof = t => Math.pow(Math.sin(Math.PI * clamp(0.08 + t * 0.84, 0, 1)), 0.6);
    G.grid(24, 14, (i, j) => {
      const t = i / 24, v = j / 14, y = lerp(2.62, 4.0, v), s = lerp(sA, sB, t);
      const bulge = 0.34 * prof(t) * (v < 0.22 ? Math.sin((v / 0.22) * Math.PI / 2) : v > 0.86 ? 1 + (v - 0.86) * 0.9 : 1);
      return { p: at(s, y, bulge), u: t * 2.4, v: y, a: [0.5, 0] };
    }, { mat: MAT.BLACKWOOD, flip: side < 0 });
    for (let w = 0; w < 3; w++) {
      const t0 = 0.12 + w * 0.28, t1 = t0 + 0.2;
      G.grid(6, 2, (i, j) => { const t = lerp(t0, t1, i / 6), y = lerp(2.98, 3.62, j / 2); return { p: at(lerp(sA, sB, t), y, 0.34 * prof(t) + 0.012), u: i * 0.07, v: j * 0.32 }; }, { mat: MAT.WINDOWGLOW, p1: EMIT.WINDOW, room: 0, flip: side < 0 });
      for (const y of [2.96, 3.64]) { const p = []; for (let i = 0; i <= 6; i++) { const t = lerp(t0 - 0.02, t1 + 0.02, i / 6); p.push(at(lerp(sA, sB, t), y, 0.34 * prof(t) + 0.02)); } G.tube(p, 0.024, 6, { mat: MAT.GILT }); }
      for (const t of [t0 - 0.02, t1 + 0.02]) G.tube([at(lerp(sA, sB, t), 2.96, 0.34 * prof(t) + 0.02), at(lerp(sA, sB, t), 3.64, 0.34 * prof(t) + 0.02)], 0.02, 6, { mat: MAT.GILT });
    }
    for (const [y, r] of [[2.63, 0.05], [3.76, 0.035], [4.03, 0.055]]) {
      const p = []; for (let i = 0; i <= 24; i++) { const t = i / 24; p.push(at(lerp(sA - 0.006, sB + 0.008, t), y, (y < 2.7 ? 0.04 : 0.37 * prof(t)) + 0.01)); }
      G.tube(p, r, 7, { mat: y === 3.76 ? MAT.GILT : MAT.VARNISH });
    }
    const ex = V3(1, 0, 0), ey = V3(0, 1, 0);
    G.tube(volute(at(0.105, 2.52, 0.1), ex, ey, 0.26, 1.6, 36, -1, 2.4), s => 0.042 * (1 - s * 0.6), 6, { mat: MAT.GILT });
    G.tube(spline([at(0.085, 2.62, 0.08), at(0.062, 2.35, 0.1), at(0.035, 2.26, 0.07), at(0.012, 2.4, 0.06)], 24), s => 0.045 * (1 - s * 0.5), 6, { mat: MAT.GILT });
  }
}

function buildRudder(G, rustList) {
  const outline = [];
  const aft = makeCurve([[-5.95, -29.35], [-4.6, -29.75], [-2.0, -29.92], [0.0, -29.72], [0.85, -29.25]]);
  for (let i = 0; i <= 18; i++) { const y = lerp(-5.9, 0.85, i / 18); outline.push(V3(aft(y), y, -0.1)); }
  for (let i = 18; i >= 0; i--) { const y = lerp(-5.9, 0.85, i / 18); outline.push(V3(Math.min(xAftC(y) - 0.19, aft(y) + 0.9 + 0.1), y, -0.1)); }
  G.prism(outline, V3(0, 0, 0.2), { mat: MAT.HULL, p2: 0 });
  G.cyl(V3(-28.82, 0.7, 0), V3(-29.1, 1.55, 0), 0.17, 0.17, 12, { mat: MAT.HULL });
  for (const y of [-5.15, -3.7, -2.15, -0.7, 0.35]) {
    for (const side of [1, -1]) G.box(1.0, 0.13, 0.028, mT((aft(y) + xAftC(y)) / 2 + 0.06, y, side * 0.118), { mat: MAT.BRASS, p1: 0.08 });
    G.cyl(V3(xAftC(y) - 0.16, y - 0.14, 0), V3(xAftC(y) - 0.16, y + 0.14, 0), 0.07, 0.07, 8, { mat: MAT.BRASS, p1: 0.06 });
    for (const side of [1, -1]) G.box(0.7, 0.1, 0.03, mT(xAftC(y) + 0.28, y, side * 0.19), { mat: MAT.BRASS, p1: 0.05 });
  }
}

function buildBow(G, rustList) {
  const dark = [0.060, 0.043, 0.030], breast = [0.135, 0.092, 0.055], white = [0.70, 0.68, 0.61];
  // ---- figurehead: a storm petrel breasting the sea, wings swept back -----
  // compact body, short neck, round head and the petrel's hooked, tube-nosed bill
  const spine = spline([V3(31.5, 2.62, 0), V3(32.3, 2.86, 0), V3(33.05, 3.18, 0), V3(33.68, 3.56, 0), V3(34.02, 3.92, 0)], 40);
  const rad = makeCurve([[0, 0.06], [0.2, 0.28], [0.46, 0.50], [0.66, 0.50], [0.82, 0.34], [0.92, 0.27], [1.0, 0.24]]);
  G.tube(spine, s => rad(s), 22, { mat: MAT.CARVED, tint: dark, up: V3(0, 0, 1), flat: 1.0 });
  G.add(new THREE.SphereGeometry(0.34, 24, 16), new THREE.Matrix4().compose(V3(33.62, 3.42, 0), new THREE.Quaternion().setFromAxisAngle(V3(0, 0, 1), 0.7), V3(1.35, 0.95, 0.92)), { mat: MAT.CARVED, tint: breast });
  G.add(new THREE.SphereGeometry(0.295, 24, 16), new THREE.Matrix4().compose(V3(34.12, 4.10, 0), new THREE.Quaternion().setFromAxisAngle(V3(0, 0, 1), 0.2), V3(1.12, 1.0, 0.9)), { mat: MAT.CARVED, tint: dark });
  G.tube(spline([V3(34.36, 4.13, 0), V3(34.60, 4.09, 0), V3(34.76, 3.99, 0), V3(34.77, 3.84, 0)], 16), s => 0.125 * (1 - s * 0.80), 12, { mat: MAT.GILT });
  G.tube([V3(34.35, 4.23, 0), V3(34.56, 4.20, 0)], 0.052, 10, { mat: MAT.CARVED, tint: [0.03, 0.022, 0.015] });
  G.add(new THREE.TorusGeometry(0.255, 0.022, 8, 30), mAt(V3(33.94, 3.88, 0), Math.PI / 2, 0, -0.75), { mat: MAT.GILT });
  for (const side of [1, -1]) {
    G.add(new THREE.SphereGeometry(0.06, 14, 10), mT(34.27, 4.19, side * 0.22), { mat: MAT.GILT });
    G.add(new THREE.SphereGeometry(0.026, 10, 8), mT(34.30, 4.195, side * 0.272), { mat: MAT.PLAIN, tint: [0.004, 0.003, 0.002], p1: 0.15 });
    // the white rump patch every petrel shows
    G.add(new THREE.SphereGeometry(0.3, 18, 12), new THREE.Matrix4().compose(V3(32.12, 2.93, side * 0.19), new THREE.Quaternion().setFromAxisAngle(V3(0, 0, 1), 0.40), V3(1.55, 0.72, 0.60)), { mat: MAT.CARVED, tint: white });
    const onBow = (x, y, o) => V3(x, y, side * (Math.max(hullHalf(Math.min(x, xStemC(y) - 0.05), y), 0.16) + o));
    const feather = (a, b, c, width, tint, lift, gilt) => {
      const path = spline([a, b, c], 18);
      sweepRect(G, path, s => width * Math.sin(Math.PI * clamp(s * 0.84 + 0.11, 0, 1)) * 0.34 + 0.014, s => width * Math.sin(Math.PI * clamp(s * 0.88 + 0.08, 0, 1)) + 0.02, { mat: MAT.CARVED, tint, chamfer: 0.34 });
      if (gilt) {
        G.tube(path.map(p => V3(p.x, p.y + lift, p.z + side * width * 0.2)), s => 0.017 * (1 - s * 0.6), 5, { mat: MAT.GILT });
        G.tube(path.map((p, i) => V3(p.x, p.y - width * 0.46 * Math.sin(Math.PI * clamp(i / 18 * 0.88 + 0.08, 0, 1)), p.z + side * 0.02)), s => 0.012 * (1 - s * 0.6), 5, { mat: MAT.GILT });
      }
    };
    // shoulder of the folded wing
    G.add(new THREE.SphereGeometry(0.36, 20, 14), new THREE.Matrix4().compose(V3(33.12, 3.40, side * 0.35), new THREE.Quaternion().setFromAxisAngle(V3(0, 0, 1), 0.52), V3(1.6, 0.82, 0.50)), { mat: MAT.CARVED, tint: breast });
    // long primaries streaming aft along the cutwater
    for (let k = 0; k < 7; k++) {
      const f = k / 6;
      const a = V3(33.25 - f * 0.40, 3.72 - f * 0.60, side * (0.47 + f * 0.01));
      const tipX = 29.35 + f * 1.45, tipY = 3.30 - f * 1.72;
      const mid = onBow(lerp(a.x, tipX, 0.50), lerp(a.y, tipY, 0.50) + 0.24 - f * 0.12, 0.22);
      feather(a, mid, onBow(tipX, tipY, 0.09), 0.30 - f * 0.055, k % 2 ? dark : breast, 0.075, true);
    }
    // coverts
    for (let k = 0; k < 5; k++) {
      const f = k / 4;
      const a = V3(33.45 - f * 0.24, 3.74 - f * 0.46, side * 0.55);
      const tx = 32.15 - f * 0.30 + 0.3, ty = 3.50 - f * 0.70;
      feather(a, onBow((a.x + tx) / 2, (a.y + ty) / 2 + 0.1, 0.34), onBow(tx, ty, 0.27), 0.22, k % 2 ? breast : dark, 0.055, true);
    }
    // forked tail
    for (let k = 0; k < 3; k++) feather(V3(31.85, 2.76, side * 0.17), onBow(31.0, 2.48 - k * 0.24, 0.13), onBow(30.2 + k * 0.30, 2.25 - k * 0.42, 0.06), 0.19, dark, 0.045, k === 0);
    // little webbed feet pattering on the water, as petrels do
    G.tube(spline([V3(33.05, 2.82, side * 0.22), V3(32.95, 2.34, side * 0.27), V3(32.72, 2.06, side * 0.28)], 14), 0.052, 8, { mat: MAT.GILT });
    for (let t = -1; t <= 1; t++) G.tube([V3(32.72, 2.06, side * 0.28), V3(32.36, 1.86 + t * 0.13, side * 0.30)], s => 0.036 * (1 - s * 0.6), 6, { mat: MAT.GILT });
    // ---- trailboards: carved scrollwork running aft from the figurehead ----
    const board = [onBow(31.5, 2.35, 0.035), onBow(30.6, 1.92, 0.035), onBow(29.7, 1.72, 0.035), onBow(28.8, 1.80, 0.035), onBow(27.8, 1.98, 0.035), onBow(26.7, 2.06, 0.03)];
    const run = spline(board, 70);
    sweepRect(G, run, 0.05, s => 0.34 * (1 - s * 0.55), { mat: MAT.BLACKWOOD });
    const vine = run.map((p, i) => V3(p.x, p.y + 0.075 * Math.sin(i * 0.42), p.z + side * 0.04));
    G.tube(vine, s => 0.026 * (1 - s * 0.6), 6, { mat: MAT.GILT });
    for (let k = 1; k < 10; k++) {
      const i = k * 7, p = run[i], dirUp = k % 2 ? 1 : -1;
      const ex = V3().subVectors(run[Math.min(i + 3, 70)], run[Math.max(i - 3, 0)]).normalize(), ey = V3(0, 1, 0);
      const c = V3(p.x, p.y + dirUp * 0.03, p.z + side * 0.045);
      G.tube(volute(c, ex, ey, 0.13 * (1 - k * 0.05), 1.35, 22, dirUp, -dirUp * 1.4), s => 0.02 * (1 - s * 0.65), 5, { mat: MAT.GILT });
    }
    for (const off of [0.19, -0.19]) G.tube(run.map((p, i) => V3(p.x, p.y + off * (1 - i / 70 * 0.55), p.z + side * 0.03)), 0.016, 5, { mat: MAT.GILT });
    // head rails sweeping from the knee of the head up to the catheads
    for (const [dy, r] of [[0, 0.075], [-0.42, 0.055]]) {
      const hr = spline([V3(32.55, 4.30 + dy * 0.55, side * 0.34), V3(31.2, 4.12 + dy * 0.6, side * 1.15), V3(29.4, 4.18 + dy * 0.62, side * (hullHalf(29.4, 4.1) + 0.2)), V3(27.6, 4.42 + dy * 0.55, side * (hullHalf(27.6, 4.2) + 0.14))], 40);
      G.tube(hr, r, 8, { mat: dy === 0 ? MAT.VARNISH : MAT.BLACKWOOD });
    }
    // catheads
    const cb = V3(26.25, focsY(26.25) + 0.12, side * 2.7), ct = V3(27.35, focsY(27.35) + 0.52, side * 5.05);
    sweepRect(G, [cb, V3().lerpVectors(cb, ct, 0.5), ct], 0.34, 0.36, { mat: MAT.BLACKWOOD });
    G.box(0.42, 0.06, 0.42, new THREE.Matrix4().lookAt(ct, cb, V3(0, 1, 0)).setPosition(ct), { mat: MAT.IRON });
    G.add(new THREE.SphereGeometry(0.1, 12, 8), mT(ct.x + 0.03, ct.y, ct.z + side * 0.06), { mat: MAT.GILT });
    // ---- stocked anchor, catted and fished against the bow ----
    const ring = V3(27.25, ct.y - 0.7, side * 5.08);
    const zh = (x, y) => side * (Math.max(hullHalf(x, y), 0.2) + 0.26);
    const crown = V3(24.85, sheerY(24.85) - 0.62, zh(24.85, sheerY(24.85) - 0.6) + side * 0.08);
    const shank = V3().subVectors(crown, ring).normalize();
    G.cyl(ring, crown, 0.085, 0.12, 10, { mat: MAT.IRON });
    G.add(new THREE.TorusGeometry(0.17, 0.032, 8, 18), mAlong(ring, V3(0, 0, 1)), { mat: MAT.IRON });
    const armSide = V3().crossVectors(shank, V3(0, 0, 1)).normalize();
    for (const e of [-1, 1]) {
      const a1 = crown.clone().addScaledVector(armSide, e * 0.55).addScaledVector(shank, -0.16);
      const a2 = crown.clone().addScaledVector(armSide, e * 0.92).addScaledVector(shank, -0.52);
      G.tube(spline([crown, a1, a2], 14), s => lerp(0.115, 0.055, s), 9, { mat: MAT.IRON });
      const tip = a2.clone().addScaledVector(armSide, e * 0.12).addScaledVector(shank, -0.3);
      const w = V3().crossVectors(V3().subVectors(tip, a2).normalize(), V3(0, 0, 1)).normalize();
      G.prism([a2.clone().addScaledVector(w, 0.26), tip, a2.clone().addScaledVector(w, -0.26), a2.clone().addScaledVector(shank, 0.1)], V3(0, 0, side * 0.05), { mat: MAT.IRON });
    }
    // wooden stock across the head of the shank, banded with iron
    const stockC = ring.clone().addScaledVector(shank, 0.36);
    const sdir = V3().crossVectors(shank, V3(0, 1, 0)).normalize().multiplyScalar(0.55).add(V3(0, 0.42, side * 0.28)).normalize();
    const s0 = stockC.clone().addScaledVector(sdir, -1.05), s1 = stockC.clone().addScaledVector(sdir, 1.05);
    sweepRect(G, [s0, stockC, s1], t => 0.12 + 0.12 * Math.sin(t * Math.PI), t => 0.12 + 0.12 * Math.sin(t * Math.PI), { mat: MAT.VARNISH });
    for (const t of [0.14, 0.34, 0.66, 0.86]) { const p = V3().lerpVectors(s0, s1, t); G.cyl(p.clone().addScaledVector(sdir, -0.03), p.clone().addScaledVector(sdir, 0.03), 0.075 + 0.075 * Math.sin(t * Math.PI), 0.075 + 0.075 * Math.sin(t * Math.PI), 10, { mat: MAT.IRON }); }
    // cat fall holding the ring, and a lashing round the arm to a timberhead
    for (const d of [-0.06, 0.06]) G.tube([V3(ct.x + d, ct.y - 0.14, ct.z), V3(ring.x + d * 0.4, ring.y + 0.16, ring.z)], 0.026, 6, { mat: MAT.HEMP });
    const lashTo = V3(25.4, hullTopY(25.4) + 0.05, side * (hullHalf(25.4, hullTopY(25.4)) - 0.02));
    const fishAt = V3().lerpVectors(ring, crown, 0.78);
    G.tube(catenary(lashTo, fishAt, 0.08, 10), 0.024, 5, { mat: MAT.HEMP });
    G.tube(catenary(lashTo.clone().add(V3(-0.5, 0, 0)), crown.clone().addScaledVector(armSide, 0.3), 0.1, 10), 0.024, 5, { mat: MAT.HEMP });
    // chain from the hawse hole up to the anchor ring
    const hy = sheerY(28.75) - 0.42;
    const hawse = V3(28.75, hy, side * (hullHalf(28.75, hy) + 0.06));
    buildChain(G, catenary(hawse, V3(ring.x + 0.1, ring.y - 0.05, ring.z + side * 0.08), 0.55, 40), 0.075);
    rustList.push([26.0, sheerY(26) - 0.55, side, 0.9], [24.9, sheerY(25) - 0.9, side, 0.7]);
  }
}

function buildChain(G, path, size) {
  const curve = new THREE.CatmullRomCurve3(path);
  const len = curve.getLength(), n = Math.floor(len / (size * 1.35));
  const torus = new THREE.TorusGeometry(size * 0.62, size * 0.19, 5, 10);
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n, p = curve.getPointAt(t), d = curve.getTangentAt(t);
    const q = new THREE.Quaternion().setFromUnitVectors(V3(1, 0, 0), d);
    q.multiply(new THREE.Quaternion().setFromAxisAngle(V3(1, 0, 0), (i % 2) * Math.PI / 2 + 0.2));
    G.add(torus, new THREE.Matrix4().compose(p, q, V3(1.45, 0.92, 1)), { mat: MAT.IRON });
  }
  torus.dispose();
}
