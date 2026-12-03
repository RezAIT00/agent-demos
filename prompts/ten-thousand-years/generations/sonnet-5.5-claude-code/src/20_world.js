// ------------------------------------------------------------------ river
const RIVER_CTRL = [
  [-640, -20, 38], [-520, -35, 36], [-300, -68, 34], [-140, -92, 30], [-62, -118, 25], [-18, -134, 22],
  [30, -151, 23], [78, -189, 26], [128, -266, 31], [196, -378, 38], [296, -540, 46], [455, -800, 60],
  [700, -1200, 85], [1100, -1900, 120], [1600, -2800, 150], [2000, -3500, 160],
];
const RIVER = (() => {
  const pts = [];
  const cr = (p0, p1, p2, p3, t) => {
    const t2 = t * t, t3 = t2 * t;
    return 0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
  };
  for (let i = 1; i < RIVER_CTRL.length - 2; i++) {
    const a = RIVER_CTRL[i - 1], b = RIVER_CTRL[i], c = RIVER_CTRL[i + 1], d = RIVER_CTRL[i + 2];
    const len = Math.hypot(c[0] - b[0], c[1] - b[1]);
    const n = Math.max(2, Math.ceil(len / 2.0));
    for (let k = 0; k < n; k++) {
      const t = k / n;
      pts.push({ x: cr(a[0], b[0], c[0], d[0], t), z: cr(a[1], b[1], c[1], d[1], t), hw: cr(a[2], b[2], c[2], d[2], t) });
    }
  }
  let s = 0;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i], q = pts[Math.min(i + 1, pts.length - 1)], o = pts[Math.max(i - 1, 0)];
    const tx = q.x - o.x, tz = q.z - o.z, l = Math.hypot(tx, tz) || 1;
    p.tx = tx / l; p.tz = tz / l;
    if (i > 0) s += Math.hypot(p.x - pts[i - 1].x, p.z - pts[i - 1].z);
    p.s = s;
  }
  return pts;
})();
const RIVER_COARSE = 10;
function riverNearest(x, z) {
  let best = 1e18, bi = 0;
  for (let i = 0; i < RIVER.length; i += RIVER_COARSE) {
    const dx = x - RIVER[i].x, dz = z - RIVER[i].z, d = dx * dx + dz * dz;
    if (d < best) { best = d; bi = i; }
  }
  const lo = Math.max(0, bi - RIVER_COARSE), hi = Math.min(RIVER.length - 1, bi + RIVER_COARSE);
  for (let i = lo; i <= hi; i++) {
    const dx = x - RIVER[i].x, dz = z - RIVER[i].z, d = dx * dx + dz * dz;
    if (d < best) { best = d; bi = i; }
  }
  return bi;
}
// side: +1 = near (camera) bank, -1 = far (city) bank.  e = distance outside the water edge
function riverInfo(x, z) {
  const i = riverNearest(x, z);
  const p = RIVER[i];
  const dx = x - p.x, dz = z - p.z;
  const cross = p.tx * dz - p.tz * dx;
  const d = Math.hypot(dx, dz);
  return { d, hw: p.hw, e: d - p.hw, side: cross < 0 ? -1 : 1, i, s: p.s, tx: p.tx, tz: p.tz };
}
// point on a bank edge for a given x (side -1 far, +1 near), offset metres inland
function bankPoint(x, side, off = 0) {
  let bi = 0, bd = 1e9;
  for (let i = 0; i < RIVER.length; i++) {
    const p = RIVER[i];
    const nx = -p.tz * side, nz = p.tx * side;
    const ex = p.x + nx * (p.hw + off);
    const d = Math.abs(ex - x);
    if (d < bd) { bd = d; bi = i; }
  }
  const p = RIVER[bi];
  const nx = -p.tz * side, nz = p.tx * side;
  return { x: p.x + nx * (p.hw + off), z: p.z + nz * (p.hw + off), tx: p.tx, tz: p.tz, nx, nz, i: bi };
}

// ------------------------------------------------------------------ deer / boulder anchors (constant through time)
const DEER_SCALE = 2.65;
const DEER_HEADING = (() => { const x = -0.93, z = -0.37, l = Math.hypot(x, z); return { x: x / l, z: z / l }; })();
const DEER_POS = (() => {
  const b = bankPoint(-26, 1, 0);
  // stand the animal so the muzzle (about 1.45 units ahead) is just over the water
  const mx = b.x - 0.7, mz = b.z - 0.9;
  return { x: mx - DEER_HEADING.x * 0.9 * DEER_SCALE, z: mz - DEER_HEADING.z * 0.9 * DEER_SCALE };
})();
const BOULDER_POS = (() => { const b = bankPoint(-14.5, 1, 0.6); return { x: b.x, z: b.z - 0.2 }; })();
const CAPSTONE_POS = (() => { const b = bankPoint(-6.6, 1, 0.25); return { x: b.x, z: b.z + 0.1 }; })();
const DEER_GROUND = 0.09;

// ------------------------------------------------------------------ terrain height
const gauss2 = (x, z, cx, cz, rx, rz) => Math.exp(-(((x - cx) / rx) ** 2 + ((z - cz) / rz) ** 2));
const CAMHILL = [[-84, 0], [-70, 4.2], [-58, 10], [-46, 15.9], [-37, 17.2], [-22, 21.5], [-8, 28.6], [4, 31.8], [60, 33.5]];
function interpTable(tb, v) {
  if (v <= tb[0][0]) return tb[0][1];
  for (let i = 1; i < tb.length; i++) {
    if (v <= tb[i][0]) {
      const k = (v - tb[i - 1][0]) / (tb[i][0] - tb[i - 1][0]);
      return tb[i - 1][1] + (tb[i][1] - tb[i - 1][1]) * k;
    }
  }
  return tb[tb.length - 1][1];
}
function cameraHill(x, z) {
  if (z < -84) return 0;
  let v = interpTable(CAMHILL, z);
  const left = smooth(8, 25, -(x + 6)), right = smooth(6, 24, x + 4);
  const band = smooth(-68, -50, z) * smooth(-14, -34, z);
  v += (left * 3.0 + right * 3.8) * band;
  v *= 1 - 0.55 * smooth(55, 230, Math.abs(x));
  v += (fbm2(x * 0.11, z * 0.11, 3) - 0.5) * 1.5 * smooth(0, 5, v);
  return v;
}
function farRelief(x, z, e) {
  let v = 0;
  const back = smooth(-540, -950, z);
  if (back > 0) v += back * Math.max(0, ridged2(x * 0.0019 + 3.1, z * 0.0019 + 1.7, 4) * 66 - 14);
  v += 30 * gauss2(x, z, -470, -520, 170, 230);
  v += 34 * gauss2(x, z, 620, -470, 230, 250);
  const flank = smooth(330, 900, Math.abs(x));
  if (flank > 0) v += flank * fbm2(x * 0.0045, z * 0.0045, 4) * 48;
  if (z < -1500) v *= 1 - 0.35 * smooth(-1500, -2800, z);
  return v * smooth(4, 130, e);
}
function terrainHeight(x, z) {
  const r = riverInfo(x, z);
  // small coves and points so the natural bank never reads as a ruled line
  const e = r.e + ((vnoise(x * 0.085 + 4.1, z * 0.085) - 0.5) * 3.6 + (vnoise(x * 0.23, z * 0.23 + 9.0) - 0.5) * 1.4) * (1 - smooth(6, 14, Math.abs(r.e)));
  const n1 = fbm2(x * 0.021 + 11.3, z * 0.021, 4) - 0.5;
  const n2 = fbm2(x * 0.09 + 7, z * 0.09 + 3, 3) - 0.5;
  let land;
  if (r.side < 0) {
    land = 2.35 + smooth(5, 100, e) * 1.5 + n1 * 1.5 + n2 * 0.3;
    land += 19 * gauss2(x, z, -95, -475, 165, 105) + 10 * gauss2(x, z, 62, -452, 78, 72);
    land += farRelief(x, z, e);
  } else {
    land = 1.0 + smooth(3, 30, e) * 0.6 + n1 * 0.8 + n2 * 0.22;
    land += cameraHill(x, z);
    land += farRelief(x, z, e);
  }
  let h;
  if (e >= 0) h = 0.12 + (land - 0.12) * smooth(0, r.side < 0 ? 5.5 : 7.5, e);
  else h = 0.12 - 3.2 * smooth(0, 11, -e) - 0.45 * smooth(0, 1.2, -e);
  // drinking spot: level footing for the hooves, water under the muzzle
  const dx = x - DEER_POS.x, dz = z - DEER_POS.z;
  if (dx * dx + dz * dz < 120) {
    const s = dx * DEER_HEADING.x + dz * DEER_HEADING.z;
    const t = Math.abs(-dx * DEER_HEADING.z + dz * DEER_HEADING.x);
    const w = (1 - smooth(2.6, 5.2, t)) * smooth(-6.5, -3.5, s) * (1 - smooth(6.0, 8.5, s));
    const target = lerp(DEER_GROUND, -0.5, smooth(1.66, 2.04, s));
    h = lerp(h, target, w);
  }
  return h;
}
function terrainNormal(x, z, d = 1.0) {
  const hx = terrainHeight(x + d, z) - terrainHeight(x - d, z);
  const hz = terrainHeight(x, z + d) - terrainHeight(x, z - d);
  return V3(-hx, 2 * d, -hz).normalize();
}

// ------------------------------------------------------------------ land-use masks
const MASK = { x0: -300, x1: 180, z0: -520, z1: -60, n: 1024 };
const mask1 = new Uint8Array(MASK.n * MASK.n * 4); // village path, cobble, asphalt, future path
const mask2 = new Uint8Array(MASK.n * MASK.n * 4); // clear time, urban ground, plaza, field id
const mask3 = new Uint8Array(MASK.n * MASK.n * 4); // field angle, rail, park, soot
const MSX = (MASK.x1 - MASK.x0) / MASK.n, MSZ = (MASK.z1 - MASK.z0) / MASK.n;

function maskPaintBox(buf, ch, minx, maxx, minz, maxz, fn, mode = 'max') {
  const i0 = Math.max(0, Math.floor((minx - MASK.x0) / MSX)), i1 = Math.min(MASK.n - 1, Math.ceil((maxx - MASK.x0) / MSX));
  const j0 = Math.max(0, Math.floor((minz - MASK.z0) / MSZ)), j1 = Math.min(MASK.n - 1, Math.ceil((maxz - MASK.z0) / MSZ));
  for (let j = j0; j <= j1; j++) {
    const z = MASK.z0 + (j + 0.5) * MSZ;
    for (let i = i0; i <= i1; i++) {
      const x = MASK.x0 + (i + 0.5) * MSX;
      const v = fn(x, z);
      if (v === null || v <= 0) continue;
      const k = (j * MASK.n + i) * 4 + ch;
      const q = Math.round(clamp(v) * 255);
      if (mode === 'set') buf[k] = q; else if (q > buf[k]) buf[k] = q;
    }
  }
}
function segDist(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az;
  const t = clamp(((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz || 1));
  return Math.hypot(px - ax - dx * t, pz - az - dz * t);
}
function maskLine(buf, ch, pts, width, value = 1, soft = 0.6) {
  const hw = width / 2;
  for (let s = 0; s < pts.length - 1; s++) {
    const [ax, az] = pts[s], [bx, bz] = pts[s + 1];
    maskPaintBox(buf, ch, Math.min(ax, bx) - hw - 2, Math.max(ax, bx) + hw + 2, Math.min(az, bz) - hw - 2, Math.max(az, bz) + hw + 2,
      (x, z) => value * (1 - smooth(hw - soft, hw + soft, segDist(x, z, ax, az, bx, bz))));
  }
}
function maskEllipse(buf, ch, cx, cz, rx, rz, value = 1, soft = 0.1) {
  maskPaintBox(buf, ch, cx - rx * 1.3, cx + rx * 1.3, cz - rz * 1.3, cz + rz * 1.3,
    (x, z) => value * (1 - smooth(1 - soft, 1 + soft, Math.hypot((x - cx) / rx, (z - cz) / rz))));
}
function maskRect(buf, ch, cx, cz, w, d, ang, value = 1, mode = 'max') {
  const c = Math.cos(ang), s = Math.sin(ang), r = Math.hypot(w, d) / 2 + 1;
  maskPaintBox(buf, ch, cx - r, cx + r, cz - r, cz + r, (x, z) => {
    const dx = x - cx, dz = z - cz;
    const u = dx * c - dz * s, v = dx * s + dz * c;
    return Math.abs(u) <= w / 2 && Math.abs(v) <= d / 2 ? value : 0;
  }, mode);
}
function maskTexture(buf) {
  const t = new THREE.DataTexture(buf, MASK.n, MASK.n, THREE.RGBAFormat, THREE.UnsignedByteType);
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true;
  return t;
}
