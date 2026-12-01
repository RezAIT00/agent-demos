// ---------------------------------------------------------------- sculpture: signed distance fields + surface nets
class Sculpt {
  constructor() { this.ops = []; this.disp = null; this.cuts = []; }
  // mode 0: smooth union, 1: smooth subtraction
  op(fn, cx, cy, cz, br, k = 0.02, mode = 0) { this.ops.push({ fn, cx, cy, cz, br, k, mode }); return this; }
  sphere(c, r, k, m) { return this.op((x, y, z) => Math.hypot(x - c[0], y - c[1], z - c[2]) - r, c[0], c[1], c[2], r, k, m); }
  // round cone between a and b
  cap(a, b, ra, rb = ra, k, m) {
    const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], L2 = bx * bx + by * by + bz * bz || 1;
    return this.op((x, y, z) => {
      const px = x - a[0], py = y - a[1], pz = z - a[2];
      let t = (px * bx + py * by + pz * bz) / L2; t = t < 0 ? 0 : t > 1 ? 1 : t;
      return Math.hypot(px - bx * t, py - by * t, pz - bz * t) - (ra + (rb - ra) * t);
    }, a[0] + bx / 2, a[1] + by / 2, a[2] + bz / 2, Math.sqrt(L2) / 2 + Math.max(ra, rb), k, m);
  }
  limb(pts, radii, k, m) { for (let i = 0; i < pts.length - 1; i++) this.cap(pts[i], pts[i + 1], radii[i], radii[i + 1], k, m); return this; }
  ell(c, r, k, m, rot) {
    const inv = rot ? new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rot[0], rot[1], rot[2])).invert().elements : null;
    return this.op((x, y, z) => {
      let px = x - c[0], py = y - c[1], pz = z - c[2];
      if (inv) { const a = inv[0] * px + inv[4] * py + inv[8] * pz, b = inv[1] * px + inv[5] * py + inv[9] * pz, d = inv[2] * px + inv[6] * py + inv[10] * pz; px = a; py = b; pz = d; }
      const k0 = Math.hypot(px / r[0], py / r[1], pz / r[2]);
      const k1 = Math.hypot(px / (r[0] * r[0]), py / (r[1] * r[1]), pz / (r[2] * r[2]));
      return k1 < 1e-9 ? -Math.min(r[0], r[1], r[2]) : (k0 * (k0 - 1)) / k1;
    }, c[0], c[1], c[2], Math.max(r[0], r[1], r[2]), k, m);
  }
  rbox(c, h, round = 0.01, k, m, rot) {
    const inv = rot ? new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rot[0], rot[1], rot[2])).invert().elements : null;
    return this.op((x, y, z) => {
      let px = x - c[0], py = y - c[1], pz = z - c[2];
      if (inv) { const a = inv[0] * px + inv[4] * py + inv[8] * pz, b = inv[1] * px + inv[5] * py + inv[9] * pz, d = inv[2] * px + inv[6] * py + inv[10] * pz; px = a; py = b; pz = d; }
      const qx = Math.abs(px) - h[0] + round, qy = Math.abs(py) - h[1] + round, qz = Math.abs(pz) - h[2] + round;
      return Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0) - round;
    }, c[0], c[1], c[2], Math.hypot(h[0], h[1], h[2]), k, m);
  }
  torus(c, R, r, k, m, rot) {
    const inv = rot ? new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rot[0], rot[1], rot[2])).invert().elements : null;
    return this.op((x, y, z) => {
      let px = x - c[0], py = y - c[1], pz = z - c[2];
      if (inv) { const a = inv[0] * px + inv[4] * py + inv[8] * pz, b = inv[1] * px + inv[5] * py + inv[9] * pz, d = inv[2] * px + inv[6] * py + inv[10] * pz; px = a; py = b; pz = d; }
      return Math.hypot(Math.hypot(px, pz) - R, py) - r;
    }, c[0], c[1], c[2], R + r, k, m);
  }
  // hanging drapery: stacked elliptical sections [y, rx, rz, cz] with vertical folds
  robe(sections, o = {}, k, m) {
    const { folds = 11, depth = 0.03, shell = 0, back = false, seed = 0, twist = 0.7, carved = false } = o;
    const y0 = sections[0][0], y1 = sections[sections.length - 1][0];
    let rmax = 0; for (const s of sections) rmax = Math.max(rmax, s[1], s[2] + Math.abs(s[3] || 0));
    return this.op((x, y, z) => {
      const yy = y < y0 ? y0 : y > y1 ? y1 : y;
      let i = 0; while (i < sections.length - 2 && sections[i + 1][0] < yy) i++;
      const a = sections[i], b = sections[i + 1], t = (yy - a[0]) / (b[0] - a[0] || 1);
      const rx = a[1] + (b[1] - a[1]) * t, rz = a[2] + (b[2] - a[2]) * t, cz = (a[3] || 0) + ((b[3] || 0) - (a[3] || 0)) * t;
      const ang = Math.atan2(x, z - cz);
      const low = 1 - (yy - y0) / (y1 - y0);
      const f = carved
        ? (Math.pow(Math.abs(Math.sin((ang * folds + Math.sin(yy * 0.7 + seed) * twist + seed) * 0.5)), 0.38) - 0.78) * 1.5 + (Math.pow(Math.abs(Math.sin((ang * folds * 2 + yy * 0.35 + seed * 3) * 0.5)), 0.3) - 0.8) * 0.45
        : Math.sin(ang * folds + Math.sin(yy * 2.3 + seed) * twist + seed) * 0.65 + Math.sin(ang * (folds * 1.9) - yy * 1.1 + seed * 3) * 0.35;
      const fold = f * depth * (0.25 + 0.9 * low);
      const n = Math.hypot(x / rx, (z - cz) / rz);
      let d = (n - 1) * Math.min(rx, rz) - fold;
      if (shell > 0) d = Math.abs(d) - shell;
      if (back) d = Math.max(d, z - cz - 0.04);
      return Math.max(d, y0 - y, y - y1);
    }, 0, (y0 + y1) / 2, 0, Math.hypot(rmax * 1.2 + depth * 2, (y1 - y0) / 2), k ?? 0.02, m);
  }
  displace(amp, freq, seed = 0, ridged = 0) { this.disp = { amp, freq, seed, ridged }; return this; }
  // keep only the side where fn(x,y,z) < 0 (jagged breaks)
  clip(fn) { this.cuts.push(fn); return this; }

  dist(x, y, z) {
    let d = 1e9;
    const ops = this.ops;
    for (let i = 0; i < ops.length; i++) {
      const o = ops[i];
      const dx = x - o.cx, dy = y - o.cy, dz = z - o.cz;
      const lim = o.mode ? -d + o.k + o.br : d + o.k + o.br;
      // a primitive farther away than the current result cannot change it
      if (lim <= 0 || dx * dx + dy * dy + dz * dz > lim * lim) continue;
      const v = o.fn(x, y, z);
      const k = o.k;
      if (o.mode === 0) {
        if (k > 0) { const h = Math.max(k - Math.abs(d - v), 0) / k; d = Math.min(d, v) - h * h * k * 0.25; } else d = Math.min(d, v);
      } else {
        const nv = -v;
        if (k > 0) { const h = Math.max(k - Math.abs(d - nv), 0) / k; d = Math.max(d, nv) + h * h * k * 0.25; } else d = Math.max(d, nv);
      }
    }
    for (let i = 0; i < this.cuts.length; i++) d = Math.max(d, this.cuts[i](x, y, z));
    return d;
  }
  full(x, y, z) {
    let d = this.dist(x, y, z);
    const D = this.disp;
    if (D && d < D.amp * 3) {
      d += fbm3(x * D.freq + D.seed, y * D.freq, z * D.freq, 3) * D.amp;
      if (D.ridged) d += (ridged3(x * D.freq * 0.37, y * D.freq * 0.19 + D.seed, z * D.freq * 0.37, 2) - 0.5) * D.ridged;
    }
    return d;
  }

  mesh(min, max, vox, o = {}) {
    const nx = Math.ceil((max[0] - min[0]) / vox) + 1, ny = Math.ceil((max[1] - min[1]) / vox) + 1, nz = Math.ceil((max[2] - min[2]) / vox) + 1;
    const val = new Float32Array(nx * ny * nz);
    const B = 4, diag = vox * B * 0.87;
    const margin = diag + (this.disp ? this.disp.amp + (this.disp.ridged || 0) : 0) + vox * 2;
    for (let bk = 0; bk < nz; bk += B) for (let bj = 0; bj < ny; bj += B) for (let bi = 0; bi < nx; bi += B) {
      const c = this.dist(min[0] + (bi + B / 2) * vox, min[1] + (bj + B / 2) * vox, min[2] + (bk + B / 2) * vox);
      const far = Math.abs(c) > margin * 1.25;
      for (let k = bk; k < Math.min(bk + B, nz); k++) for (let j = bj; j < Math.min(bj + B, ny); j++) {
        let p = bi + nx * (j + ny * k);
        for (let i = bi; i < Math.min(bi + B, nx); i++, p++) val[p] = far ? (c > 0 ? 1 : -1) : this.full(min[0] + i * vox, min[1] + j * vox, min[2] + k * vox);
      }
    }
    // close the volume at its bounds
    for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) if (i === 0 || j === 0 || k === 0 || i === nx - 1 || j === ny - 1 || k === nz - 1) { const p = i + nx * (j + ny * k); if (val[p] < 0) val[p] = vox * 0.5; }
    const cell = new Int32Array(nx * ny * nz).fill(-1);
    const verts = [];
    const off = [0, 1, nx, nx + 1, nx * ny, nx * ny + 1, nx * ny + nx, nx * ny + nx + 1];
    const edges = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
    const cv = new Float32Array(8);
    for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
      const p = i + nx * (j + ny * k);
      let mask = 0;
      for (let c = 0; c < 8; c++) { cv[c] = val[p + off[c]]; if (cv[c] < 0) mask |= 1 << c; }
      if (mask === 0 || mask === 255) continue;
      let sx = 0, sy = 0, sz = 0, n = 0;
      for (const [a, b] of edges) {
        if ((cv[a] < 0) === (cv[b] < 0)) continue;
        const t = cv[a] / (cv[a] - cv[b]);
        sx += (a & 1) + ((b & 1) - (a & 1)) * t;
        sy += ((a >> 1) & 1) + (((b >> 1) & 1) - ((a >> 1) & 1)) * t;
        sz += ((a >> 2) & 1) + (((b >> 2) & 1) - ((a >> 2) & 1)) * t;
        n++;
      }
      cell[p] = verts.length / 3;
      verts.push(min[0] + (i + sx / n) * vox, min[1] + (j + sy / n) * vox, min[2] + (k + sz / n) * vox);
    }
    const idx = [];
    const stride = [1, nx, nx * ny];
    for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
      const p = i + nx * (j + ny * k);
      const a = val[p] < 0;
      for (let ax = 0; ax < 3; ax++) {
        const b = val[p + stride[ax]] < 0;
        if (a === b) continue;
        const u = stride[(ax + 1) % 3], v = stride[(ax + 2) % 3];
        const q0 = cell[p - u - v], q1 = cell[p - v], q2 = cell[p], q3 = cell[p - u];
        if (q0 < 0 || q1 < 0 || q2 < 0 || q3 < 0) continue;
        if (a) idx.push(q0, q1, q2, q0, q2, q3); else idx.push(q0, q2, q1, q0, q3, q2);
      }
    }
    // gradient normals + occlusion sampled from the same field
    const nv = verts.length / 3;
    const nrm = new Float32Array(nv * 3), ao = new Float32Array(nv);
    const e = vox * 0.65, reach = o.aoReach ?? vox * 9;
    for (let i = 0; i < nv; i++) {
      const x = verts[i * 3], y = verts[i * 3 + 1], z = verts[i * 3 + 2];
      let gx = this.full(x + e, y, z) - this.full(x - e, y, z), gy = this.full(x, y + e, z) - this.full(x, y - e, z), gz = this.full(x, y, z + e) - this.full(x, y, z - e);
      const l = Math.hypot(gx, gy, gz) || 1;
      gx /= l; gy /= l; gz /= l;
      nrm[i * 3] = gx; nrm[i * 3 + 1] = gy; nrm[i * 3 + 2] = gz;
      let occ = 0;
      for (let s = 1; s <= 3; s++) { const h = (reach * s) / 3; occ += Math.max(0, h - this.dist(x + gx * h, y + gy * h, z + gz * h)) / h / (s * 0.8 + 0.4); }
      ao[i] = clamp(1 - occ * 0.55, 0.18, 1);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
    g.setAttribute('bakedAO', new THREE.BufferAttribute(ao, 1));
    g.setIndex(idx);
    return g;
  }
}

// ------------------------------------------------------------ the sculptures
// armoured warden, about 3.1 m, hands folded on a grounded sword (pose 0) or bearing spear and shield (pose 1)
function sculptKnight(pose) {
  const s = new Sculpt();
  for (const x of [-1, 1]) {
    s.rbox([x * 0.2, 0.07, 0.07], [0.095, 0.07, 0.19], 0.05, 0.02);
    s.limb([[x * 0.2, 0.12, 0], [x * 0.21, 0.52, 0.015], [x * 0.2, 0.86, 0.02]], [0.078, 0.115, 0.085], 0.02);
    s.ell([x * 0.2, 0.9, 0.065], [0.1, 0.115, 0.085], 0.015);
    s.cap([x * 0.2, 0.92, 0], [x * 0.14, 1.45, 0], 0.11, 0.15, 0.04);
    s.ell([x * 0.43, 2.27, 0], [0.205, 0.165, 0.215], 0.025, 0, [0, 0, x * -0.35]);
    s.torus([x * 0.47, 2.19, 0], 0.165, 0.025, 0.012, 0, [0, 0, x * -0.5]);
  }
  s.robe([[0.62, 0.42, 0.28], [1.1, 0.34, 0.23], [1.55, 0.265, 0.19]], { folds: 13, depth: 0.028, seed: 2 + pose }, 0.03);
  s.rbox([0, 1.02, 0.235], [0.115, 0.46, 0.022], 0.012, 0.012);
  s.ell([0, 1.97, 0.005], [0.345, 0.46, 0.238], 0.07);
  s.ell([0, 1.68, 0], [0.275, 0.2, 0.2], 0.06);
  s.cap([0, 1.72, 0.222], [0, 2.22, 0.2], 0.022, 0.03, 0.03);
  s.torus([0, 1.57, 0], 0.255, 0.033, 0.01);
  s.torus([0, 2.38, 0], 0.15, 0.04, 0.02);
  s.cap([0, 2.34, 0], [0, 2.52, 0.01], 0.105, 0.1, 0.03);
  // great helm
  s.rbox([0, 2.68, 0.015], [0.165, 0.2, 0.175], 0.11, 0.015);
  s.ell([0, 2.84, 0.005], [0.158, 0.105, 0.168], 0.03);
  s.rbox([0, 2.72, 0.2], [0.135, 0.014, 0.075], 0.006, 0.006, 1);
  s.rbox([0, 2.66, 0.19], [0.012, 0.085, 0.02], 0.006, 0.008);
  for (let i = 0; i < 4; i++) for (const x of [-1, 1]) s.sphere([x * (0.045 + (i % 2) * 0.04), 2.59 - Math.floor(i / 2) * 0.05, 0.19], 0.016, 0.004, 1);
  s.rbox([0, 2.93, -0.01], [0.014, 0.07, 0.17], 0.012, 0.01);
  // cloak
  s.robe([[0.06, 0.6, 0.38, -0.06], [0.9, 0.5, 0.32, -0.05], [1.7, 0.46, 0.27, -0.03], [2.34, 0.38, 0.2, -0.02]], { folds: 17, depth: 0.045, shell: 0.03, back: true, seed: 5 + pose }, 0.025);
  if (pose === 0) {
    for (const x of [-1, 1]) {
      s.limb([[x * 0.47, 2.17, 0], [x * 0.52, 1.74, 0.06], [x * 0.1, 1.66, 0.38]], [0.1, 0.082, 0.062], 0.02);
      s.ell([x * 0.52, 1.74, 0.05], [0.1, 0.095, 0.095], 0.012);
      s.cap([x * 0.3, 1.7, 0.23], [x * 0.13, 1.665, 0.36], 0.075, 0.087, 0.01);
      s.rbox([x * 0.062, 1.65, 0.43], [0.058, 0.075, 0.072], 0.035, 0.012);
      for (let k = 0; k < 3; k++) s.cap([x * 0.1, 1.61 + k * 0.036, 0.46], [x * -0.005, 1.605 + k * 0.036, 0.495], 0.019, 0.018, 0.006);
    }
    s.rbox([0, 0.82, 0.455], [0.058, 0.7, 0.017], 0.008, 0.008);
    s.rbox([0, 0.85, 0.478], [0.01, 0.6, 0.01], 0.004, 0.008, 1);
    s.cap([0, 0.14, 0.455], [0, 0.02, 0.455], 0.04, 0.004, 0.02);
    s.rbox([0, 1.54, 0.455], [0.235, 0.032, 0.042], 0.022, 0.008);
    for (const x of [-1, 1]) s.sphere([x * 0.245, 1.54, 0.455], 0.045, 0.008);
    s.cap([0, 1.56, 0.455], [0, 1.78, 0.455], 0.03, 0.028, 0.006);
    s.sphere([0, 1.82, 0.455], 0.056, 0.008);
  } else {
    s.limb([[0.47, 2.17, 0], [0.66, 1.78, 0.05], [0.7, 1.66, 0.32]], [0.1, 0.082, 0.062], 0.02);
    s.rbox([0.71, 1.67, 0.36], [0.068, 0.082, 0.07], 0.035, 0.012);
    s.cap([0.71, 0.05, 0.37], [0.71, 3.5, 0.37], 0.028, 0.024, 0.006);
    s.ell([0.71, 3.62, 0.37], [0.065, 0.17, 0.022], 0.012);
    s.torus([0.71, 3.43, 0.37], 0.05, 0.018, 0.008);
    s.limb([[-0.47, 2.17, 0], [-0.56, 1.76, 0.1], [-0.42, 1.55, 0.3]], [0.1, 0.082, 0.065], 0.02);
    // heater shield
    s.op((x, y, z) => {
      const px = x + 0.42, py = y - 1.22, pz = z - 0.38 - (px * px) * -0.35;
      const half = py > 0.12 ? 0.31 : 0.31 * Math.sqrt(Math.max(0, 1 - ((py - 0.12) / -0.68) ** 2));
      const d2 = Math.max(Math.abs(px) - half, py - 0.52, -py - 0.56);
      return Math.max(d2, Math.abs(pz) - 0.034);
    }, -0.42, 1.22, 0.38, 0.75, 0.006);
    s.rbox([-0.42, 1.24, 0.42], [0.025, 0.44, 0.018], 0.01, 0.01);
    s.rbox([-0.42, 1.42, 0.42], [0.25, 0.025, 0.018], 0.01, 0.01);
    s.sphere([-0.42, 1.42, 0.44], 0.062, 0.012);
  }
  s.displace(0.011, 9, pose * 13);
  return s;
}

// hooded mourner with clasped hands
function sculptMourner(seed = 0) {
  const s = new Sculpt();
  s.robe([[0.0, 0.52, 0.45], [0.35, 0.40, 0.34], [1.1, 0.31, 0.25], [1.7, 0.34, 0.23], [2.02, 0.28, 0.19], [2.16, 0.15, 0.13]], { folds: 15, depth: 0.045, seed }, 0.03);
  for (const x of [-1, 1]) {
    s.ell([x * 0.27, 1.9, 0], [0.17, 0.14, 0.17], 0.08);
    s.limb([[x * 0.34, 1.86, 0.0], [x * 0.38, 1.42, 0.1], [x * 0.07, 1.48, 0.34]], [0.115, 0.115, 0.07], 0.04);
    s.cap([x * 0.34, 1.46, 0.13], [x * 0.36, 1.05, 0.1], 0.09, 0.02, 0.05);
    s.rbox([x * 0.035, 1.5, 0.36], [0.03, 0.075, 0.045], 0.025, 0.012);
  }
  s.ell([0, 2.34, 0.02], [0.225, 0.27, 0.235], 0.05);
  s.cap([0, 2.55, -0.06], [0, 2.36, -0.16], 0.07, 0.14, 0.09);
  s.ell([0, 2.30, 0.17], [0.145, 0.195, 0.17], 0.025, 1);
  s.ell([0, 2.28, 0.045], [0.1, 0.14, 0.11], 0.012);
  s.cap([0, 2.31, 0.15], [0, 2.255, 0.165], 0.016, 0.026, 0.012);
  s.torus([0, 2.06, 0], 0.2, 0.025, 0.02);
  s.displace(0.012, 8, seed * 7);
  return s;
}

// the saint who once held the Last Flame: 14 m of drapery, one arm raised
function sculptSaint() {
  const s = new Sculpt();
  s.robe([[0.0, 2.35, 1.85], [1.6, 1.75, 1.35], [5.2, 1.35, 1.0], [7.8, 1.5, 1.02], [9.4, 1.65, 0.98], [10.2, 1.0, 0.72]], { folds: 13, depth: 0.13, seed: 3, twist: 0.5, carved: true }, 0.05);
  // the weighted hem and its border, and a second sash below the belt
  s.torus([0, 0.28, 0], 2.12, 0.13, 0.04);
  s.torus([0, 6.45, 0], 1.27, 0.09, 0.05, 0, [0.16, 0, 0.1]);
  for (const x of [-1, 1]) { s.ell([x * 1.2, 9.3, 0], [0.78, 0.62, 0.76], 0.4); s.rbox([x * 0.62, 0.25, 1.65], [0.42, 0.28, 0.65], 0.22, 0.1); }
  s.limb([[1.5, 9.3, 0], [2.35, 7.7, 0.35], [1.0, 7.45, 1.35]], [0.55, 0.48, 0.3], 0.18);
  s.rbox([0.82, 7.46, 1.46], [0.3, 0.24, 0.26], 0.15, 0.08);
  s.limb([[-1.5, 9.35, 0], [-2.45, 9.9, 0.45], [-2.15, 11.75, 0.8]], [0.55, 0.43, 0.27], 0.16);
  s.rbox([-2.13, 12.0, 0.82], [0.27, 0.3, 0.26], 0.16, 0.06);
  s.cap([-2.13, 12.15, 0.82], [-2.12, 12.62, 0.82], 0.16, 0.5, 0.06);
  s.sphere([-2.12, 12.95, 0.82], 0.44, 0.04, 1);
  s.limb([[-2.12, 12.55, 0.82], [-2.02, 13.15, 0.86], [-2.22, 13.7, 0.78]], [0.3, 0.2, 0.03], 0.14);
  s.cap([0, 10.0, 0], [0, 10.75, 0.05], 0.44, 0.4, 0.2);
  s.ell([0, 11.35, 0.12], [0.62, 0.78, 0.66], 0.1);
  s.rbox([0, 11.52, 0.68], [0.45, 0.1, 0.12], 0.07, 0.1);
  s.cap([0, 11.5, 0.72], [0, 11.12, 0.85], 0.07, 0.12, 0.07);
  for (const x of [-1, 1]) { s.ell([x * 0.22, 11.37, 0.76], [0.14, 0.085, 0.09], 0.05, 1); s.ell([x * 0.22, 11.36, 0.69], [0.11, 0.06, 0.06], 0.03); }
  s.rbox([0, 10.9, 0.72], [0.2, 0.028, 0.08], 0.02, 0.03, 1);
  s.ell([0, 10.7, 0.52], [0.3, 0.2, 0.24], 0.1);
  for (let i = 0; i < 9; i++) { const a = (i - 4) * 0.25; s.limb([[Math.sin(a) * 0.62, 11.7, Math.cos(a) * 0.3 - 0.1], [Math.sin(a) * 0.9, 10.7, 0.05 - Math.abs(a) * 0.2], [Math.sin(a) * 1.05, 9.7, 0.1]], [0.2, 0.19, 0.1], 0.1); }
  s.ell([0, 11.7, -0.1], [0.7, 0.62, 0.7], 0.2);
  s.torus([0, 12.0, -0.45], 1.3, 0.09, 0.03, 0, [PI / 2 - 0.15, 0, 0]);
  for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU; s.cap([Math.cos(a) * 1.3, 12 + Math.sin(a) * 1.28, -0.5], [Math.cos(a) * 1.82, 12 + Math.sin(a) * 1.8, -0.56], 0.07, 0.015, 0.04); }
  s.torus([0, 6.9, 0], 1.32, 0.14, 0.08);
  s.rbox([0, 4.2, 1.06], [0.34, 2.6, 0.12], 0.08, 0.1);
  s.displace(0.018, 2.6, 4, 0.016);
  return s;
}

// a crouching grotesque that juts from the wall toward +Z
function sculptGargoyle(v) {
  const s = new Sculpt();
  s.rbox([0, -0.12, 0.22], [0.22, 0.14, 0.34], 0.05, 0.03);
  s.ell([0, 0.2, 0.34], [0.25, 0.24, 0.34], 0.08, 0, [-0.35, 0, 0]);
  s.ell([0, 0.34, 0.66], [0.22, 0.22, 0.3], 0.09, 0, [-0.5, 0, 0]);
  s.limb([[0, 0.4, 0.8], [0, 0.5, 1.02], [0, 0.47, 1.18]], [0.16, 0.11, 0.105], 0.06);
  s.ell([0, 0.52, 1.24], [0.15, 0.135, 0.17], 0.035);
  s.rbox([0, 0.495, 1.42], [0.085, 0.052, 0.13], 0.04, 0.03, 0, [0.12, 0, 0]);
  s.rbox([0, 0.375, 1.38], [0.07, 0.03, 0.12], 0.026, 0.02, 0, [0.5, 0, 0]);
  s.rbox([0, 0.44, 1.47], [0.05, 0.02, 0.12], 0.01, 0.012, 1, [0.25, 0, 0]);
  for (const x of [-1, 1]) {
    s.cap([x * 0.1, 0.585, 1.34], [x * 0.03, 0.57, 1.42], 0.04, 0.03, 0.03);
    s.sphere([x * 0.082, 0.555, 1.37], 0.028, 0.008, 1);
    s.sphere([x * 0.075, 0.553, 1.352], 0.019, 0.003);
    if (v === 0) s.limb([[x * 0.09, 0.61, 1.22], [x * 0.2, 0.76, 1.1], [x * 0.2, 0.86, 0.9]], [0.05, 0.034, 0.008], 0.02);
    else s.limb([[x * 0.1, 0.6, 1.2], [x * 0.24, 0.66, 1.06], [x * 0.26, 0.52, 0.98], [x * 0.2, 0.46, 1.06]], [0.052, 0.042, 0.03, 0.01], 0.02);
    s.cap([x * 0.12, 0.6, 1.17], [x * 0.2, 0.7, 1.1], 0.035, 0.004, 0.02);
    s.cap([x * 0.04, 0.36, 1.45], [x * 0.045, 0.43, 1.47], 0.016, 0.003, 0.004);
    // forelegs gripping the lip, hind legs folded
    s.limb([[x * 0.2, 0.34, 0.74], [x * 0.3, 0.1, 0.82], [x * 0.2, -0.04, 0.94]], [0.095, 0.062, 0.045], 0.045);
    s.limb([[x * 0.2, 0.16, 0.24], [x * 0.35, 0.2, 0.52], [x * 0.24, -0.05, 0.34], [x * 0.24, -0.1, 0.56]], [0.14, 0.095, 0.06, 0.045], 0.05);
    for (let t = -1; t <= 1; t++) {
      s.limb([[x * 0.2 + t * 0.035, -0.04, 0.95], [x * 0.2 + t * 0.055, -0.06, 1.04], [x * 0.2 + t * 0.06, -0.14, 1.06]], [0.027, 0.02, 0.004], 0.008);
      s.limb([[x * 0.24 + t * 0.03, -0.1, 0.57], [x * 0.24 + t * 0.045, -0.2, 0.62]], [0.024, 0.005], 0.008);
    }
  }
  s.limb([[0, 0.12, 0.08], [0.18, -0.2, 0.12], [0.3, -0.38, 0.3], [0.18, -0.44, 0.48]], [0.085, 0.06, 0.042, 0.012], 0.04);
  for (let i = 0; i < 6; i++) { const t = i / 5; s.cap([0, 0.42 + Math.sin(t * 2) * 0.06, 0.18 + t * 0.62], [0, 0.55 + Math.sin(t * 2) * 0.07, 0.14 + t * 0.62], 0.03, 0.004, 0.02); }
  s.displace(0.012, 13, v * 31);
  return s;
}
// scalloped bat wings for a gargoyle (thin, built as triangles)
function gargoyleWings(spread) {
  const T = new Tris();
  const parts = [];
  for (const x of [-1, 1]) {
    const root = V3(x * 0.17, 0.42, 0.55), elbow = V3(x * (0.5 + spread * 0.2), 0.95 + spread * 0.1, 0.42), tip = V3(x * (0.62 + spread * 0.6), 1.28 - spread * 0.15, 0.05);
    const f1 = V3(x * (0.78 + spread * 0.45), 0.62, 0.02), f2 = V3(x * (0.6 + spread * 0.25), 0.26, 0.05), f3 = V3(x * 0.34, 0.12, 0.2), back = V3(x * 0.16, 0.2, 0.36);
    parts.push({ g: tube([root, elbow, tip], [0.055, 0.042, 0.008], 5), layer: L.STATUE });
    for (const f of [f1, f2]) parts.push({ g: tube([elbow, V3().lerpVectors(elbow, f, 0.55).add(V3(0, 0.03, -0.02)), f], [0.032, 0.02, 0.006], 4), layer: L.STATUE });
    const ring = [tip, f1, f2, f3, back];
    for (let i = 0; i < ring.length - 1; i++) {
      const a = ring[i], b = ring[i + 1];
      const hub = i < 2 ? elbow : root;
      const mid = V3().lerpVectors(a, b, 0.5).lerp(hub, 0.22);
      for (const off of [0.012, -0.012]) {
        const o = V3(0, 0, off);
        T.tri(hub.clone().add(o), a.clone().add(o), mid.clone().add(o), V3(0, 0, off));
        T.tri(hub.clone().add(o), mid.clone().add(o), b.clone().add(o), V3(0, 0, off));
      }
    }
    for (const off of [0.012, -0.012]) T.tri(root.clone().add(V3(0, 0, off)), elbow.clone().add(V3(0, 0, off)), ring[2].clone().add(V3(0, 0, off)), V3(0, 0, off));
  }
  parts.push({ g: T.geo(), layer: L.STATUE, tint: [0.8, 0.8, 0.8] });
  return parts;
}

// the Forgotten King, sculpted at a tenth of his size
function sculptKing() {
  const s = new Sculpt();
  s.robe([[-1.0, 4.6, 3.2], [2.5, 3.5, 2.5], [5.0, 2.9, 2.1], [6.8, 3.4, 2.1], [7.9, 3.5, 1.9], [8.7, 1.9, 1.35]], { folds: 13, depth: 0.3, seed: 9, twist: 1.4 }, 0.3);
  s.ell([0, 7.0, 0.4], [2.8, 1.9, 1.75], 0.5);
  for (const x of [-1, 1]) {
    s.ell([x * 3.35, 8.0, 0], [1.75, 1.15, 1.6], 0.35, 0, [0, 0, x * -0.3]);
    for (let k = 0; k < 3; k++) s.torus([x * (3.55 + k * 0.2), 7.75 - k * 0.42, 0], 1.42 - k * 0.12, 0.17, 0.12, 0, [0, 0, x * -(0.42 + k * 0.12)]);
    s.cap([x * 3.4, 8.9, 0], [x * 4.3, 10.1, -0.1], 0.36, 0.06, 0.18);
  }
  s.limb([[3.6, 7.6, 0], [4.35, 4.9, 1.0], [1.1, 4.75, 3.0]], [1.15, 0.9, 0.55], 0.3);
  s.limb([[-3.6, 7.6, 0], [-4.2, 4.8, 0.8], [-1.0, 4.35, 3.0]], [1.15, 0.9, 0.55], 0.3);
  for (const [x, y] of [[0.55, 4.72], [-0.45, 4.36]]) { s.rbox([x, y, 3.2], [0.62, 0.34, 0.48], 0.25, 0.14); for (let k = 0; k < 4; k++) s.cap([x - 0.45 + k * 0.3, y + 0.05, 3.55], [x - 0.45 + k * 0.3, y - 0.45, 3.5], 0.14, 0.12, 0.06); }
  // greatsword
  s.rbox([0, -0.4, 3.35], [0.42, 4.1, 0.15], 0.07, 0.06);
  s.rbox([0, -0.4, 3.52], [0.07, 3.7, 0.06], 0.03, 0.04, 1);
  s.rbox([0, 3.8, 3.35], [1.75, 0.24, 0.3], 0.16, 0.08);
  s.cap([0, 3.9, 3.35], [0, 5.35, 3.35], 0.21, 0.2, 0.06);
  s.sphere([0, 5.65, 3.35], 0.42, 0.08);
  // head
  s.cap([0, 8.4, 0.1], [0, 9.4, 0.35], 1.1, 0.95, 0.4);
  s.ell([0, 10.25, 0.55], [1.28, 1.55, 1.3], 0.25);
  s.rbox([0, 10.58, 1.62], [1.0, 0.22, 0.26], 0.16, 0.2, 0, [0.18, 0, 0]);
  s.cap([0, 10.55, 1.75], [0, 9.78, 2.05], 0.15, 0.3, 0.14);
  for (const x of [-1, 1]) {
    s.ell([x * 0.48, 10.28, 1.76], [0.34, 0.22, 0.24], 0.12, 1);
    s.ell([x * 0.48, 10.25, 1.55], [0.27, 0.16, 0.17], 0.06);
    s.rbox([x * 0.48, 10.22, 1.74], [0.24, 0.022, 0.06], 0.015, 0.02, 1);
    s.ell([x * 0.72, 9.82, 1.42], [0.4, 0.3, 0.4], 0.2);
    s.limb([[x * 0.2, 9.55, 1.85], [x * 0.85, 9.35, 1.7], [x * 1.35, 8.55, 1.55]], [0.19, 0.17, 0.05], 0.12);
  }
  s.rbox([0, 9.3, 1.78], [0.42, 0.05, 0.14], 0.03, 0.05, 1);
  for (let i = 0; i < 13; i++) {
    const u = (i - 6) / 6, len = 2.6 - Math.abs(u) * 1.1 + hash1(i) * 0.5;
    s.limb([[u * 1.0, 9.18 - Math.abs(u) * 0.15 + 0.1, 1.45 - Math.abs(u) * 0.5], [u * 1.12 + Math.sin(i * 2.7) * 0.14, 9.0 - len * 0.5, 2.1 - Math.abs(u) * 0.55], [u * 0.95 + Math.sin(i * 1.3) * 0.16, 9.0 - len, 2.0 - Math.abs(u) * 0.5]], [0.24, 0.2, 0.05], 0.1);
    s.limb([[u * 1.2, 11.1, 0.1 - Math.abs(u) * 0.2], [u * 1.65, 9.9, -0.1], [u * 1.8, 8.6, 0.15]], [0.3, 0.28, 0.1], 0.2);
  }
  s.ell([0, 10.9, 0.05], [1.4, 1.1, 1.35], 0.3);
  // broken crown
  s.torus([0, 11.35, 0.5], 1.22, 0.2, 0.1);
  s.torus([0, 11.75, 0.5], 1.2, 0.12, 0.1);
  const spikes = [1.9, 1.3, 2.3, 0.5, 1.7, 0.4, 1.1, 2.0, 0.7];
  for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU + 0.2; s.cap([Math.cos(a) * 1.2, 11.6, 0.5 + Math.sin(a) * 1.2], [Math.cos(a) * 1.42, 11.6 + spikes[i], 0.5 + Math.sin(a) * 1.42], 0.25, spikes[i] > 1 ? 0.05 : 0.17, 0.08); }
  s.torus([0, 5.35, 0], 2.62, 0.22, 0.12);
  s.robe([[-1.0, 5.4, 3.0, -0.8], [4.0, 4.4, 2.6, -0.7], [8.6, 3.6, 1.9, -0.5]], { folds: 19, depth: 0.34, shell: 0.22, back: true, seed: 2 }, 0.2);
  s.displace(0.1, 1.35, 8, 0.16);
  return s;
}

// a knight's harness slumped against a pillar (back at z = 0, legs along +Z)
function sculptSlumped() {
  const s = new Sculpt();
  s.ell([0, 0.2, 0.28], [0.2, 0.15, 0.18], 0.03);
  s.robe([[0.06, 0.34, 0.3, 0.3], [0.3, 0.24, 0.2, 0.26]], { folds: 11, depth: 0.025, seed: 4 }, 0.02);
  s.ell([0.015, 0.62, 0.17], [0.235, 0.315, 0.165], 0.04, 0, [-0.22, 0, 0.07]);
  s.torus([0, 0.37, 0.24], 0.175, 0.028, 0.008, 0, [-0.2, 0, 0]);
  for (const x of [-1, 1]) {
    s.ell([x * 0.275 + 0.015, 0.8 - (x > 0 ? 0.03 : 0), 0.14], [0.135, 0.115, 0.14], 0.015, 0, [0, 0, x * -0.45]);
    const knee = x > 0 ? [0.2, 0.46, 0.72] : [-0.23, 0.14, 0.82];
    const foot = x > 0 ? [0.23, 0.08, 0.98] : [-0.34, 0.09, 1.28];
    s.cap([x * 0.12, 0.2, 0.34], knee, 0.105, 0.078, 0.02);
    s.sphere(knee, 0.085, 0.008);
    s.cap(knee, foot, 0.075, 0.055, 0.012);
    s.rbox([foot[0], 0.075, foot[2] + 0.1], [0.062, 0.058, 0.14], 0.035, 0.012, 0, [0.12 * x, x * 0.3, 0]);
  }
  s.limb([[-0.3, 0.77, 0.14], [-0.4, 0.42, 0.24], [-0.43, 0.09, 0.48]], [0.074, 0.062, 0.048], 0.012);
  s.rbox([-0.43, 0.07, 0.55], [0.055, 0.04, 0.075], 0.025, 0.01);
  s.limb([[0.31, 0.74, 0.15], [0.35, 0.45, 0.35], [0.06, 0.37, 0.56]], [0.074, 0.062, 0.048], 0.012);
  s.rbox([0.03, 0.37, 0.59], [0.055, 0.048, 0.06], 0.025, 0.01);
  s.cap([0.02, 0.9, 0.16], [0.07, 1.0, 0.17], 0.062, 0.058, 0.01);
  s.rbox([0.115, 1.09, 0.2], [0.115, 0.138, 0.122], 0.08, 0.012, 0, [0.38, 0.2, -0.32]);
  s.rbox([0.15, 1.085, 0.32], [0.092, 0.01, 0.035], 0.004, 0.005, 1, [0.38, 0.2, -0.32]);
  s.torus([0.045, 0.93, 0.165], 0.09, 0.022, 0.008, 0, [0.1, 0, -0.25]);
  s.displace(0.004, 24, 77);
  return s;
}

function sculptSkull() {
  const s = new Sculpt();
  s.ell([0, 0.12, -0.012], [0.082, 0.09, 0.1], 0.012);
  s.ell([0, 0.075, 0.045], [0.062, 0.06, 0.055], 0.022);
  s.rbox([0, 0.03, 0.04], [0.048, 0.03, 0.044], 0.018, 0.014);
  for (const x of [-1, 1]) { s.sphere([x * 0.032, 0.095, 0.098], 0.027, 0.006, 1); s.cap([x * 0.056, 0.075, 0.06], [x * 0.07, 0.07, 0.0], 0.016, 0.012, 0.01); }
  s.ell([0, 0.062, 0.108], [0.013, 0.02, 0.02], 0.004, 1);
  s.rbox([0, 0.037, 0.092], [0.045, 0.004, 0.03], 0.002, 0.002, 1);
  for (let i = -3; i <= 3; i++) s.rbox([i * 0.011, 0.037, 0.08 - Math.abs(i) * 0.004], [0.0018, 0.016, 0.014], 0.001, 0.001, 1);
  return s;
}

// cached meshes, near and far
function statueGeo(name) {
  return lib('statue:' + name, () => {
    switch (name) {
      case 'knight0': return sculptKnight(0).mesh([-0.78, -0.02, -0.55], [0.78, 3.06, 0.66], 0.023);
      case 'knight0lo': return sculptKnight(0).mesh([-0.8, -0.05, -0.6], [0.8, 3.12, 0.7], 0.062);
      case 'knight1': return sculptKnight(1).mesh([-0.84, -0.02, -0.55], [0.92, 3.84, 0.62], 0.025);
      case 'knight1lo': return sculptKnight(1).mesh([-0.9, -0.05, -0.6], [0.95, 3.9, 0.66], 0.066);
      case 'headless': return sculptKnight(0).clip((x, y, z) => y - 2.34 - vnoise3(x * 9, z * 9, 1.3) * 0.12).mesh([-0.78, -0.02, -0.55], [0.78, 2.55, 0.66], 0.026);
      case 'headlesslo': return sculptKnight(0).clip((x, y, z) => y - 2.34 - vnoise3(x * 9, z * 9, 1.3) * 0.12).mesh([-0.8, -0.05, -0.6], [0.8, 2.6, 0.7], 0.065);
      case 'mourner': return sculptMourner(1).mesh([-0.66, -0.02, -0.58], [0.66, 2.72, 0.62], 0.024);
      case 'mournerlo': return sculptMourner(1).mesh([-0.68, -0.05, -0.6], [0.68, 2.76, 0.66], 0.06);
      case 'gargoyle0': return sculptGargoyle(0).mesh([-0.55, -0.52, -0.06], [0.55, 0.98, 1.62], 0.021);
      case 'gargoyle1': return sculptGargoyle(1).mesh([-0.55, -0.52, -0.06], [0.55, 0.9, 1.62], 0.021);
      case 'gargoyle0lo': return sculptGargoyle(0).mesh([-0.55, -0.55, -0.1], [0.55, 1.0, 1.66], 0.058);
      case 'gargoyle1lo': return sculptGargoyle(1).mesh([-0.55, -0.55, -0.1], [0.55, 0.95, 1.66], 0.058);
      case 'saintHead': return sculptSaint().clip((x, y, z) => 10.15 + vnoise3(x * 1.4, z * 1.4, 2) * 0.55 - y).clip((x, y, z) => -x - 1.55).mesh([-1.8, 9.4, -1.9], [2.1, 14.0, 1.5], 0.075);
      case 'saintArm': return sculptSaint().clip((x, y, z) => x + 1.55 + vnoise3(y * 1.3, z * 1.3, 5) * 0.4).clip((x, y, z) => 8.2 - y).mesh([-3.3, 8.0, -1.0], [-1.1, 14.0, 1.75], 0.07);
      case 'saintTorso': return sculptSaint().clip((x, y, z) => y - 10.12 - vnoise3(x * 1.4, z * 1.4, 2) * 0.55).clip((x, y, z) => 4.7 + vnoise3(x * 1.1, z * 1.1, 8) * 0.8 - y).clip((x, y, z) => -x - 1.62 - Math.max(0, y - 8.6) * -0.0).mesh([-2.0, 3.9, -2.1], [3.1, 10.9, 2.0], 0.09);
      case 'saintBase': return sculptSaint().clip((x, y, z) => y - 4.55 - vnoise3(x * 1.1, z * 1.1, 8) * 0.8).mesh([-2.8, -0.1, -2.3], [2.8, 5.8, 2.6], 0.095);
      case 'king': return sculptKing().mesh([-6.0, -1.2, -4.2], [6.0, 14.2, 4.6], 0.092, { aoReach: 0.8 });
      case 'slumped': return sculptSlumped().mesh([-0.56, -0.02, -0.06], [0.52, 1.28, 1.56], 0.0145);
      case 'skull': return sculptSkull().mesh([-0.1, -0.01, -0.13], [0.1, 0.23, 0.13], 0.0095);
      case 'skulllo': return sculptSkull().mesh([-0.11, -0.02, -0.14], [0.11, 0.24, 0.14], 0.0158);
      default: throw new Error('unknown statue ' + name);
    }
  });
}
