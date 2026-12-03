// ------------------------------------------------------------------ ACTS 3 and 4: climbing at dusk, the bivouac, the cut-away
const T_ACT3 = 12.0, T_ACT4 = 18.0;
const GROW_END = 5.75;
const squishX = u => lerp(0.80, 1, smooth(1.4, 5.2, u));
const squishZ = u => lerp(0.30, 1, smooth(2.2, 5.5, u));
const winOpen = s => spline1([[0, 0], [0.1, 0], [0.55, 0.38], [1.05, 0.86], [1.5, 1.04], [4.15, 1.04], [4.65, 0.76], [5.2, 0.3], [5.68, 0.0], [6.2, 0]], s);

function makeChains() {
  const R = rng(2025), chains = [];
  for (let c = 0; c < 30; c++) {
    const x = c < 24 ? -6.6 + (c + R()) * 0.55 : R.range(-9, 9);
    const phi = clamp(R.gauss() * 0.16, -0.34, 0.34);
    const base = logPoint(x, phi, -0.05, [0, 0, 0]);
    const long = R() < 0.3;
    const len = Math.max(1.4, (long ? R.range(6.5, 11.4) : R.range(2.2, 7.0)) * (1 - 0.35 * Math.abs(x) / 9.5));
    chains.push({ base, len, ts: R.range(-0.25, 1.15), ph: R() * TAU, rate: R.range(0.036, 0.062), amp: R.range(0.1, 0.5), lean: R.range(-0.9, 0.9) });
  }
  return chains;
}

function makeNestSlots(chains) {
  const R = rng(7777);
  // area-weighted sampling table over the surface grid
  const cum = new Float64Array(GTH * GV); let total = 0;
  for (let j = 0; j < GV; j++) for (let i = 0; i < GTH; i++) {
    const k = (j * (GTH + 1) + i) * 6, a = k + 6, b = k + (GTH + 1) * 6;
    const e1 = [bivGrid[a] - bivGrid[k], bivGrid[a + 1] - bivGrid[k + 1], bivGrid[a + 2] - bivGrid[k + 2]];
    const e2 = [bivGrid[b] - bivGrid[k], bivGrid[b + 1] - bivGrid[k + 1], bivGrid[b + 2] - bivGrid[k + 2]];
    total += Math.hypot(e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]);
    cum[j * GTH + i] = total;
  }
  const pick = () => { const r = R() * total; let lo = 0, hi = cum.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (cum[m] < r) lo = m + 1; else hi = m; } return lo; };
  const slots = [], tmp = [0, 0, 0, 0, 0, 0];
  const layers = [{ off: 0.03, dmin: 0.232, ao: 1.04 }, { off: -0.27, dmin: 0.27, ao: 0.62 }, { off: -0.60, dmin: 0.36, ao: 0.40 }];
  layers.forEach((L, li) => {
    const grid = new Map(), key = (a, b, c) => ((a + 200) * 400 + b + 200) * 400 + c + 200;
    const tries = Math.round(total / (L.dmin * L.dmin) * 3.4);
    for (let n = 0; n < tries; n++) {
      const cell = pick(), i = cell % GTH, j = (cell / GTH) | 0;
      const th = (i + R()) / GTH * TAU, v = (j + R()) / GV;
      bivSurf(th, v, tmp);
      const x = tmp[0] + tmp[3] * L.off, y = tmp[1] + tmp[4] * L.off, z = tmp[2] + tmp[5] * L.off;
      const ci = Math.floor(x / L.dmin), cj = Math.floor(y / L.dmin), ck = Math.floor(z / L.dmin);
      let ok = true;
      for (let a = -1; a <= 1 && ok; a++) for (let b = -1; b <= 1 && ok; b++) for (let c = -1; c <= 1 && ok; c++) {
        const arr = grid.get(key(ci + a, cj + b, ck + c));
        if (arr) for (const p of arr) if ((p[0] - x) ** 2 + (p[1] - y) ** 2 + (p[2] - z) ** 2 < L.dmin * L.dmin) { ok = false; break; }
      }
      if (!ok) continue;
      const k = key(ci, cj, ck); if (!grid.has(k)) grid.set(k, []); grid.get(k).push([x, y, z]);
      slots.push({ x, y, z, nx: tmp[3], ny: tmp[4], nz: tmp[5], th, v, layer: li, ao: L.ao });
    }
  });
  const N = slots.length;
  const pos = new Float32Array(N * 3), q = new Float32Array(N * 4), nrm = new Float32Array(N * 3);
  const meta = slots.map((s, i) => {
    const n = [s.nx, s.ny, s.nz];
    let t1 = [n[0] * n[1], -1 + n[1] * n[1], n[2] * n[1]];
    let l = Math.hypot(...t1); if (l < 0.05) { t1 = [1, 0, 0]; l = 1; } t1 = t1.map(a => a / l);
    const t2 = [n[1] * t1[2] - n[2] * t1[1], n[2] * t1[0] - n[0] * t1[2], n[0] * t1[1] - n[1] * t1[0]];
    const al = R.gauss() * 0.7 + (R() < 0.36 ? Math.PI : 0);
    let f = [0, 1, 2].map(d => t1[d] * Math.cos(al) + t2[d] * Math.sin(al));
    if (s.layer === 0 && R() < 0.17) { const k = R.range(0.35, 1.1); f = f.map((a, d) => a + n[d] * k); }
    const side = [n[1] * f[2] - n[2] * f[1], n[2] * f[0] - n[0] * f[2], n[0] * f[1] - n[1] * f[0]];
    const flip = R() < 0.09 ? -1 : 1, roll = R.range(-0.45, 0.45);
    const up = [0, 1, 2].map(d => (n[d] * Math.cos(roll) + side[d] * Math.sin(roll)) * flip);
    quatFromFU(f[0], f[1], f[2], up[0], up[1], up[2], q, i * 4);
    const soldier = s.layer === 0 && R() < (s.v > 0.78 ? 0.05 : 0.014);
    const scale = soldier ? R.range(0.7, 0.86) : R.range(0.44, 0.64) * (s.layer === 0 ? 1.04 : 1);
    const off = quatApply(q, i * 4, 0, -0.165 * scale, 0);
    pos[i * 3] = s.x + off[0]; pos[i * 3 + 1] = s.y + off[1]; pos[i * 3 + 2] = s.z + off[2];
    nrm.set(n, i * 3);
    // when is this place filled? chains first, then a curtain that creeps down in fingers; its thickening
    // comes from the whole sheet swelling front to back (see squishZ)
    let near = 0;
    for (const c of chains) { const dx = s.x - c.base[0]; if (s.y > c.base[1] - c.len - 0.6) near = Math.max(near, Math.exp(-(dx * dx) / 0.32)); }
    const curtain = clamp(Math.abs(s.z) / 6.4);
    const T = 1.35 + 3.8 * Math.pow(s.v, 1.08) + 0.4 * curtain + [0.4, 0.2, 0][s.layer] + R.range(-0.2, 0.2) + 0.62 * noise2(s.x * 0.62, s.y * 0.24) - 0.75 * near * (0.35 + s.v);
    const full = s.layer === 0 && R() < 0.5;
    const xa = clamp(s.x * 0.86 + R.gauss() * 0.7, -9.2, 9.2);
    const phA = clamp(s.z * 0.075 + R.gauss() * 0.06, -0.55, 0.6);
    const dirX = (xa > 0 ? 1 : -1) * (R() < 0.82 ? 1 : -1);
    const xe = xa + dirX * R.range(3, 11), phE = (R() < 0.76 ? 1 : -1) * R.range(0.55, 1.95);
    const vStart = full ? 0.012 : Math.max(0.012, s.v - R.range(0.08, 0.3));
    const logLen = full ? Math.hypot(xe - xa, (phE - phA) * LOG_R) : 0;
    const D = (logLen + (s.v - vStart) * BIV_H * 1.15 + 1.1) / R.range(7.8, 10.5);
    // does the cut-away have to move this ant aside, and where does it crawl to?
    let win = null;
    const e = winE(s.x, s.y) - FLARE * Math.max(0, s.z - FACE_Z);
    if (s.z > FACE_Z - 0.75 && e < 1.13) {
      const psi = Math.atan2((s.y - WIN.y) / WIN.ry, (s.x - WIN.x) / WIN.rx) + R.range(-0.07, 0.07);
      const e2 = 1.015 + Math.pow(R(), 1.5) * 0.22;
      const eF = e2 + FLARE * Math.max(0, bivFrontZ(WIN.x + Math.cos(psi) * e2 * WIN.rx, WIN.y + Math.sin(psi) * e2 * WIN.ry) - FACE_Z);
      const tx = WIN.x + Math.cos(psi) * eF * WIN.rx, ty = clamp(WIN.y + Math.sin(psi) * eF * WIN.ry, BIV_BOT + 0.5, BIV_TOP - 0.2);
      const tz = bivFrontZ(tx, ty) + [0.12, -0.12, -0.35][s.layer] + R.range(-0.14, 0.2);
      win = { e, raw: winE(s.x, s.y), z: s.z, j: R.range(-0.05, 0.05), tx, ty, tz, shrink: s.layer > 0 || R() < 0.5 };
    }
    return { soldier, scale, T, D, full, xa, phA, xe, phE, vStart, seed: R(), win, v: s.v, th: s.th, layer: s.layer, ao: s.ao * R.range(0.82, 1.08) };
  });
  let tMax = 0; for (const m of meta) tMax = Math.max(tMax, m.T);
  let tMin = 99; for (const m of meta) tMin = Math.min(tMin, m.T);
  for (const m of meta) m.T = 0.3 + (m.T - tMin) / (tMax - tMin) * (GROW_END - 0.3);
  return { N, pos, q, nrm, meta };
}

// ---------------- brood and queen
function larvaGeo() {
  const pts = [];
  for (let i = 0; i <= 8; i++) { const a = -1.75 + i / 8 * 3.0; pts.push(V3(0, Math.sin(a) * 0.42, Math.cos(a) * 0.42 - 0.2)); }
  const g = tubeGeo(pts, t => {
    const r = spline1([[0, 0.02], [0.07, 0.15], [0.3, 0.25], [0.55, 0.23], [0.8, 0.14], [0.94, 0.085], [1, 0.02]], t);
    return r * (1 - 0.1 * Math.pow(Math.abs(Math.cos(t * 13 * Math.PI)), 6));
  }, 64, 16, [0.62, 0.52, 0.34]);
  const p = g.attributes.position, c = g.attributes.aCol;
  for (let i = 0; i < p.count; i++) {
    const ring = Math.floor(i / 17) / 64;
    const k = ring > 0.95 ? 0.34 : 1 - 0.14 * Math.pow(Math.abs(Math.cos(ring * 13 * Math.PI)), 5);
    c.setXYZ(i, c.getX(i) * k, c.getY(i) * k * (ring > 0.95 ? 0.75 : 1), c.getZ(i) * k * (ring > 0.95 ? 0.5 : 1));
  }
  return g;
}
const LARVA_GEO = larvaGeo();
const EGG_GEO = paint(new THREE.SphereGeometry(1, 16, 12).scale(0.55, 0.55, 1), () => [0.86, 0.82, 0.68]);
const PUPA_GEO = (() => {
  const g = new THREE.SphereGeometry(1, 28, 18).scale(0.46, 0.46, 1); g.computeVertexNormals();
  return paint(g, (x, y, z) => { const k = 0.82 + 0.3 * fbm3(x * 5, y * 5, z * 5, 3) + (z > 0.82 ? -0.35 : 0); return [0.6 * k, 0.43 * k, 0.21 * k]; });
})();
const broodMats = () => solidMaterials(7, { noise: 7, instanced: true });

function makeQueen(scene) {
  const g = new THREE.Group(); scene.add(g);
  const mats = solidMaterials(8, { noise: 5 });
  const dark = [0.052, 0.012, 0.0045], mid = [0.125, 0.032, 0.0075], pale = [0.34, 0.155, 0.044];
  const add = (geo, parent = g, m = mats) => { const mesh = new THREE.Mesh(geo, m.mat); mesh.userData.depthMat = m.depth; mesh.frustumCulled = false; parent.add(mesh); return mesh; };
  const head = add(blobGeo(0.27, 0.22, 0.26, (x, y, z) => (z > 0.17 ? dark : mid))); head.position.set(0, 0.5, 1.12);
  const neck = add(limbGeo(0.1, 0.09, 0.1, dark)); aim(neck, V3(0, 0.5, 0.95), V3(0, 0.48, 0.82));
  const tho = add(blobGeo(0.2, 0.21, 0.44, (x, y, z) => (Math.abs(z - 0.12) < 0.03 || Math.abs(z + 0.17) < 0.03 ? dark : mid))); tho.position.set(0, 0.46, 0.5);
  const pet = add(blobGeo(0.19, 0.19, 0.17, () => mid)); pet.position.set(0, 0.45, 0.0);
  // physogastric abdomen: dark plates pushed apart by stretched, pale membrane
  const gasterPivot = new THREE.Group(); gasterPivot.position.set(0, 0.46, -0.14); g.add(gasterPivot);
  const prof = s => spline1([[0, 0.12], [0.1, 0.34], [0.3, 0.52], [0.55, 0.58], [0.75, 0.50], [0.9, 0.31], [1, 0.03]], s);
  {
    const nS = 150, nR = 56, L = 2.15, pos = [], col = [], idx = [];
    for (let i = 0; i <= nS; i++) {
      const s = i / nS, seg = (s * 6.2) % 1;
      const plate = smooth(0.0, 0.16, seg) * smooth(0.93, 0.72, seg);
      for (let j = 0; j <= nR; j++) {
        const a = j / nR * TAU, dorsal = Math.sin(a);
        const r = prof(s) * (1 + 0.045 * plate - 0.02 * (1 - plate)) * Math.sqrt(clamp(Math.min(s, 1 - s) / 0.025, 0.1, 1));
        pos.push(Math.cos(a) * r * 0.98, Math.sin(a) * r * 0.86 - 0.04 * Math.sin(s * Math.PI), -s * L);
        const wid = smooth(-0.55, -0.1, dorsal);
        const k = clamp(plate * (0.62 + 0.38 * wid) + 0.22 * fbm3(Math.cos(a) * 3.1, Math.sin(a) * 3.1, s * 11, 3));
        const mott = 0.86 + 0.34 * noise3(Math.cos(a) * 7, Math.sin(a) * 7, s * 23);
        col.push(lerp(pale[0], dark[0] * 1.25, k) * mott, lerp(pale[1], dark[1] * 1.3, k) * mott, lerp(pale[2], dark[2] * 1.3, k) * mott);
      }
    }
    for (let i = 0; i < nS; i++) for (let j = 0; j < nR; j++) { const a = i * (nR + 1) + j, b = a + nR + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('aCol', new THREE.Float32BufferAttribute(col, 3)); geo.setIndex(idx); geo.computeVertexNormals();
    add(geo, gasterPivot);
    add(bristles(geo, 3200, 0.085, 0.0052, [0.4, 0.23, 0.075], 99), gasterPivot);
  }
  add(bristles(tho.geometry, 700, 0.085, 0.0055, [0.4, 0.23, 0.08], 98), tho);
  add(bristles(head.geometry, 520, 0.065, 0.005, [0.4, 0.23, 0.08], 97), head);
  add(bristles(pet.geometry, 220, 0.07, 0.005, [0.4, 0.23, 0.08], 96), pet);
  const antennae = [];
  for (const s of [-1, 1]) {
    const e = add(blobGeo(0.035, 0.045, 0.05, () => [0.006, 0.004, 0.003], 0, 14, 10), g, eyeMats); e.position.set(s * 0.245, 0.56, 1.18);
    const m1 = add(tubeGeo([V3(s * 0.12, 0.43, 1.3), V3(s * 0.17, 0.4, 1.48), V3(s * 0.07, 0.36, 1.56), V3(-s * 0.02, 0.35, 1.52)], t => lerp(0.05, 0.006, t), 24, 8, dark));
    const ant = new THREE.Group(); ant.position.set(s * 0.11, 0.62, 1.28); g.add(ant);
    add(tubeGeo([V3(0, 0, 0), V3(s * 0.18, 0.13, 0.12), V3(s * 0.3, 0.2, 0.22)], t => lerp(0.026, 0.037, t), 12, 8, mid), ant);
    add(tubeGeo([V3(s * 0.3, 0.2, 0.22), V3(s * 0.42, 0.17, 0.46), V3(s * 0.46, -0.04, 0.66), V3(s * 0.43, -0.26, 0.72)], t => 0.027 * (1 - 0.2 * Math.pow(Math.abs(Math.cos(t * 12 * Math.PI)), 5)), 60, 8, mid), ant);
    antennae.push(ant);
  }
  const legs = [];
  const roots = [[0.16, 0.36, 0.76], [0.18, 0.34, 0.46], [0.16, 0.35, 0.2]], feet = [[0.82, 0.02, 1.35], [1.05, 0.0, 0.42], [0.95, 0.0, -0.55]];
  for (const s of [-1, 1]) for (let k = 0; k < 3; k++) {
    const parts = [add(limbGeo(0.052, 0.074, 0.038, mid)), add(limbGeo(0.037, 0.044, 0.026, dark)), add(limbGeo(0.026, 0.019, 0.008, dark, 7))];
    parts.forEach((m, i) => add(bristles(m.geometry, 70, i === 2 ? 0.05 : 0.065, 0.0042, [0.38, 0.22, 0.075], 120 + k * 3 + i), m));
    legs.push({ s, k, parts, root: V3(s * roots[k][0], roots[k][1], roots[k][2]), foot: V3(s * feet[k][0], feet[k][1], feet[k][2]) });
  }
  const pose = t => {
    gasterPivot.scale.set(1 + 0.036 * Math.sin(t * 3.4), 1 + 0.052 * Math.sin(t * 3.4 + 0.4), 1 + 0.02 * Math.sin(t * 3.4 + 1.9));
    gasterPivot.rotation.set(0.035 + 0.02 * Math.sin(t * 1.3), 0.03 * Math.sin(t * 0.9), 0);
    antennae.forEach((a, i) => a.rotation.set(0.14 * Math.sin(t * 4.2 + i * 2.1), 0.2 * Math.sin(t * 3.1 + i * 3.7), 0));
    for (const L of legs) {
      const f = L.foot.clone(); f.z += Math.sin(t * 1.6 + L.k * 2 + L.s) * 0.05; f.x += Math.sin(t * 2.1 + L.k) * 0.02;
      const ankle = f.clone().add(V3(-L.s * 0.2, 0.17, 0));
      const [knee, end] = ik2(L.root, ankle, 0.58, 0.54, V3(L.s * 0.3, 1, 0));
      aim(L.parts[0], L.root, knee); aim(L.parts[1], knee, end); aim(L.parts[2], end, f);
    }
  };
  return { group: g, pose };
}

function chamberFloor(ch, x, z) {
  const qx = (x - ch.c[0]) / ch.r[0], qz = (z - ch.c[2]) / ch.r[2];
  return ch.c[1] - ch.r[1] * Math.sqrt(Math.max(0.04, 1 - qx * qx - qz * qz));
}

function buildInterior(scene) {
  const R = rng(3131);
  const net = surfaceNets(sdOpened, [-9.0, 1.5, FACE_Z - 2.9], [9.0, 14.6, 7.6], 0.135);
  // dark core, tucked just beneath the ants
  const core = [];
  const normals = new Float32Array(net.pos.length);
  for (let i = 0; i < net.pos.length; i += 3) {
    const n = sdGrad(sdOpened, net.pos[i], net.pos[i + 1], net.pos[i + 2]);
    normals.set(n, i);
    core.push(net.pos[i] - n[0] * 0.075, net.pos[i + 1] - n[1] * 0.075, net.pos[i + 2] - n[2] * 0.075);
  }
  const keep = [];
  for (let t = 0; t < net.idx.length; t += 3) {
    const a = net.idx[t] * 3, b = net.idx[t + 1] * 3, c = net.idx[t + 2] * 3;
    const cx = (net.pos[a] + net.pos[b] + net.pos[c]) / 3, cy = (net.pos[a + 1] + net.pos[b + 1] + net.pos[c + 1]) / 3, cz = (net.pos[a + 2] + net.pos[b + 2] + net.pos[c + 2]) / 3;
    // drop only what belongs to the untouched outer skin; the cut face, its side walls and the galleries stay
    const skin = sdBiv(cx, cy, cz);
    if ((skin < -0.075 || sdOpened(cx, cy, cz) - skin > 0.055) && cz > FACE_Z - 2.75) keep.push(net.idx[t], net.idx[t + 1], net.idx[t + 2]);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(core, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geo.setAttribute('aTime', new THREE.BufferAttribute(new Float32Array(core.length / 3), 1));
  geo.setIndex(keep);
  const coreM = coreMesh(scene, geo, { uShade: { value: 0.82 } });

  // scatter linked ants across every exposed wall
  const areas = [], tri = []; let total = 0;
  for (let t = 0; t < keep.length; t += 3) {
    const p = k => V3(net.pos[keep[t + k] * 3], net.pos[keep[t + k] * 3 + 1], net.pos[keep[t + k] * 3 + 2]);
    const a = p(0), b = p(1), c = p(2);
    total += b.clone().sub(a).cross(c.clone().sub(a)).length() * 0.5;
    areas.push(total); tri.push([a, b, c, keep[t], keep[t + 1], keep[t + 2]]);
  }
  const ants = [];
  for (const layer of [{ off: 0.035, dmin: 0.205, ao: 1.0 }, { off: -0.1, dmin: 0.27, ao: 0.55 }]) {
    const grid = new Map(), key = (a, b, c) => ((a + 300) * 600 + b + 300) * 600 + c + 300;
    const tries = Math.round(total / (layer.dmin * layer.dmin) * 3.2);
    for (let n = 0; n < tries; n++) {
      const r = R() * total; let lo = 0, hi = areas.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (areas[m] < r) lo = m + 1; else hi = m; }
      const [a, b, c, ia, ib, ic] = tri[lo];
      let u = R(), v = R(); if (u + v > 1) { u = 1 - u; v = 1 - v; }
      const w = 1 - u - v;
      const P = [a.x * w + b.x * u + c.x * v, a.y * w + b.y * u + c.y * v, a.z * w + b.z * u + c.z * v];
      const ci = Math.floor(P[0] / layer.dmin), cj = Math.floor(P[1] / layer.dmin), ck = Math.floor(P[2] / layer.dmin);
      let ok = true;
      for (let x = -1; x <= 1 && ok; x++) for (let y = -1; y <= 1 && ok; y++) for (let z = -1; z <= 1 && ok; z++) {
        const arr = grid.get(key(ci + x, cj + y, ck + z));
        if (arr) for (const p of arr) if ((p[0] - P[0]) ** 2 + (p[1] - P[1]) ** 2 + (p[2] - P[2]) ** 2 < layer.dmin ** 2) { ok = false; break; }
      }
      if (!ok) continue;
      const k = key(ci, cj, ck); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(P);
      const nn = [0, 1, 2].map(d => normals[ia * 3 + d] * w + normals[ib * 3 + d] * u + normals[ic * 3 + d] * v);
      const nl = Math.hypot(...nn) || 1; nn.forEach((_, d) => { nn[d] /= nl; });
      const any = [R.gauss(), R.gauss() - 0.35, R.gauss()];
      const dd = any[0] * nn[0] + any[1] * nn[1] + any[2] * nn[2];
      let f = any.map((x, d) => x - nn[d] * dd); const fl = Math.hypot(...f) || 1; f = f.map(x => x / fl);
      if (R() < 0.1) f = f.map((x, d) => x + nn[d] * R.range(0.2, 0.6));
      const side = [nn[1] * f[2] - nn[2] * f[1], nn[2] * f[0] - nn[0] * f[2], nn[0] * f[1] - nn[1] * f[0]];
      const roll = R.range(-0.4, 0.4);
      const q = [0, 0, 0, 1];
      quatFromFU(f[0], f[1], f[2], ...[0, 1, 2].map(d => nn[d] * Math.cos(roll) + side[d] * Math.sin(roll)), q, 0);
      const s = R.range(0.38, 0.5);
      const depth = Math.max(0, FACE_Z - P[2] - 0.25);
      const off = layer.off - 0.165 * s * 0.55;
      const lip = smooth(0.82, 0.97, winE(P[0], P[1])) * smooth(FACE_Z + 0.15, FACE_Z + 0.8, P[2]);
      ants.push({ x: P[0] + nn[0] * off, y: P[1] + nn[1] * off, z: P[2] + nn[2] * off, q, s: s * (1 + 0.14 * lip), f, n: nn, seed: R(), ao: layer.ao * clamp(1.02 - depth * 0.3, 0.38, 1.02) * R.range(0.85, 1.1) * (1 + 0.75 * lip), crawl: R() < 0.1 ? R.range(0.5, 1.3) : 0 });
    }
  }

  const lipAnts = [];
  for (let i = 0; i < 3200; i++) {
    const psi = R() * TAU, depthK = R(), e0 = R.range(0.965, 1.07);
    const wob = 1 + 0.075 * noise2(Math.atan2(Math.sin(psi) * WIN.ry, Math.cos(psi) * WIN.rx) * 3.1, 2.7);
    // find the point of the bevelled wall that lies this far between the cut face and the outer skin
    let e = e0, x = 0, y = 0, front = 0, z = FACE_Z;
    for (let k = 0; k < 3; k++) {
      x = WIN.x + Math.cos(psi) * e * WIN.rx / wob; y = WIN.y + Math.sin(psi) * e * WIN.ry / wob;
      front = bivFrontZ(x, y); z = lerp(Math.max(FACE_Z, front), FACE_Z, depthK * depthK) + 0.05;
      e = e0 + FLARE * Math.max(0, z - FACE_Z);
    }
    const v = (BIV_TOP - y) / BIV_H;
    if (v < 0.03 || v > 0.97 || Math.abs(x - bivCx(v)) > spline1(BIV_RX, v) * 0.97) continue;
    if (front < FACE_Z + 0.2) continue;
    const dir = R.sign(), tx = -Math.sin(psi) * dir + R.range(-0.5, 0.5), ty = Math.cos(psi) * dir + R.range(-0.5, 0.5);
    const q = [0, 0, 0, 1];
    quatFromFU(tx, ty, R.range(-0.45, 0.45), -Math.cos(psi) * 0.6 + R.range(-0.2, 0.2), -Math.sin(psi) * 0.6 + R.range(-0.2, 0.2), 0.75, q, 0);
    const s = R.range(0.42, 0.56);
    lipAnts.push({ x, y, z: z - 0.08, q, s, seed: R(), ao: R.range(0.8, 1.15) });
  }

  // ------- soldiers posted at the openings, jaws spread
  const soldierSpots = [];
  const post = (x, y, z, fx, fy, fz, s) => soldierSpots.push({ x, y, z: z + 0.06, f: [fx, fy, fz], s: s * 1.24, seed: R() });
  post(-1.75, 7.55, FACE_Z + 0.1, -0.45, 0.55, 0.72, 0.9); post(0.95, 8.2, FACE_Z + 0.1, 0.35, 0.5, 0.78, 0.8); post(2.45, 5.2, FACE_Z + 0.12, 0.75, -0.3, 0.62, 0.92); post(-2.05, 5.8, FACE_Z + 0.12, -0.85, -0.05, 0.6, 0.94);
  post(2.95, 6.75, FACE_Z + 0.1, 0.8, 0.25, 0.6, 0.84); post(-5.15, 10.1, FACE_Z + 0.15, -0.65, 0.45, 0.62, 0.88); post(5.4, 9.05, FACE_Z + 0.15, 0.8, 0.3, 0.52, 0.86); post(-5.45, 5.85, FACE_Z + 0.15, -0.85, 0.15, 0.55, 0.86);
  post(5.4, 5.2, FACE_Z + 0.15, 0.8, 0.2, 0.58, 0.82); post(-0.95, 3.85, FACE_Z + 0.12, -0.6, -0.45, 0.68, 0.84); post(-0.35, 11.45, FACE_Z + 0.15, -0.3, 0.7, 0.66, 0.84); post(-1.05, 9.55, FACE_Z + 0.1, 0.75, 0.2, 0.58, 0.76);
  post(-4.55, 3.55, FACE_Z + 0.18, -0.55, -0.5, 0.68, 0.82); post(4.9, 3.0, FACE_Z + 0.18, 0.55, -0.55, 0.62, 0.8); post(2.75, 11.15, FACE_Z + 0.15, 0.45, 0.65, 0.62, 0.78);

  // two big majors holding the doors the lens passes close to: jaws wide, heads to the intruder
  soldierSpots.push({ x: -1.72, y: 8.2, z: FACE_Z + 0.86, f: [-0.80, 0.02, 0.60], up: [0.04, 0.99, -0.14], s: 1.42, seed: 0.41 });
  soldierSpots.push({ x: 2.55, y: 5.05, z: FACE_Z + 0.82, f: [-0.62, 0.0, 0.78], up: [0.03, 0.99, -0.15], s: 1.3, seed: 0.77 });

  // ------- the queen, her court and the brood
  const queen = makeQueen(scene);
  const QC = CHAMBERS[0];
  const qpos = V3(-0.1, chamberFloor(QC, 0.25, FACE_Z - 0.55) + 0.24, FACE_Z - 0.34);
  queen.group.position.copy(qpos);
  queen.group.rotation.set(0.0, -Math.PI / 2 + 0.22, 0.0);
  queen.group.scale.setScalar(1.13);
  const brood = { larva: [], egg: [], pupa: [] };
  const nurses = [];
  const dropIn = (arr, ch, n, sMin, sMax, spreadR, pile, col, cx = 0) => {
    for (let i = 0; i < n; i++) {
      const rr = Math.sqrt(R()) * spreadR, a = R() * TAU;
      const x = ch.c[0] + cx + Math.cos(a) * rr * ch.r[0], z = ch.c[2] + 0.14 + Math.sin(a) * rr * ch.r[2] * 0.72;
      const back = clamp((ch.c[2] + 0.55 - z) / ch.r[2]);
      const y = chamberFloor(ch, x, z) + (sMax > 0.15 ? 0.19 : 0.13) + Math.pow(R(), 1.1) * pile * (1 - Math.pow(rr / spreadR, 2) * 0.8) + back * pile * 0.75 * Math.sqrt(Math.max(0, 1 - Math.pow(rr / spreadR, 2) * 0.7));
      const warm = R(), dim = R.range(0.78, 1.08);
      arr.push({ x, y, z: Math.min(z, FACE_Z - 0.06), s: R.range(sMin, sMax) * (R() < 0.18 ? 0.68 : 1), yaw: R() * TAU, pit: R.range(-0.9, 0.9), rol: R.range(-1.6, 1.6), ph: R() * TAU, col: [col[0] * dim, col[1] * dim * (1 - warm * 0.07), col[2] * dim * (1 - warm * 0.2)] });
    }
  };
  dropIn(brood.larva, CHAMBERS[1], 128, 0.2, 0.4, 0.74, 0.96, [1, 1, 1]);
  dropIn(brood.larva, CHAMBERS[3], 142, 0.21, 0.43, 0.74, 0.98, [1, 0.98, 0.94]);
  dropIn(brood.egg, CHAMBERS[2], 330, 0.062, 0.095, 0.64, 0.66, [0.94, 0.92, 0.86]);
  dropIn(brood.pupa, CHAMBERS[4], 54, 0.22, 0.33, 0.7, 0.74, [1, 1, 1]);
  dropIn(brood.larva, CHAMBERS[5], 54, 0.14, 0.27, 0.64, 0.6, [0.95, 0.93, 0.86]);
  dropIn(brood.egg, QC, 130, 0.05, 0.072, 0.2, 0.17, [1, 1, 0.96], 1.72);
  dropIn(brood.larva, QC, 16, 0.18, 0.28, 0.24, 0.1, [1, 1, 1], -1.55);  // attendants crowd the queen, licking and feeding
  const court = [];
  for (let i = 0; i < 34; i++) {
    const onHer = i < 5;
    const along = R.range(-2.3, 1.2), side = onHer ? R.range(-0.2, 0.25) : R.sign() * R.range(0.55, 1.15);
    const local = V3(side, 0, along).multiplyScalar(1.04).applyEuler(queen.group.rotation).add(qpos);
    local.z = clamp(local.z, QC.c[2] - 1.15, FACE_Z + 0.02);
    local.y = onHer ? qpos.y + (along > 0.1 ? 0.62 : 0.9 + 0.12 * Math.sin((along + 2.3) / 2.3 * Math.PI)) : chamberFloor(QC, local.x, local.z) + 0.04;
    const aimAt = V3(0, 0, along + R.range(-0.25, 0.25)).applyEuler(queen.group.rotation).add(qpos);
    let dx = aimAt.x - local.x, dz = aimAt.z - local.z;
    if (onHer) { dx = R.range(-1, 1); dz = R.range(-0.4, 0.4); }
    court.push({ x: local.x, y: local.y, z: local.z, dx, dz, s: R.range(0.34, 0.47), seed: R() });
  }
  for (const ci of [1, 2, 3, 4, 5]) {
    const ch = CHAMBERS[ci];
    for (let i = 0; i < 17; i++) {
      const rr = Math.sqrt(R()) * 0.82, a = R() * TAU;
      const x = ch.c[0] + Math.cos(a) * rr * ch.r[0], z = Math.min(FACE_Z - 0.04, ch.c[2] + 0.15 + Math.sin(a) * rr * ch.r[2] * 0.65);
      nurses.push({ x, y: chamberFloor(ch, x, z) + 0.14 + R() * 0.18, z, h: R() * TAU, s: R.range(0.34, 0.46), seed: R(), carry: R() < 0.35, roam: R.range(0.08, 0.26) });
    }
  }
  // gallery traffic
  const walkers = [];
  TUNNELS.forEach((tn, ti) => {
    const pts = tn.pts.map(p => V3(...p));
    const curve = new THREE.CatmullRomCurve3(pts), len = curve.getLength();
    const samples = curve.getSpacedPoints(48);
    for (let i = 0; i < Math.round(len * 4.2); i++) walkers.push({ samples, len, r: tn.r, s0: R(), v: R.range(0.5, 1.15) * (R() < 0.5 ? 1 : -1), side: R.range(-0.55, 0.55), lift: R.range(-0.8, -0.58), s: R.range(0.33, 0.45), seed: R(), carry: R() < 0.16, ti });
  });
  return { ants, lipAnts, soldierSpots, queen, qpos, brood, court, nurses, walkers, coreM };
}

function buildAct3() {
  const scene = new THREE.Scene();
  const sky = addSkyDome(scene);
  const { hf } = buildLitter(scene, { seed: 57, x0: -34, x1: 34, z0: -40, z1: 28, leaves: 520, moss: 16, droplets: 200, twigs: 40, hfRes: 768, baseY: -0.2 });
  addBackgroundPlants(scene, { seed: 61, center: V3(0, 0, -10), count: 52, rMin: 25, rMax: 50, yMin: 2, yMax: 26, sizeMin: 7, sizeMax: 15, arc: [Math.PI * 0.82, Math.PI * 2.18] });
  addBackgroundPlants(scene, { seed: 62, center: V3(0, 0, -4), count: 12, rMin: 17, rMax: 24, yMin: 0.5, yMax: 4, sizeMin: 4.5, sizeMax: 9, arc: [Math.PI * 0.92, Math.PI * 2.08] });
  addFerns(scene, [{ x: -19, y: 0, z: -8, s: 12 }, { x: 20, y: 0, z: -12, s: 13 }, { x: -9, y: 0, z: -17, s: 10 }, { x: 10, y: 0, z: -22, s: 12 }, { x: -24, y: 0, z: 7, s: 8 }, { x: 25, y: 0, z: 4, s: 9 }, { x: 1, y: 0, z: -31, s: 14 }], 79);
  addTrunks(scene, [{ x: -24, z: -36, y: -2, r: 4.2 }, { x: 28, z: -34, y: -2, r: 3.8 }, { x: -7, z: -55, y: -2, r: 5 }, { x: 14, z: -48, y: -2, r: 2.6 }], 8);

  // ------- the fallen log
  {
    const nx = 420, na = 180, pos = [], col = [], idx = [], p = [0, 0, 0];
    for (let i = 0; i <= nx; i++) {
      const x = -29 + i / nx * 62;
      for (let j = 0; j <= na; j++) {
        const phi = j / na * TAU;
        // ragged, hollowing break at the left end
        const brk = smooth(-26.5, -29, x);
        logPoint(x + (brk ? noise2(phi * 3.7, 0.5) * 1.6 * brk : 0), phi, -brk * (1.2 + noise2(phi * 7, 3.1)), p);
        pos.push(...p); col.push(0.105, 0.062, 0.032);
      }
    }
    for (let i = 0; i < nx; i++) for (let j = 0; j < na; j++) { const a = i * (na + 1) + j, b = a + na + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aCol', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
    addMesh(scene, g, solidMaterials(1, { noise: 1.15, moss: 1.0 }), true);
    const endCap = new THREE.CircleGeometry(4.1, 80); endCap.rotateY(-Math.PI / 2); endCap.translate(-27.4, LOG_Y - 0.33, 0);
    paint(endCap, (x, y, z) => { const r = Math.hypot(y - LOG_Y + 0.33, z), k = 0.55 + 0.45 * Math.sin(r * 11 + noise2(y * 2, z * 2) * 2); return [0.16 * k, 0.085 * k, 0.035 * k]; });
    addMesh(scene, endCap, solidMaterials(0, { noise: 2.4, wet: 0.4 }), true);
  }
  // roots and lianas the columns climb, plus the props the log rests on
  const ROUTES = [
    { pts: [[31, -0.3, 19], [23.5, 0.2, 13.4], [17.4, 1.6, 9.0], [13.6, 5.6, 6.4], [12.5, 10.4, 5.3], [11.2, 14.0, 4.6], [9.7, 15.6, 3.9]], r0: 1.25, r1: 0.5, logTo: [2.6, 0.12], phStart: 0.82, count: 470 },
    { pts: [[-28, -0.3, 15], [-21, 0.3, 10.5], [-15.8, 2.2, 7.0], [-13.9, 7.4, 5.6], [-12.4, 12.4, 4.8], [-10.6, 15.3, 3.9]], r0: 1.05, r1: 0.45, logTo: [-3.0, 0.1], phStart: 0.84, count: 330 },
  ];
  const woodParts = [];
  for (const rt of ROUTES) {
    const pts = rt.pts.map(p => V3(...p));
    woodParts.push(tubeGeo(pts, t => lerp(rt.r0, rt.r1, t), 150, 20, [0.1, 0.06, 0.032], 0.06, rt.r0 * 10));
  }
  woodParts.push(tubeGeo([V3(-22, -2, -3), V3(-23, 6, -1), V3(-22.5, 12, 0), V3(-22, 15, 0)], t => lerp(4.4, 2.6, t), 40, 28, [0.09, 0.056, 0.03], 0.18, 5));
  woodParts.push(tubeGeo([V3(23, -2, -4), V3(22, 6, -2), V3(22.4, 13, 0), V3(22, 15.4, 0)], t => lerp(5.0, 2.8, t), 40, 28, [0.09, 0.056, 0.03], 0.18, 8));
  addMesh(scene, mergeGeos(woodParts), solidMaterials(1, { noise: 1.25, moss: 0.65, upright: true }), true);
  {
    const R = rng(404), vines = [];
    for (let i = 0; i < 13; i++) {
      const x = R.range(-24, 24), z = R.range(-13, -3.5);
      vines.push(tubeGeo([V3(x, 34, z - 2), V3(x + R.range(-3, 3), 22, z), V3(x + R.range(-4, 4), 10, z + R.range(-2, 2)), V3(x + R.range(-5, 5), 0, z + R.range(-2, 2))], () => R.range(0.07, 0.2), 60, 6, [0.07, 0.085, 0.025]));
    }
    addMesh(scene, mergeGeos(vines), solidMaterials(5, { noise: 0.9 }), false);
    // moss pelt along the top of the log and shelf fungi on its flank
    const tufts = [], p = [0, 0, 0];
    for (let i = 0; i < 9000; i++) {
      const x = R.range(-27, 27), phi = Math.PI + R.gauss() * 0.75;
      if (noise2(x * 0.31, phi * 1.7) < -0.12) continue;
      logPoint(x, phi, -0.08, p);
      const n = V3(0, -Math.cos(phi), Math.sin(phi));
      tufts.push({ x: p[0], y: p[1], z: p[2], s: R.range(0.32, 0.8), q: qBetween(V3(0, 1, 0), n), col: [R.range(0.03, 0.09), R.range(0.12, 0.2), 0.012] });
    }
    instancedSet(scene, MOSS_GEO, solidMaterials(2, { instanced: true }), tufts);
    const shelves = [];
    for (const [cx, cph, n] of [[-12.5, 1.25, 7], [13.8, 0.9, 5], [-18, 1.5, 6], [6.8, 2.05, 5], [17.5, 1.7, 6]]) {
      for (let i = 0; i < n; i++) {
        const x = cx + R.range(-1.1, 1.1), phi = cph + R.range(-0.22, 0.22);
        logPoint(x, phi, 0.16, p);
        shelves.push({ x: p[0], y: p[1], z: p[2], s: R.range(0.28, 0.72), q: qEuler(R.range(-0.28, 0.28), R.range(-0.5, 0.5), R.range(-0.28, 0.28)), col: R() < 0.55 ? [0.34, 0.13, 0.03] : [0.36, 0.25, 0.12], sc: [1.15, R.range(0.2, 0.3), R.range(0.7, 0.95)] });
      }
    }
    const capBase = lumpGeo(4, 0.17, 41);
    paint(capBase, (x, y, z) => { const r = Math.hypot(x, z), k = (0.62 + 0.34 * Math.sin(r * 17 + noise2(x * 3, z * 3) * 3)) * (r > 0.86 ? 1.6 : 1) * (0.9 + 0.3 * y); return [k, k, k * 0.9]; });
    instancedSet(scene, capBase, solidMaterials(4, { noise: 3.4, instanced: true }), shelves);
  }

  const chains = makeChains();
  const slots = makeNestSlots(chains);
  const interior = buildInterior(scene);

  // closed core behind the outer ants; each vertex appears once the ants around it have arrived
  let shellCore;
  {
    const nu = 160, nv = 120, pos = [], nrm = [], time = [], idx = [], tmp = [0, 0, 0, 0, 0, 0];
    const TG = 48, TV = 36, tg = new Float32Array(TG * TV).fill(-1);
    for (let i = 0; i < slots.N; i++) {
      const m = slots.meta[i]; if (m.layer !== 0) continue;
      const a = Math.floor(fract(m.th / TAU) * TG), b = Math.min(TV - 1, Math.floor(m.v * TV));
      tg[b * TG + a] = Math.max(tg[b * TG + a], m.T);
    }
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const th = i / nu * TAU, v = j / nv;
      bivSurf(th, v, tmp);
      const dep = 0.55 * smooth(1.0, 0.9, v);
      pos.push(tmp[0] - tmp[3] * dep, tmp[1] - tmp[4] * dep, tmp[2] - tmp[5] * dep); nrm.push(tmp[3], tmp[4], tmp[5]);
      let tt = -1;
      const a = Math.floor(fract(th / TAU) * TG), b = Math.min(TV - 1, Math.floor(v * TV));
      for (let db = -1; db <= 1; db++) for (let da = -1; da <= 1; da++) tt = Math.max(tt, tg[clamp(b + db, 0, TV - 1) * TG + (a + da + TG) % TG]);
      time.push((tt < 0 ? v * 4 + 1 : tt) + 0.18);
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + nu + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
    g.setAttribute('aTime', new THREE.Float32BufferAttribute(time, 1)); g.setIndex(idx);
    shellCore = coreMesh(scene, g, { uClip: { value: 1 } });
  }
  // formation-time lookup for ants that crawl about on the finished surface
  const FG = 40, FV = 30, formed = new Float32Array(FG * FV).fill(99);
  for (let i = 0; i < slots.N; i++) {
    const m = slots.meta[i]; if (m.layer !== 0) continue;
    const a = Math.floor(fract(m.th / TAU) * FG), b = Math.min(FV - 1, Math.floor(m.v * FV));
    formed[b * FG + a] = Math.min(formed[b * FG + a], m.T + 0.25);
  }

  const env = antEnv(hf);
  const workers = new AntField(scene, 'worker', env, [90, 1500, 14000, 52000]);
  const soldiers = new AntField(scene, 'soldier', env, [40, 140, 900, 2200]);
  const larvae = new DynSolid(scene, LARVA_GEO, broodMats(), 620);
  const eggs = new DynSolid(scene, EGG_GEO, broodMats(), 520);
  const pupae = new DynSolid(scene, PUPA_GEO, broodMats(), 80);

  const R = rng(909);
  const crawlers = Array.from({ length: 1100 }, () => ({ th: R() * TAU, v0: R(), w: R.range(0.05, 0.16) * R.sign(), rate: R.range(0.035, 0.1) * R.sign(), s: R.range(0.4, 0.55), seed: R(), soldier: R() < 0.045 }));
  const highway = [];
  ROUTES.forEach((rt, ri) => {
    const curve = new THREE.CatmullRomCurve3(rt.pts.map(p => V3(...p)));
    rt.samples = curve.getSpacedPoints(160); rt.len = curve.getLength();
    const end = rt.samples[160];
    rt.xEnd = end.x; rt.logLen = Math.hypot(rt.logTo[0] - rt.xEnd, (rt.logTo[1] - rt.phStart) * LOG_R);
    for (let i = 0; i < rt.count; i++) highway.push({ ri, s0: R(), v: R.range(4.2, 6.0) * (R() < 0.12 ? -0.8 : 1), psi: R.gauss() * 0.5, s: R.range(0.52, 0.8), seed: R(), soldier: R() < 0.035, carry: R() < 0.08 });
  });
  const logRoam = Array.from({ length: 760 }, () => ({ x: R.range(-15, 16), ph: R.range(-0.25, 1.9), v: R.range(2.2, 4.8), s: R.range(0.46, 0.7), seed: R(), soldier: R() < 0.03 }));
  const flies = makeFireflies(2027, 210, (r) => [r.range(-17, 17), r.range(1, 17), r.range(-9, 13)]);
  const lampFlies = makeFireflies(31337, 10, (r, i) => { const a = -0.35 + (i / 9) * 3.85, y = 3.5 + (i * 3.7) % 9.5; return [Math.cos(a) * 9.4, y, Math.max(1.5, Math.sin(a) * 8.6)]; });
  lampFlies.forEach(f => { f.amp = [0.9, 0.7, 0.8]; });
  const farFlies = makeFireflies(99, 90, (r) => [r.range(-34, 34), r.range(1, 22), r.range(-40, -10)]);
  const motes = makeMotes(88, 160, [-14, 14, 2, 14, -4, 14]);

  const q = new Float32Array(4), tmpA = [0, 0, 0, 0, 0, 0], tmpB = [0, 0, 0, 0, 0, 0], qa = [0, 0, 0, 1], qb = [0, 0, 0, 1], qo = [0, 0, 0, 1], p0 = [0, 0, 0], p1 = [0, 0, 0];
  const put = (soldier, x, y, z, s, quat, off, phase, walk, seed, spread, mand, ao, terrain = 0, bias = 1) =>
    (soldier ? soldiers : workers).add(x, y, z, s, quat, off, phase, walk, seed, spread, mand, ao, -1, terrain, bias);

  // position along an arriving ant's route at fraction k
  function routePos(i, m, k, kx, kz, out, nOut) {
    const logPart = m.full ? clamp(Math.hypot(m.xe - m.xa, (m.phE - m.phA) * LOG_R) / (Math.hypot(m.xe - m.xa, (m.phE - m.phA) * LOG_R) + (m.v - m.vStart) * BIV_H * 1.15 + 1.1)) : 0;
    const wig = Math.sin(k * 17 + m.seed * 40) * 0.16;
    if (k < logPart) {
      const a = k / logPart;
      const x = lerp(m.xe, m.xa, a) + wig * (1 - a), ph = lerp(m.phE, m.phA, smooth(0, 1, a)) + wig * 0.09;
      logPoint(x, ph, 0.03, out);
      nOut[0] = 0; nOut[1] = -Math.cos(ph); nOut[2] = Math.sin(ph);
      return;
    }
    const a = (k - logPart) / (1 - logPart);
    const v = lerp(m.vStart, m.v, a);
    bivSurf(m.th + wig * 0.12 * (1 - a), v, tmpA);
    const lift = 0.16 * (1 - a * a) - 0.02;
    let x = (tmpA[0] + tmpA[3] * lift) * kx, y = tmpA[1] + tmpA[4] * lift, z = (tmpA[2] + tmpA[5] * lift) * kz;
    if (m.full && a < 0.2) {
      logPoint(m.xa, m.phA, 0.03, p1);
      const b = smooth(0, 0.2, a);
      x = lerp(p1[0], x, b); y = lerp(p1[1], y, b); z = lerp(p1[2], z, b);
    }
    out[0] = x; out[1] = y; out[2] = z; nOut[0] = tmpA[3]; nOut[1] = tmpA[4]; nOut[2] = tmpA[5];
  }

  const rn = [0, 0, 0], rn2 = [0, 0, 0];
  function updateShell(t, u, open, closing) {
    const kx = squishX(u), kz = squishZ(u);
    const { N, pos, q: sq, meta } = slots;
    for (let i = 0; i < N; i++) {
      const m = meta[i];
      const tStart = m.T - m.D;
      if (u < tStart) continue;
      const seed = m.seed, s = m.scale;
      let x = pos[i * 3] * kx, y = pos[i * 3 + 1], z = pos[i * 3 + 2] * kz;
      if (u >= m.T + 0.4) {
        // hooked in: only a slow shifting of the whole mass and the odd re-grip
        const w1 = Math.sin(t * (0.9 + seed * 1.7) + seed * 40), w2 = Math.sin(t * (1.3 + seed) + seed * 77);
        x += w1 * 0.014; y += w2 * 0.012; z += w1 * w2 * 0.012;
        let walk = 0, spread = 1, sc = s, quat = sq, off = i * 4, ao = m.ao;
        if (open > 0 && m.win && m.layer > 0 && m.win.e < 1.06) {
          const gone = smooth(-0.015, 0.05, opened(open, m.win.raw, m.win.z));
          sc = s * (1 - gone) * 1.0; if (sc < 0.04) continue;
          if (gone < 0.01) sc = s;
        } else if (open > 0 && m.win) {
          const w = m.win;
          const k = smooth(0, 1, (open * 1.28 - w.e - w.j + 0.02) / 0.30);
          if (k > 0) {
            const mv = Math.sin(Math.PI * k);
            const ox = x, oy = y, oz = z;
            x = lerp(ox, w.tx, k); y = lerp(oy, w.ty, k); z = lerp(oz, w.tz, k) + mv * 0.75;
            // they crawl head first toward wherever the gap is taking them
            const sg = closing ? -1 : 1;
            const nx = slots.nrm[i * 3], ny = slots.nrm[i * 3 + 1], nz = slots.nrm[i * 3 + 2];
            quatFromFU((w.tx - pos[i * 3]) * sg, (w.ty - pos[i * 3 + 1]) * sg, 0.05, nx * 0.3, ny * 0.3, 1, qa, 0);
            qb[0] = sq[i * 4]; qb[1] = sq[i * 4 + 1]; qb[2] = sq[i * 4 + 2]; qb[3] = sq[i * 4 + 3];
            quatSlerp4(qb, qa, clamp(mv * 1.6), qo);
            quat = qo; off = 0; walk = clamp(mv * 1.7); spread = 1 - walk;
            if (w.shrink) { sc = s * (1 - smooth(0.62, 0.98, k)); if (sc < 0.04) continue; }
          }
        }
        const phase = walk > 0 ? seed * 7 + (winOpen(t - T_ACT4) * 9) : seed * 7;
        put(m.soldier, x, y, z, sc, quat, off, phase, walk, seed, spread, m.soldier ? 0.7 + 0.3 * Math.sin(t * 2.6 + seed * 30) : 0.12, ao);
      } else if (u < m.T) {
        const k = (u - tStart) / m.D;
        routePos(i, m, k, kx, kz, p0, rn);
        routePos(i, m, Math.min(1, k + 0.03), kx, kz, p1, rn2);
        let fx = p1[0] - p0[0], fy = p1[1] - p0[1], fz = p1[2] - p0[2];
        if (fx * fx + fy * fy + fz * fz < 1e-8) fy = -1;
        quatFromFU(fx, fy, fz, rn[0], rn[1], rn[2], q, 0);
        const appear = m.full ? 1 : smooth(0, 0.14, k);
        put(m.soldier, p0[0], p0[1], p0[2], s * appear, q, 0, k * m.D * 8.8 / (CYCLE_LEN * s) + seed, 1, seed, 0, 0.15, Math.min(1, m.ao + 0.25));
      } else {
        // settle: roll into place and reach for the neighbours
        const b = smooth(0, 0.4, u - m.T);
        routePos(i, m, 1, kx, kz, p0, rn);
        routePos(i, m, 0.96, kx, kz, p1, rn2);
        let fx = p0[0] - p1[0], fy = p0[1] - p1[1], fz = p0[2] - p1[2];
        if (fx * fx + fy * fy + fz * fz < 1e-8) fy = -1;
        quatFromFU(fx, fy, fz, rn[0], rn[1], rn[2], qa, 0);
        qb[0] = sq[i * 4]; qb[1] = sq[i * 4 + 1]; qb[2] = sq[i * 4 + 2]; qb[3] = sq[i * 4 + 3];
        quatSlerp4(qa, qb, b, qo);
        put(m.soldier, lerp(p0[0], x, b), lerp(p0[1], y, b), lerp(p0[2], z, b), s, qo, 0, m.D * 8.8 / (CYCLE_LEN * s) + seed + b * 0.6, 1 - b, seed, b, 0.12, m.ao);
      }
    }
  }

  function updateChains(t, u) {
    const kz = squishZ(u);
    chains.forEach((c, ci) => {
      const levels = Math.floor(c.len / 0.23);
      for (let k = 0; k < levels; k++) {
        for (let w = 0; w < (k < levels * 0.72 ? 3 : k < levels * 0.9 ? 2 : 1); w++) {
          const born = c.ts + k * c.rate + w * 0.09;
          if (u < born) continue;
          const h = hashI(ci, k, w), h2 = hashI(ci, k, w + 7);
          const settle = smooth(0, 0.45, u - born);
          const kk = k - (1 - settle) * 2.5;
          const frac = Math.max(0, kk * 0.23) / c.len;
          const depth = Math.max(0, kk * 0.23);
          const grown = Math.min(1, (u - c.ts) / (levels * c.rate));
          const sway = Math.sin(u * 1.9 + c.ph + frac * 1.4) * c.amp * Math.pow(frac, 1.4) * (1 - 0.75 * smooth(2.5, 5, u));
          const x = c.base[0] + sway + c.lean * frac * frac * 0.9 + (h - 0.5) * 0.2 + (w - 1) * 0.15;
          const y = c.base[1] - depth - 0.1 + (h2 - 0.5) * 0.12 + 0.2 * Math.sin(frac * Math.PI) * (1 - grown);
          const z = c.base[2] * lerp(1, kz, frac) + Math.cos(u * 1.5 + c.ph) * c.amp * 0.4 * frac + (h2 - 0.5) * 0.26;
          // once the curtain has swallowed a strand it no longer needs drawing
          if (u > 4.6 && sdBiv(x, y, z) < -0.7) continue;
          const dirY = h < 0.62 ? -1 : 1, az = h2 * TAU;
          quatFromFU((h - 0.5) * 0.55, dirY, (h2 - 0.5) * 0.55, Math.cos(az), 0, Math.sin(az), q, 0);
          const s = 0.4 + h * 0.13;
          put(false, x, y, z, s, q, 0, kk * 0.37 + h, 1 - settle, h * 0.97 + 0.01, settle, 0.2, 0.72 + 0.35 * h2);
        }
      }
    });
    // strands that reach down and anchor on the litter
    const grow = smooth(3.1, 5.0, u);
    for (let c = 0; c < 4; c++) {
      const th = [0.9, 2.2, 1.7, 3.0][c], v = [0.9, 0.86, 0.95, 0.83][c];
      bivSurf(th, v, tmpA);
      const gx = tmpA[0] + [2.6, -2.9, 0.5, -4.1][c], gz = tmpA[2] + [1.4, 0.8, 2.0, -1.0][c], gy = hf.at(gx, gz) + 0.1;
      const len = Math.hypot(gx - tmpA[0], tmpA[1] - gy, gz - tmpA[2]), n = Math.floor(len / 0.2);
      for (let k = 0; k < n * grow; k++) {
        const f = k / n, h = hashI(c, k, 91), h2 = hashI(c, k, 92);
        const bow = Math.sin(f * Math.PI) * 0.35;
        const x = lerp(tmpA[0], gx, f) + (h - 0.5) * 0.2, y = lerp(tmpA[1], gy, f) - bow * 0.5 + Math.sin(t * 1.6 + c + f * 3) * 0.05 * Math.sin(f * Math.PI), z = lerp(tmpA[2], gz, f) + (h2 - 0.5) * 0.2;
        quatFromFU((gx - tmpA[0]) / len + (h - 0.5), -(tmpA[1] - gy) / len, (gz - tmpA[2]) / len + (h2 - 0.5), h - 0.5, 0.3, h2 + 0.2, q, 0);
        put(false, x, y, z, 0.4 + h * 0.14, q, 0, h * 5, 0, h, 1, 0.2, 0.8 + 0.3 * h2);
      }
    }
  }

  // short strings of ants hanging free from the skin, each one clinging to the one above
  const drips = [];
  {
    const D = rng(5150), tmp = [0, 0, 0, 0, 0, 0];
    for (let i = 0; i < 90; i++) {
      const th = D() * TAU, v = lerp(0.42, 0.985, Math.pow(D(), 0.65));
      bivSurf(th, v, tmp);
      if (tmp[4] > 0.28) continue;
      const born = formed[Math.min(FV - 1, Math.floor(v * FV)) * FG + Math.floor(fract(th / TAU) * FG)];
      if (born > 50) continue;
      drips.push({ p: [tmp[0] + tmp[3] * 0.16, tmp[1] + tmp[4] * 0.16, tmp[2] + tmp[5] * 0.16], born: born + D.range(0.1, 0.7), n: 2 + Math.floor(Math.pow(D(), 1.5) * (v > 0.72 ? 8 : 4)), ph: D() * TAU, i });
    }
  }
  // ants lying against the hidden core around the window, so a half-open wall never shows a bare surface
  const backing = [];
  {
    const B = rng(6161), tmp = [0, 0, 0, 0, 0, 0], grid = new Map();
    for (let n = 0; n < 90000 && backing.length < 4200; n++) {
      const th = B() * Math.PI, v = B.range(0.03, 0.97);
      bivSurf(th, v, tmp);
      const x = tmp[0] - tmp[3] * 0.47, y = tmp[1] - tmp[4] * 0.47, z = tmp[2] - tmp[5] * 0.47;
      const e = winE(x, y) - FLARE * Math.max(0, z - FACE_Z);
      if (z < FACE_Z - 0.6 || e > 1.13) continue;
      const key = (Math.floor(x / 0.2) + 100) * 40000 + (Math.floor(y / 0.2) + 100) * 200 + Math.floor(z / 0.2) + 100;
      if (grid.has(key)) continue;
      grid.set(key, 1);
      const a = B() * TAU, nn = [tmp[3], tmp[4], tmp[5]];
      let f = [Math.sin(a) * 0.8, Math.cos(a), Math.sin(a * 1.7) * 0.5];
      const d = f[0] * nn[0] + f[1] * nn[1] + f[2] * nn[2]; f = f.map((c, k) => c - nn[k] * d);
      const bq = [0, 0, 0, 1]; quatFromFU(f[0], f[1], f[2], nn[0], nn[1], nn[2], bq, 0);
      backing.push({ x, y, z, raw: winE(x, y), q: bq, s: B.range(0.45, 0.6), seed: B(), ao: B.range(0.7, 1.0) });
    }
  }
  function updateBacking(t, open) {
    if (open < 0.004) return;
    for (const a of backing) {
      const keep = 1 - smooth(-0.015, 0.05, opened(open, a.raw, a.z));
      if (keep > 0.1) put(false, a.x, a.y, a.z, a.s * keep, a.q, 0, a.seed * 8, 0, a.seed, 0.9, 0.12, a.ao, 0, 1.1);
    }
  }

  function updateDrips(t, u, open) {
    const kx = squishX(u), kz = squishZ(u);
    for (const d of drips) {
      if (u < d.born) continue;
      if (open > 0.01 && d.p[2] > FACE_Z - 0.8 && winE(d.p[0], d.p[1]) - FLARE * Math.max(0, d.p[2] - FACE_Z) < Math.min(1.2, open * 1.4)) continue;
      for (let k = 0; k < d.n; k++) {
        const g = smooth(0, 0.3, u - d.born - k * 0.09);
        if (g <= 0) break;
        const h = hashI(d.i, k, 33), h2 = hashI(d.i, k, 34);
        const sway = Math.sin(t * 1.7 + d.ph + k * 0.35) * 0.014 * k;
        quatFromFU((h - 0.5) * 0.7, h2 < 0.65 ? -1 : 1, (h2 - 0.5) * 0.7, Math.cos(h * TAU), 0, Math.sin(h * TAU), q, 0);
        put(false, d.p[0] * kx + sway + (h - 0.5) * 0.14, d.p[1] - k * 0.22 - 0.06, d.p[2] * kz + (h2 - 0.5) * 0.14, (0.42 + h * 0.14) * g, q, 0, t * 0.5 + h * 7, 0.2 * (1 - h2), h, 0.92, 0.2, 1.05);
      }
    }
  }

  function updateTraffic(t, u) {
    // columns up the roots, then along the underside of the log
    for (let i = 0; i < highway.length; i++) {
      const a = highway[i], rt = ROUTES[a.ri], total = rt.len + rt.logLen;
      const dist = a.s0 * total + a.v * (u + 3);
      const d = ((dist % total) + total) % total;
      const dir = a.v < 0 ? -1 : 1;
      const at = (dd, out, nn) => {
        if (dd < rt.len) {
          const f = clamp(dd / rt.len) * 160, k = Math.min(159, f | 0), w = f - k;
          const A = rt.samples[k], B = rt.samples[k + 1];
          let tx = B.x - A.x, ty = B.y - A.y, tz = B.z - A.z; const l = Math.hypot(tx, ty, tz) || 1; tx /= l; ty /= l; tz /= l;
          // frame around the root: "u" is the upward / outward side, "s" completes it
          let ux = -tx * ty, uy = 1 - ty * ty, uz = -tz * ty + 0.35; const ul = Math.hypot(ux, uy, uz) || 1; ux /= ul; uy /= ul; uz /= ul;
          const sx = ty * uz - tz * uy, sy = tz * ux - tx * uz, sz = tx * uy - ty * ux;
          const psi = a.psi + Math.sin(dd * 0.7 + a.seed * 30) * 0.2, cp = Math.cos(psi), sp = Math.sin(psi);
          nn[0] = ux * cp + sx * sp; nn[1] = uy * cp + sy * sp; nn[2] = uz * cp + sz * sp;
          const rad = lerp(rt.r0, rt.r1, dd / rt.len) * 1.04 + 0.01;
          out[0] = lerp(A.x, B.x, w) + nn[0] * rad; out[1] = lerp(A.y, B.y, w) + nn[1] * rad; out[2] = lerp(A.z, B.z, w) + nn[2] * rad;
          if (out[1] < hf.at(out[0], out[2])) { out[1] = hf.at(out[0], out[2]) + 0.03; nn[0] = 0; nn[1] = 1; nn[2] = 0; }
        } else {
          const k = clamp((dd - rt.len) / rt.logLen);
          const x = lerp(rt.xEnd, rt.logTo[0] + (a.seed - 0.5) * 4, k) + Math.sin(k * 9 + a.seed * 30) * 0.25;
          const ph = lerp(rt.phStart, rt.logTo[1], k) + a.psi * 0.22 * Math.sin(Math.PI * Math.min(1, k * 1.3)) + a.psi * 0.1;
          logPoint(x, ph, 0.03, out);
          nn[0] = 0; nn[1] = -Math.cos(ph); nn[2] = Math.sin(ph);
          const j = smooth(0, 0.12, k);
          if (j < 1) { const A = rt.samples[160]; out[0] = lerp(A.x + nn[0] * rt.r1, out[0], j); out[1] = lerp(A.y + nn[1] * rt.r1, out[1], j); out[2] = lerp(A.z + nn[2] * rt.r1, out[2], j); }
        }
      };
      at(d, p0, rn); at(Math.min(total - 0.01, d + 0.18), p1, rn2);
      if (d > total - 0.19) { at(d - 0.18, p1, rn2); p1[0] = 2 * p0[0] - p1[0]; p1[1] = 2 * p0[1] - p1[1]; p1[2] = 2 * p0[2] - p1[2]; }
      quatFromFU((p1[0] - p0[0]) * dir, (p1[1] - p0[1]) * dir, (p1[2] - p0[2]) * dir, rn[0], rn[1], rn[2], q, 0);
      const sc = a.s * smooth(0, 1.2, total - d) * (a.soldier ? 1.2 : 1);
      put(a.soldier, p0[0], p0[1], p0[2], sc, q, 0, dist * dir / (CYCLE_LEN * a.s) + a.seed, 1, a.seed, 0, 0.2, 1, 0, 1.15);
    }
    // loose crowd milling over the bark, drifting down toward the hanging mass
    for (let i = 0; i < logRoam.length; i++) {
      const a = logRoam[i];
      const w = noise2(i * 3.7, u * 0.5) * 2.4;
      const x = a.x + Math.sin(u * a.v * 0.32 + a.seed * 20) * 1.6 - Math.sign(a.x) * u * 0.22;
      let ph = a.ph + Math.sin(u * a.v * 0.21 + a.seed * 55) * 0.38 - u * 0.02;
      const x2 = a.x + Math.sin((u + 0.05) * a.v * 0.32 + a.seed * 20) * 1.6 - Math.sign(a.x) * (u + 0.05) * 0.22;
      const ph2 = a.ph + Math.sin((u + 0.05) * a.v * 0.21 + a.seed * 55) * 0.38 - (u + 0.05) * 0.02;
      logPoint(x, ph, 0.03, p0); logPoint(x2, ph2, 0.03, p1);
      quatFromFU(p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2] + w * 0.001, 0, -Math.cos(ph), Math.sin(ph), q, 0);
      put(a.soldier, p0[0], p0[1], p0[2], a.s, q, 0, u * a.v / (CYCLE_LEN * a.s) + a.seed, 1, a.seed, 0, 0.2, 1);
    }
  }

  function updateCrawlers(t, u, open) {
    const kx = squishX(u), kz = squishZ(u);
    for (let i = 0; i < crawlers.length; i++) {
      const a = crawlers[i];
      const at = tt => {
        const tri = Math.abs(fract(a.v0 * 0.5 + tt * a.rate * 0.5) * 2 - 1);
        return [a.th + tt * a.w + Math.sin(tt * 1.7 + a.seed * 30) * 0.09, 0.05 + tri * 0.87];
      };
      const [th, v] = at(t), [th2, v2] = at(t + 0.04);
      const fa = Math.floor(fract(th / TAU) * FG), fb = Math.min(FV - 1, Math.floor(v * FV));
      const born = formed[fb * FG + fa];
      if (u < born) continue;
      bivSurf(th, v, tmpA); bivSurf(th2, v2, tmpB);
      if (open > 0.01 && tmpA[2] > FACE_Z - 0.8 && winE(tmpA[0], tmpA[1]) < Math.min(1.2, open * 1.35)) continue;
      const x = (tmpA[0] + tmpA[3] * 0.17) * kx, y = tmpA[1] + tmpA[4] * 0.17, z = (tmpA[2] + tmpA[5] * 0.17) * kz;
      quatFromFU((tmpB[0] - tmpA[0]) * kx, tmpB[1] - tmpA[1], (tmpB[2] - tmpA[2]) * kz, tmpA[3], tmpA[4], tmpA[5], q, 0);
      put(a.soldier, x, y, z, a.s * (a.soldier ? 1.3 : 1) * smooth(0, 0.35, u - born), q, 0, t * 3.4 + a.seed * 9, 1, a.seed, 0.12, a.soldier ? 0.8 : 0.15, 1.05, 0, 1.15);
    }
  }

  function updateInterior(t, u, open) {
    const visible = open > 0.005;
    interior.queen.group.visible = visible; interior.coreM.visible = visible;
    larvae.begin(); eggs.begin(); pupae.begin();
    if (visible) {
      for (const a of interior.ants) {
        let x = a.x, y = a.y, z = a.z, quat = a.q, walk = 0, spread = 0.82, phase = a.seed * 9;
        if (a.crawl) {
          const w = Math.sin(t * a.crawl * 2.1 + a.seed * 40) * 0.13;
          x += a.f[0] * w; y += a.f[1] * w; z += a.f[2] * w;
          walk = 0.85; spread = 0.2; phase = t * a.crawl * 2.6 + a.seed * 9;
        } else {
          const w = Math.sin(t * (1.1 + a.seed * 2) + a.seed * 60) * 0.012;
          x += a.f[0] * w; y += a.f[1] * w;
        }
        put(false, x, y, z, a.s, quat, 0, phase, walk, a.seed, spread, 0.12 + (a.seed > 0.9 ? 0.4 : 0), a.ao, 0, 1.25);
      }
      const lipK = smooth(0.25, 0.92, open);
      if (lipK > 0.01) for (const a of interior.lipAnts) put(false, a.x, a.y, a.z + Math.sin(t * 2.3 + a.seed * 40) * 0.014, a.s * lipK, a.q, 0, a.seed * 8, 0, a.seed, 0.88, 0.15, a.ao, 0, 1.2);
      for (const m of interior.soldierSpots) {
        const sway = Math.sin(t * 1.8 + m.seed * 30), lunge = Math.pow(Math.max(0, Math.sin(t * 2.4 + m.seed * 17)), 4);
        const [fx, fy, fz] = m.f;
        const up = m.up || [-fx * 0.25, 0.9, 0.45];
        quatFromFU(fx + sway * 0.14, fy + Math.cos(t * 1.3 + m.seed * 9) * 0.08, fz, up[0], up[1], up[2], q, 0);
        put(true, m.x + fx * lunge * 0.09, m.y + fy * lunge * 0.09 - 0.12, m.z + fz * lunge * 0.09, m.s, q, 0, t * 0.7 + m.seed * 5, 0.22, m.seed, 0, 0.55 + 0.45 * Math.sin(t * 3.7 + m.seed * 23), 1.12, 0, 2.2);
      }
      interior.queen.pose(t);
      for (const c of interior.court) {
        const lick = Math.sin(t * (5 + c.seed * 3) + c.seed * 30);
        const l = Math.hypot(c.dx, c.dz) || 1, hx = c.dx / l, hz = c.dz / l;
        quatFromFU(hx, -0.1 + lick * 0.07, hz, 0, 1, 0, q, 0);
        put(false, c.x + hx * lick * 0.05, c.y + 0.02, c.z + hz * lick * 0.05, c.s * 1.14, q, 0, t * 1.5 + c.seed * 5, 0.42, c.seed, 0.08, 0.35 + 0.3 * lick, 1.45, 0, 1.8);
      }
      for (const n of interior.nurses) {
        const h = n.h + Math.sin(t * 0.8 + n.seed * 20) * 0.8;
        const x = n.x + Math.sin(t * 0.9 + n.seed * 33) * n.roam, z = Math.min(FACE_Z - 0.02, n.z + Math.cos(t * 0.7 + n.seed * 51) * n.roam * 0.6);
        quatFromFU(Math.sin(h), 0, Math.cos(h), 0, 1, 0, q, 0);
        put(false, x, n.y, z, n.s, q, 0, t * 1.7 + n.seed * 5, 0.55, n.seed, 0, n.carry ? 0.6 : 0.2, 1.0, 0, 1.5);
        if (n.carry) {
          const p = quatApply(q, 0, 0, 0.19 * n.s, 0.62 * n.s);
          larvae.add(x + p[0], n.y + p[1], z + p[2], n.s * 0.5, [q[0], q[1], q[2], q[3]], [1, 1, 1]);
        }
      }
      for (const w of interior.walkers) {
        const raw = w.s0 + t * w.v / w.len, f = Math.abs(fract(raw * 0.5) * 2 - 1), dir = (fract(raw * 0.5) < 0.5 ? -1 : 1) * Math.sign(w.v);
        const k = f * 47.999, i0 = k | 0, ww = k - i0, A = w.samples[i0], B = w.samples[i0 + 1];
        let tx = B.x - A.x, ty = B.y - A.y, tz = B.z - A.z; const l = Math.hypot(tx, ty, tz) || 1; tx *= dir / l; ty *= dir / l; tz *= dir / l;
        // walk the lower side of the gallery
        let ux = tx * ty, uy = 1 - ty * ty, uz = tz * ty; uy = Math.abs(uy) < 0.15 ? 0.15 : uy; const ul = Math.hypot(ux, uy, uz) || 1;
        ux = -ux / ul; uy /= ul; uz = -uz / ul;
        const sgnU = ty * ty > 0.75 ? (w.side > 0 ? 1 : -1) : 1;
        const nxs = sgnU > 0 && ty * ty <= 0.75 ? ux : (w.side > 0 ? -1 : 1), nys = ty * ty <= 0.75 ? uy : 0.1, nzs = ty * ty <= 0.75 ? uz : 0.2;
        const x = lerp(A.x, B.x, ww) + nxs * w.lift * w.r + w.side * 0.12, y = lerp(A.y, B.y, ww) + nys * w.lift * w.r, z = Math.min(FACE_Z - 0.02, lerp(A.z, B.z, ww) + nzs * w.lift * w.r - 0.06 + w.side * 0.2);
        quatFromFU(tx, ty, tz, nxs, nys, nzs, q, 0);
        put(false, x, y, z, w.s, q, 0, Math.abs(raw) * w.len / (CYCLE_LEN * w.s) + w.seed, 1, w.seed, 0, w.carry ? 0.6 : 0.15, 1.0, 0, 1.4);
        if (w.carry) {
          const p = quatApply(q, 0, 0, 0.19 * w.s, 0.62 * w.s);
          larvae.add(x + p[0], y + p[1], z + p[2], w.s * 0.52, [q[0], q[1], q[2], q[3]], [1, 0.97, 0.9]);
        }
      }
      const q2 = new THREE.Quaternion(), eu = new THREE.Euler();
      const drop = (set, list, wig) => {
        for (const b of list) {
          eu.set(b.pit + Math.sin(t * 2.2 + b.ph) * wig, b.yaw + Math.sin(t * 1.4 + b.ph * 2) * wig * 0.8, b.rol, 'YXZ'); q2.setFromEuler(eu);
          set.add(b.x, b.y + Math.sin(t * 3.1 + b.ph * 3) * wig * 0.035, b.z, b.s, [q2.x, q2.y, q2.z, q2.w], b.col, [1, 1 + Math.sin(t * 3.6 + b.ph) * wig * 0.35, 1]);
        }
      };
      drop(larvae, interior.brood.larva, 0.22);
      drop(eggs, interior.brood.egg, 0.015);
      drop(pupae, interior.brood.pupa, 0.02);
    }
    larvae.end(); eggs.end(); pupae.end();
  }

  function update(t) {
    const u = t - T_ACT3, s = t - T_ACT4;
    const open = s > 0 ? winOpen(s) : 0;
    const closing = s > 3;
    workers.begin(); soldiers.begin();
    updateShell(t, u, open, closing);
    updateChains(t, u);
    updateTraffic(t, u);
    updateCrawlers(t, u, open);
    updateDrips(t, u, open);
    updateBacking(t, open);
    updateInterior(t, u, open);
    workers.end(); soldiers.end();
    const cu = shellCore.userData.u;
    cu.uTau.value = u; cu.uSquish.value.set(squishX(u), squishZ(u)); cu.uOpen.value = open;
    cu.uShade.value = lerp(1.9, 1.0, smooth(3.4, 5.6, u));
    const dusk = smooth(-0.3, 4.6, u);
    const mx = (a, b) => a.map((v, i) => lerp(v, b[i], dusk));
    sky.uSkyTop.value.set(...mx([0.55, 0.45, 0.75], [0.035, 0.085, 0.24]));
    sky.uSkyGap.value.set(...mx([3.1, 1.5, 0.8], [0.10, 0.23, 0.62]));
    sky.uLeafDark.value.set(...mx([0.02, 0.014, 0.014], [0.0035, 0.008, 0.018]));
    sky.uLeafLit.value.set(...mx([0.12, 0.09, 0.035], [0.012, 0.035, 0.052]));
    sky.uFloor.value.set(...mx([0.016, 0.01, 0.008], [0.002, 0.004, 0.009]));
  }

  function pose(t) {
    const pk = [
      [-0.4, [21.4, 18.3, 17.2]], [0.0, [20.5, 17.9, 17.1]], [1.35, [13.4, 11.4, 19.8]], [2.7, [5.2, 8.6, 23.4]], [4.2, [-3.4, 8.3, 28.2]], [6.0, [3.2, 8.7, 32.0]],
      [7.05, [1.5, 8.3, 23.6]], [8.05, [4.2, 7.45, 11.3]], [8.95, [0.7, 6.4, 9.3]], [9.95, [-3.55, 9.05, 10.0]], [10.7, [-3.5, 8.55, 18.0]], [11.35, [-5.5, 8.2, 31.0]], [12.0, [-7.9, 8.2, 42.0]], [12.4, [-8.5, 8.28, 43.4]]];
    const tk = [
      [-0.4, [10.7, 13.9, 3.4]], [0.0, [10.3, 13.85, 3.3]], [1.35, [4.6, 12.0, 1.4]], [2.7, [0.3, 10.2, 0]], [4.2, [-0.2, 9.1, 0]], [6.0, [0, 8.55, 0]],
      [7.05, [0.1, 7.5, 0.4]], [8.05, [0.42, 6.08, 0.3]], [8.95, [-0.1, 5.8, 0.3]], [9.95, [-2.55, 8.75, 0.25]], [10.7, [-1.25, 8.2, 0.2]], [11.35, [-0.3, 9.1, 0]], [12.0, [0, 10.7, 0]], [12.4, [0, 10.8, 0]]];
    const u = t - T_ACT3;
    const pos = splineN(pk, u, 3), tgt = splineN(tk, u, 3);
    const jx = noise2(t * 0.9, 31.1) * 0.045, jy = noise2(t * 1.15, 47.2) * 0.035;
    const focus = spline1([[-0.4, 15.6], [0, 15.4], [1.35, 18.6], [2.7, 21.5], [4.2, 25.5], [6.0, 28.2], [7.05, 21.6], [8.05, 10.5], [8.95, 9.05], [9.95, 9.15], [10.7, 16.8], [11.35, 29.0], [12.0, 36.8], [12.4, 38]], u);
    const aperture = spline1([[0, 14], [1.35, 11], [3, 10], [6, 9], [7.1, 9], [8.15, 15], [9.55, 15], [10.15, 11], [11, 8.5], [12.4, 8.5]], u);
    const fov = spline1([[0, 34], [6, 31], [8.05, 32], [8.95, 31], [9.95, 30], [12, 32]], u);
    const band = spline1([[0, 0.9], [6, 4.5], [7.1, 2.0], [8.15, 0.45], [9.55, 0.5], [10.15, 1.2], [11, 4], [12.4, 6]], u);
    return { pos: [pos[0] + jx, pos[1] + jy, pos[2]], target: [tgt[0] + jx * 0.35, tgt[1] + jy * 0.3, tgt[2]], fov, focus, aperture, maxCoc: 24, band };
  }

  function lights(t) {
    const u = t - T_ACT3, s = t - T_ACT4, open = s > 0 ? winOpen(s) : 0;
    const on = smooth(2.0, 5.2, u);
    const dim = 1 - 0.35 * open;
    // two rim lights behind the mass separate it from the forest
    const rim = smooth(1.2, 4.2, u);
    const pts = [
      { p: [-11.5, 14.2, -7.5], r: 27, c: [34 * rim * dim, 62 * rim * dim, 128 * rim * dim] },
      { p: [12.5, 6.0, -7.0], r: 25, c: [22 * rim * dim, 58 * rim * dim, 76 * rim * dim] },
    ];
    for (let i = 0; i < 8; i++) {
      const f = fireflyAt(lampFlies[i], t);
      const k = on * (0.55 + f.i * 1.0) * (1 - 0.45 * open);
      pts.push({ p: [f.x, f.y, f.z], r: 9.0, c: [62 * k, 60 * k, 13 * k] });
    }
    if (open > 0.02) {
      const k = smooth(0.0, 0.5, open);
      pts.push({ p: [0.25, 7.35, FACE_Z - 0.02], r: 4.9, c: [20 * k, 12.5 * k, 5.4 * k] });
      pts.push({ p: [-2.9, 9.75, FACE_Z - 0.08], r: 3.4, c: [9 * k, 6.6 * k, 3.5 * k] });
      pts.push({ p: [3.1, 4.65, FACE_Z - 0.06], r: 3.4, c: [10 * k, 7 * k, 3.6 * k] });
      pts.push({ p: [1.35, 10.7, FACE_Z - 0.08], r: 2.6, c: [5.5 * k, 4.6 * k, 3.0 * k] });
      pts.push({ p: [-3.9, 5.7, FACE_Z - 0.05], r: 2.9, c: [8 * k, 5.2 * k, 2.4 * k] });
      pts.push({ p: [1.3, 8.1, 2.9], r: 5.2, c: [11 * k, 10 * k, 9 * k] });
      pts.push({ p: [3.9, 4.6, 4.6], r: 8.0, c: [30 * k, 21 * k, 12 * k] });
      pts.push({ p: [4.6, 10.0, 4.4], r: 8.0, c: [17 * k, 20 * k, 28 * k] });
      pts.push({ p: [-4.4, 4.2, 4.5], r: 8.0, c: [24 * k, 18 * k, 13 * k] });
    }
    {
      const k = smooth(0.02, 0.9, open), dusk = smooth(0.8, 4.6, u), f = lerp(1, 0.4, smooth(3.4, 5.8, u));
      const climb = [lerp(300, 130, dusk) * f, lerp(215, 175, dusk) * f, lerp(170, 290, dusk) * f], cut = [50, 49, 55];
      pts.push({ p: [lerp(4.0, -5.5, k), lerp(3.2, 11.5, k), lerp(13.0, 10.0, k)], r: 30, c: [0, 1, 2].map(i => lerp(climb[i], cut[i], k)) });
      // cool bounce from below keeps the underside of the log and the root of the curtain readable
      const under = (1 - k) * smooth(5.6, 3.0, u);
      if (under > 0.01) pts.push({ p: [-1.5, 9.4, 8.6], r: 22, c: [92 * under, 104 * under, 170 * under] });
    }
    return pts;
  }

  function envF(t) {
    const u = t - T_ACT3, s = t - T_ACT4;
    const dusk = smooth(-0.3, 4.6, u), open = s > 0 ? winOpen(s) : 0;
    const mx = (a, b) => a.map((v, i) => lerp(v, b[i], dusk));
    // one key light: the low sunset swings overhead and cools into moonlight, so there is never a dead gap
    const sw = smooth(1.1, 3.9, u);
    const A = [0.74, lerp(0.40, 0.28, smooth(0, 1.6, u)), 0.55], M = [0.18, 0.86, 0.56], B = [-0.55, 0.58, 0.60];
    const sunDir = [0, 1, 2].map(i => (1 - sw) * (1 - sw) * A[i] + 2 * (1 - sw) * sw * M[i] + sw * sw * B[i]);
    const c0 = [10.4, 5.7, 2.7], c1 = [4.8, 3.6, 4.6], c2 = [2.5, 4.2, 7.4];
    const sunColor = [0, 1, 2].map(i => sw < 0.5 ? lerp(c0[i], c1[i], sw * 2) : lerp(c1[i], c2[i], sw * 2 - 1));
    return {
      sunDir, sunColor,
      skyAmb: mx([0.56, 0.62, 1.02], [0.22, 0.40, 0.86]), groundAmb: mx([0.34, 0.20, 0.11], [0.065, 0.10, 0.17]),
      envSky: mx([4.6, 2.8, 2.0], [0.7, 1.45, 3.2]), envCanopy: mx([0.18, 0.13, 0.075], [0.026, 0.064, 0.115]),
      dapple: [0.14, 0.45, 0.13, lerp(0.65, 0.18, dusk)], dappleOfs: [t * 0.02 + 4.4, t * 0.013 + 8.8, 34, 0], volDapple: [0.16, 0.56, 0.08, 1],
      fogColor: mx([0.17, 0.09, 0.08], [0.012, 0.034, 0.085]), fogSun: mx([0.5, 0.2, 0.06], [0.01, 0.02, 0.05]), fogStart: 30, fogDensity: 0.021, fogBase: 0, fogFalloff: 0.06,
      volColor: mx([1.35, 0.6, 0.22], [0.10, 0.22, 0.52]), volDensity: lerp(0.012, 0.0085, dusk) * (1 - 0.75 * open), volBase: 2, volFalloff: 0.05, volMax: 62, volG: 0.55,
      exposure: lerp(1.24, 1.57, dusk) + 0.2 * open, bloom: lerp(0.06, 0.1, dusk), bloomThresh: lerp(1.5, 0.95, dusk), sat: lerp(0.96, 1.05, dusk), contrast: 0.16, vignette: 0.4,
      shadowTint: mx([0.9, 0.98, 1.14], [0.93, 0.99, 1.1]), highTint: mx([1.07, 0.98, 0.9], [1.02, 1.01, 0.97]), lift: mx([0.008, 0.004, 0.008], [0.003, 0.006, 0.018]),
      points: lights(t), shadowSoft: 2.0, shadowBias: 0.0006,
      cavity: [smooth(0.0, 0.34, open), FACE_Z, 0, 0], cavityWin: [WIN.x, WIN.y, WIN.rx, WIN.ry],
      aoRadA: lerp(0.2, 0.2, open), aoRadB: lerp(1.15, 0.8, open), aoPower: lerp(1.0, 0.8, open),
    };
  }

  function glows(t) {
    const u = t - T_ACT3;
    const on = smooth(1.7, 4.8, u);
    drawMotes(motes, t, [0.55 * (1 - smooth(1, 3.5, u)), 0.34 * (1 - smooth(1, 3.5, u)), 0.14 * (1 - smooth(1, 3.5, u))]);
    if (on <= 0) return;
    const draw = (list, boost, gate) => {
      for (let i = 0; i < list.length; i++) {
        const f = fireflyAt(list[i], t);
        const vis = gate ? smooth(i / list.length * 0.8, i / list.length * 0.8 + 0.2, on) : on;
        const sOpen = t - T_ACT4, op = sOpen > 0 ? winOpen(sOpen) : 0;
        const inWin = op > 0 && f.z > FACE_Z - 5 ? smooth(1.45, 1.05, winE(f.x, f.y)) : 0;
        const k = f.i * vis * boost * (1 - Math.min(1, op * 1.6) * inWin);
        if (k < 0.01) continue;
        GLOWS.add(f.x, f.y, f.z, list[i].size, 15 * k, 21 * k, 3.6 * k, 0);
        GLOWS.add(f.x, f.y, f.z, list[i].size * 4.2, 0.42 * k, 0.62 * k, 0.1 * k, 0);
      }
    };
    draw(flies, 1.0, true);
    draw(lampFlies, 1.35, false);
    draw(farFlies, 0.8, true);
  }

  const shadow = t => {
    const s = t - T_ACT4, z = s > 0 ? smooth(1.0, 2.2, s) * smooth(5.0, 4.0, s) : 0;
    const u = t - T_ACT3, early = smooth(2.6, 1.0, u);
    return { center: V3(lerp(0, 9, early), lerp(lerp(8.5, 7, z), 13, early), lerp(0, 3, early)), half: lerp(lerp(17, 8.5, z), 14, early), depth: 80 };
  };
  console.log(`nest: ${slots.N} shell ants, ${interior.ants.length} gallery-wall ants, ${highway.length + logRoam.length} climbing`);
  return { name: 'nest', scene, update, pose, env: envF, glows, shadow };
}
