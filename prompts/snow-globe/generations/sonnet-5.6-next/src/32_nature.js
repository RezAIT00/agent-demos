// ── evergreen boughs, built needle by needle ─────────────────────────────────
function boughFrond(seed, dense = 1) {
  const r = mulberry32(seed);
  const pos = [], col = [], idx = [];
  const cBase = COL(0x1d4633), cTip = COL(0x5f9060), cMid = COL(0x2d6042);
  const tmp = new THREE.Color();
  const vert = (x, y, z, c) => { pos.push(x, y, z); col.push(c.r, c.g, c.b); return pos.length / 3 - 1; };
  const needle = (bx, by, bz, dx, dy, dz, len, wid, shade) => {
    const dl = Math.hypot(dx, dy, dz); dx /= dl; dy /= dl; dz /= dl;
    let px = -dz, pz = dx; const pl = Math.hypot(px, pz) || 1; px /= pl; pz /= pl;
    tmp.copy(cBase).lerp(cMid, shade);
    const a = vert(bx + px * wid, by, bz + pz * wid, tmp);
    const b = vert(bx - px * wid, by, bz - pz * wid, tmp);
    tmp.copy(cMid).lerp(cTip, clamp(shade * 1.2 - 0.2 + r() * 0.35, 0, 1));
    const c = vert(bx + dx * len, by + dy * len, bz + dz * len, tmp);
    idx.push(a, b, c);
  };
  const sprig = (ox, oy, oz, ang, len, count, shadeBase) => {
    const ca = Math.cos(ang), sa = Math.sin(ang);
    for (let i = 0; i < count; i++) {
      const s = i / count;
      const x = ox + ca * len * s, z = oz + sa * len * s, y = oy - 0.05 * s * len + 0.07 * s * s * len;
      for (const side of [-1, 1]) {
        const aa = ang + side * (0.72 + r() * 0.5);
        needle(x, y, z, Math.cos(aa), -0.12 - r() * 0.45, Math.sin(aa), 0.115 * (1 - 0.35 * s) + r() * 0.035, 0.0125, shadeBase + s * 0.6);
      }
      if (i % 2 === 0) needle(x, y, z, ca * (0.7 + r() * 0.5), 0.35 + r() * 0.5, sa * (0.7 + r() * 0.5), 0.075, 0.0105, shadeBase + s * 0.5);
    }
    for (let k = 0; k < 5; k++) {
      const aa = ang + (k - 2) * 0.35;
      needle(ox + ca * len, oy + 0.02 * len, oz + sa * len, Math.cos(aa), -0.1 + r() * 0.35, Math.sin(aa), 0.1, 0.011, 0.95);
    }
  };
  sprig(0, 0, 0, 0, 1.0, Math.round(26 * dense), 0.15);
  const sub = [[0.2, 1, 0.5], [0.2, -1, 0.48], [0.42, 1, 0.42], [0.42, -1, 0.44], [0.63, 1, 0.3], [0.63, -1, 0.31]];
  for (const [s, side, l] of sub) sprig(s, -0.02, 0, side * (0.62 + r() * 0.25), l * (0.85 + r() * 0.3), Math.round(11 * dense * (l / 0.45)), 0.1);
  // woody twig
  const bark = COL(0x3a2718);
  const t0 = vert(0, 0.012, 0.022, bark), t1 = vert(0, 0.012, -0.022, bark), t2 = vert(0, -0.022, 0, bark), t3 = vert(0.93, 0.0, 0, bark);
  idx.push(t0, t1, t3, t1, t2, t3, t2, t0, t3);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  // lean the shading normals upward so the canopy catches light softly
  const n = g.attributes.normal;
  for (let i = 0; i < n.count; i++) {
    let x = n.getX(i), y = n.getY(i), z = n.getZ(i);
    if (y < 0) { x = -x; y = -y; z = -z; }
    y += 0.9; const l = Math.hypot(x, y, z);
    n.setXYZ(i, x / l, y / l, z / l);
  }
  return g;
}
// snow lying along the top of a bough: a lumpy, tongue-shaped pad
function boughSnow(seed) {
  const g = Gico(1, 3);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const n = 1 + (fbm(x * 2.6 + seed, y * 2.6, z * 2.6 + seed * 0.7, 3) - 0.44) * 0.85;
    const taper = 1 - 0.38 * Math.max(0, x);
    const px = 0.55 + x * 0.36 * n;
    let py = y * 0.078 * n * taper;
    if (py < 0) py *= 0.2;
    py += 0.032 - 0.05 * (px - 0.5) * (px - 0.5) - 0.3 * Math.pow(z * 0.2, 2);
    p.setXYZ(i, px, py, z * 0.21 * n * taper);
  }
  g.computeVertexNormals();
  return g;
}
let BOUGHS = null, BSNOW = null;
function prepareBoughs() {
  BOUGHS = [11, 23, 37, 51].map((s) => boughFrond(s));
  BSNOW = [3, 8, 13, 21, 29].map((s) => boughSnow(s));
}

function addBough(B, M, { snow = true, tint = 1 } = {}) {
  const g = pick(BOUGHS).clone();
  const c = g.attributes.color;
  const k = tint * rr(0.82, 1.18), warm = rr(0.9, 1.12);
  for (let i = 0; i < c.count; i++) c.setXYZ(i, c.getX(i) * k * warm, c.getY(i) * k, c.getZ(i) * k);
  B.add('needles', g, null, M);
  if (snow) B.add('snow', pick(BSNOW).clone(), 0xeaf0ff, mm(M, M4([rr(-0.03, 0.06), 0.004, rr(-0.025, 0.025)], [rr(-0.1, 0.1), rr(-0.16, 0.16), 0], [rr(0.74, 1.0), rr(0.65, 1.1), rr(0.6, 0.95)])));
}

function pineTree(B, x, z, H, R, seed, skirt = 0.17) {
  reseed(seed);
  const y0 = gy(x, z) - 0.012;
  const k = H / 0.4;
  B.add('bark', Gcyl(0.0035, 0.017 * k, H * 0.82, 10, true), 0x4a2f1c, M4([x, y0 + H * 0.41, z]));
  for (let i = 0; i < 4; i++) { const a = rr(0, TAU); B.add('bark', Gcone(0.0055 * k, 0.034 * k, 6), 0x432a19, M4([x + Math.cos(a) * 0.017 * k, y0 + 0.014, z + Math.sin(a) * 0.017 * k], [Math.sin(a) * 1.15, 0, -Math.cos(a) * 1.15])); }
  const tiers = Math.round(8 + H * 15);
  const spacing = (H * 0.75) / tiers;
  for (let i = 0; i < tiers; i++) {
    const u = i / (tiers - 1);
    const y = y0 + H * skirt + u * H * (0.89 - skirt);
    const tr = R * (1 - u * 0.84) * rr(0.9, 1.1) + 0.008;
    const n = Math.max(5, Math.round(5.2 + tr * 40));
    const off = rr(0, TAU);
    for (let j = 0; j < n; j++) {
      const a = off + (j / n) * TAU + rr(-0.24, 0.24);
      const len = tr * rr(0.8, 1.14);
      const droop = lerp(0.46, 0.08, u) + rr(-0.1, 0.12);
      addBough(B, M4([x, y + rr(-spacing * 0.3, spacing * 0.3) + len * 0.1, z], [rr(-0.14, 0.14), a, -droop], [len, len * rr(0.85, 1.15), len * rr(0.85, 1.12)], 'YZX'), { snow: RND() < 0.68, tint: 1.08 });
    }
    if (i % 3 === 1 && u < 0.86) collCone(x, y - tr * 0.2, z, tr * 0.86, 0.006, tr * 0.5 + spacing * 1.6);
  }
  // inner fill so the trunk never shows through
  for (let i = 0; i < 5; i++) {
    const u = i / 5;
    B.add('needles', Gcone(R * 0.3 * (1 - u * 0.78), H * 0.24, 10), 0x142a1d, M4([x, y0 + H * (skirt + 0.09 + u * (0.75 - skirt)), z]));
  }
  const top = y0 + H * 0.9;
  for (let j = 0; j < 6; j++) addBough(B, M4([x, top - 0.004, z], [0, (j / 6) * TAU, rr(0.75, 1.15)], R * 0.22 + 0.012, 'YZX'), { snow: false });
  addBough(B, M4([x, top + 0.006, z], [0, 0.4, 1.52], R * 0.16 + 0.016, 'YZX'), { snow: false });
  B.add('snow', Gblob(0.0042 * k + 0.001, 0.007 * k + 0.002, 0.0042 * k + 0.001, { detail: 2, flat: 0.8, seed }), 0xf5f8ff, M4([x, top + 0.002, z]));
  B.add('snow', Gblob(R * 0.6, 0.016, R * 0.55, { detail: 3, noise: 0.3, flat: 0.15, seed: seed * 1.3 }), 0xf1f5ff, M4([x + rr(-0.01, 0.01), y0 + 0.012, z + rr(-0.01, 0.01)]));
  collCapsule([x, y0, z], [x, y0 + H * 0.7, z], 0.014 * k);
}

// ── the village Christmas tree ───────────────────────────────────────────────
const BULBS = [];   // {p, color, phase, size}
function christmasTree(B) {
  reseed(303);
  const { x, z } = PLACE.xmas;
  const y0 = gy(x, z) - 0.006;
  const H = 0.385, R = 0.118;
  B.add('bark', Gcyl(0.006, 0.014, H * 0.6, 10), 0x4a2f1c, M4([x, y0 + H * 0.3, z]));
  const tiers = 15;
  for (let i = 0; i < tiers; i++) {
    const u = i / (tiers - 1);
    const y = y0 + H * 0.14 + u * H * 0.74;
    const tr = R * (1 - u * 0.86) + 0.006;
    const n = Math.max(6, Math.round(7 + tr * 70));
    const off = rr(0, TAU);
    for (let j = 0; j < n; j++) {
      const len = tr * rr(0.9, 1.08);
      addBough(B, M4([x, y + rr(-0.005, 0.005) + len * 0.1, z], [rr(-0.1, 0.1), off + (j / n) * TAU + rr(-0.14, 0.14), -(lerp(0.44, 0.12, u) + rr(-0.07, 0.07))], [len, len * 1.1, len], 'YZX'), { snow: RND() < 0.14, tint: 1.04 });
    }
  }
  for (let i = 0; i < 5; i++) B.add('needles', Gcone(R * 0.38 * (1 - i * 0.16), H * 0.23, 10), 0x153222, M4([x, y0 + H * (0.24 + i * 0.14), z]));
  for (let j = 0; j < 6; j++) addBough(B, M4([x, y0 + H * 0.885, z], [0, (j / 6) * TAU, 1.0], 0.027, 'YZX'), { snow: false });
  const coneAt = (u, a, push = 1) => {
    const rad = (R * (1 - u * 0.86) + 0.006) * push;
    return V3(x + Math.cos(a) * rad, y0 + H * 0.14 + u * H * 0.74 - rad * 0.13, z + Math.sin(a) * rad);
  };
  // fairy lights spiralling up
  const wire = [];
  const palette = [0xffd9a0, 0xff3b30, 0x3f8cff, 0x46e06a, 0xffb21e, 0xfff2d8, 0xff5fa8];
  const N = 96;
  for (let k = 0; k <= N; k++) {
    const u = 0.015 + (k / N) * 0.935;
    const a = u * TAU * 5.6 + 0.7;
    const p = coneAt(u, a, 1.045);
    p.y += Math.sin(k * 1.9) * 0.0035;
    wire.push(p);
    BULBS.push({ p: p.clone().add(V3(0, -0.0035, 0)), color: COL(palette[(k * 3 + (k >> 3)) % palette.length]), phase: RND() * TAU, rate: rr(1.6, 4.2), size: 0.00385, group: 'xmas' });
  }
  B.add('iron', Gtube(wire, 0.00085, 300, 4), 0x10241a, null);
  // golden bead garland
  for (let k = 0; k <= 210; k++) {
    const u = 0.04 + (k / 210) * 0.86;
    const a = -u * TAU * 3.4 + 2.2;
    const p = coneAt(u, a, 1.02);
    p.y -= Math.abs(Math.sin(a * 2.6)) * 0.009;
    B.add('metal', Gsph(0.0026, 7, 5), 0xf2c14e, M4([p.x, p.y, p.z]));
  }
  const ball = [0xc4121c, 0xd9a520, 0xcfd6e0, 0x1b4fb0, 0xc4121c, 0x9a1550];
  for (let k = 0; k < 46; k++) {
    const u = 0.04 + 0.84 * ((k * 0.618034) % 1);
    const p = coneAt(u, k * 2.39996 + 0.35, 1.0);
    const s = rr(0.0062, 0.0092) * (1 - u * 0.25);
    B.add('bauble', Gsph(s, 16, 12), ball[k % ball.length], M4([p.x, p.y - 0.009, p.z]));
    B.add('metal', Gcyl(s * 0.34, s * 0.34, s * 0.45, 8), 0xe8c060, M4([p.x, p.y - 0.009 + s, p.z]));
    B.add('iron', Gcyl(0.00035, 0.00035, 0.007, 4), 0x806020, M4([p.x, p.y - 0.0055 + s, p.z]));
  }
  PLACE.xmas.star = V3(x, y0 + H * 0.955, z);
  // red felt skirt
  const skirt = Gsurf((u, v, o) => {
    const a = u * TAU, r = lerp(0.016, 0.106 + 0.006 * Math.sin(a * 14), v);
    const px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r;
    o.set(px, lerp(y0 + 0.03, gy(px, pz) + 0.0085, Math.sqrt(v)) + 0.0022 * Math.sin(a * 9) * v, pz);
  }, 96, 6, false);
  paintBy(skirt, (c, px, py, pz) => { const r = Math.hypot(px - x, pz - z); c.set(r > 0.093 ? 0xf2ead8 : 0xa5121a); });
  B.add('cloth2', skirt, null, null);
  // presents
  const gifts = [
    [0.062, 0.062, 0.043, 0.034, 0.038, 0xc01722, 0xf1c65a], [-0.052, 0.078, 0.036, 0.04, 0.034, 0x1d6b43, 0xf4efe2], [0.004, 0.094, 0.048, 0.026, 0.032, 0x1f4a9e, 0xe9e4da],
    [-0.088, 0.028, 0.03, 0.03, 0.03, 0xe8e0cd, 0xb3141d], [0.096, 0.012, 0.034, 0.046, 0.03, 0xd89a1e, 0x8c1018], [-0.018, 0.068, 0.027, 0.022, 0.025, 0x7a2462, 0xf0c24e], [0.04, 0.098, 0.022, 0.019, 0.022, 0x147a78, 0xf6f0e0],
  ];
  for (const [ox, oz, w, h, d, c, rib] of gifts) {
    const px = x + ox, pz = z + oz, base = gy(px, pz) + 0.008;
    const G = M4([px, base + h / 2, pz], [0, rr(-0.6, 0.6), 0]);
    B.add('gloss', Gbox(w, h, d, 0.0028), c, G);
    B.add('gloss', Gbox(w + 0.0024, h * 0.22, d + 0.0024, 0.001), c, mm(G, M4([0, h * 0.4, 0])), 0.2);
    B.add('metal', Gbox(w * 0.16, h + 0.0034, d + 0.0034, 0.0008), rib, G);
    B.add('metal', Gbox(w + 0.0034, h + 0.0032, d * 0.16, 0.0008), rib, G);
    for (const s of [-1, 1]) B.add('metal', Gtorus(w * 0.15, 0.0019, 6, 18), rib, mm(G, M4([s * w * 0.14, h / 2 + w * 0.075, 0], [0, s * 0.35, s * 0.55], [1, 0.7, 1])));
    B.add('metal', Gsph(0.0036, 8, 6), rib, mm(G, M4([0, h / 2 + 0.0035, 0])));
    collBox(G, w / 2, h / 2 + 0.003, d / 2);
  }
  collCone(x, y0 + 0.05, z, R * 0.9, 0.01, H * 0.5);
  collCone(x, y0 + H * 0.42, z, R * 0.56, 0.006, H * 0.5);
  VLIGHTS.xmas = V3(x, y0 + H * 0.34, z + R + 0.03);
}

// ── snow ground ──────────────────────────────────────────────────────────────
function footprintMap() {
  const S = 1536, half = 0.82;
  const c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.fillStyle = '#000'; g.fillRect(0, 0, S, S);
  const X = (x) => ((x + half) / (2 * half)) * S;
  const K = S / (2 * half);
  g.globalCompositeOperation = 'lighten';
  const print = (x, z, ang, len, wid, depth) => {
    g.save(); g.translate(X(x), X(z)); g.rotate(ang); g.scale(len * K, wid * K);
    const gr = g.createRadialGradient(0, 0, 0.35, 0, 0, 1.05);
    const v = Math.round(depth * 255);
    gr.addColorStop(0, `rgb(${v},${v},${v})`); gr.addColorStop(1, '#000');
    g.fillStyle = gr; g.beginPath(); g.arc(0, 0, 1.05, 0, TAU); g.fill(); g.restore();
  };
  const trail = (pts, step, sep, len, wid, depth) => {
    const curve = new THREE.CatmullRomCurve3(pts.map((p) => V3(p[0], 0, p[1])));
    const n = Math.floor(curve.getLength() / step);
    for (let i = 0; i <= n; i++) {
      const p = curve.getPointAt(i / n), t = curve.getTangentAt(i / n), s = i % 2 ? 1 : -1;
      const ang = Math.atan2(t.z, t.x);
      print(p.x - t.z * s * sep, p.z + t.x * s * sep, ang + s * 0.1, len, wid, depth);
      print(p.x - t.z * s * sep - t.x * len * 1.15, p.z + t.x * s * sep - t.z * len * 1.15, ang, len * 0.55, wid * 0.75, depth * 0.85);
    }
  };
  trail([[-0.252, 0.236], [-0.208, 0.30], [-0.158, 0.36], [-0.152, 0.40]], 0.027, 0.011, 0.0122, 0.0078, 1);
  trail([[-0.152, 0.537], [-0.11, 0.578], [-0.02, 0.575], [0.085, 0.54]], 0.027, 0.011, 0.0122, 0.0078, 1);
  trail([[-0.21, 0.295], [-0.11, 0.318], [-0.058, 0.292]], 0.025, 0.01, 0.01, 0.0065, 0.9);
  trail([[-0.20, 0.25], [-0.29, 0.335], [-0.37, 0.34]], 0.025, 0.01, 0.01, 0.0065, 0.9);
  trail([[0.55, 0.33], [0.52, 0.255], [0.535, 0.2]], 0.019, 0.011, 0.0058, 0.0052, 0.95);
  trail([[-0.62, 0.31], [-0.545, 0.275], [-0.515, 0.21]], 0.017, 0.0055, 0.0048, 0.004, 0.8);
  trail([[0.07, -0.13], [0.07, -0.02], [-0.01, 0.1], [-0.07, 0.22]], 0.026, 0.01, 0.0095, 0.0062, 0.85);
  
  // sled runners behind the child
  g.lineCap = 'round';
  for (const off of [-0.0145, 0.0145]) {
    for (const [lw, v] of [[0.012, 80], [0.0068, 165], [0.0036, 250]]) {
      g.strokeStyle = `rgb(${v},${v},${v})`; g.lineWidth = lw * K;
      g.beginPath(); g.moveTo(X(0.235), X(0.536 + off));
      g.bezierCurveTo(X(0.32), X(0.535 + off), X(0.36), X(0.51 + off), X(0.405), X(0.478 + off));
      g.bezierCurveTo(X(0.45), X(0.446 + off), X(0.51), X(0.43 + off), X(0.59), X(0.40 + off));
      g.stroke();
    }
  }
  trail([[0.235, 0.537], [0.33, 0.532], [0.40, 0.486], [0.48, 0.44], [0.59, 0.40]], 0.024, 0.0085, 0.0095, 0.0062, 0.85);
  const data = g.getImageData(0, 0, S, S).data;
  return (x, z) => {
    const u = ((x + half) / (2 * half)) * S - 0.5, v = ((z + half) / (2 * half)) * S - 0.5;
    const i = Math.floor(u), j = Math.floor(v);
    if (i < 0 || j < 0 || i >= S - 1 || j >= S - 1) return 0;
    const fx = u - i, fz = v - j;
    const s = (a, b) => data[(b * S + a) * 4];
    return lerp(lerp(s(i, j), s(i + 1, j), fx), lerp(s(i, j + 1), s(i + 1, j + 1), fx), fz) / 255;
  };
}

let FOOTPRINTS = null;
function buildGround(B) {
  reseed(404);
  const fp = (FOOTPRINTS = footprintMap());
  const NR = 270, NA = 780, RMAX = 0.872;
  const pos = new Float32Array((NR + 1) * (NA + 1) * 3), col = new Float32Array((NR + 1) * (NA + 1) * 3);
  const white = COL(0xeef3fd), shade = COL(0x9db4da), iceBed = COL(0x6e97b8), earth = COL(0xc9d6ec);
  const tmp = new THREE.Color();
  let v = 0;
  for (let j = 0; j <= NR; j++) for (let i = 0; i <= NA; i++) {
    const a = (i / NA) * TAU, rr_ = (j / NR);
    let rad = rr_ * RMAX;
    let x = Math.cos(a) * rad, z = Math.sin(a) * rad;
    let y = groundH(x, z);
    // keep inside the water sphere; wrap the rim down along the glass
    const lim = Math.sqrt(Math.max(0, 0.9515 ** 2 - y * y));
    if (rad > lim) {
      const over = rad - lim;
      y = y - over * 1.5;
      rad = Math.sqrt(Math.max(0, 0.9515 ** 2 - y * y));
      x = Math.cos(a) * rad; z = Math.sin(a) * rad;
    }
    if (y < -0.5) {
      // soft folds where the banked snow meets the collar
      const fold = (fbm(a * 9.0, y * 26.0, 1.7, 3) - 0.45) * 0.03 * sstep(-0.5, -0.54, y);
      const k = (rad - Math.max(0, fold + 0.006)) / rad; x *= k; z *= k; rad *= k;
    }
    const f = rad < 0.74 ? fp(x, z) : 0;
    y -= f * 0.0095;
    y += (vnoise(x * 62, 1.3, z * 62) - 0.5) * 0.0026;
    pos[v] = x; pos[v + 1] = y; pos[v + 2] = z;
    tmp.copy(white).lerp(shade, clamp(f * 1.5, 0, 1));
    const sd = distPoly(STREAM, x, z);
    if (sd < 0.036) tmp.lerp(iceBed, sstep(0.036, 0.022, sd) * 0.8);
    if (pondDist(x, z) < 1.05) tmp.lerp(iceBed, sstep(1.05, 0.94, pondDist(x, z)));
    if (y < -0.49) tmp.lerp(white, sstep(-0.49, -0.56, y));
    col[v] = tmp.r; col[v + 1] = tmp.g; col[v + 2] = tmp.b;
    v += 3;
  }
  const idx = [];
  const row = NA + 1;
  for (let j = 0; j < NR; j++) for (let i = 0; i < NA; i++) {
    const a = j * row + i, b = a + 1, c = a + row, d = c + 1;
    idx.push(a, b, c, b, d, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  // weld normals along the seam
  const n = g.attributes.normal;
  for (let j = 0; j <= NR; j++) {
    const a = j * row, b = a + NA;
    const nx = n.getX(a) + n.getX(b), ny = n.getY(a) + n.getY(b), nz = n.getZ(a) + n.getZ(b), l = Math.hypot(nx, ny, nz) || 1;
    n.setXYZ(a, nx / l, ny / l, nz / l); n.setXYZ(b, nx / l, ny / l, nz / l);
  }
  B.add('ground', g, null, null);
}

// ── frozen pond and stream ───────────────────────────────────────────────────
function iceTexture() {
  const rnd = mulberry32(91);
  return canvasTex(1024, 1024, (g) => {
    const gr = g.createRadialGradient(512, 512, 40, 512, 512, 540);
    gr.addColorStop(0, '#1e4a68'); gr.addColorStop(0.55, '#34688a'); gr.addColorStop(0.82, '#79a8c4'); gr.addColorStop(1, '#d8ecf8');
    g.fillStyle = gr; g.fillRect(0, 0, 1024, 1024);
    for (let i = 0; i < 160; i++) {
      const x = rnd() * 1024, y = rnd() * 1024, r = 20 + rnd() * 90;
      const c = g.createRadialGradient(x, y, 0, x, y, r);
      c.addColorStop(0, `rgba(${rnd() > 0.5 ? '190,225,245' : '12,40,62'},0.13)`); c.addColorStop(1, 'rgba(120,170,200,0)');
      g.fillStyle = c; g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    // blade scratches
    g.lineCap = 'round';
    for (let i = 0; i < 150; i++) {
      g.strokeStyle = `rgba(225,244,255,${0.07 + rnd() * 0.28})`; g.lineWidth = 0.7 + rnd() * 1.8;
      const x = 150 + rnd() * 720, y = 150 + rnd() * 720, r = 50 + rnd() * 280, a = rnd() * TAU;
      g.beginPath(); g.arc(x, y, r, a, a + 0.25 + rnd() * 0.9); g.stroke();
    }
    // the figure-eight grooves the skaters have carved
    for (let k = 0; k < 7; k++) {
      g.strokeStyle = `rgba(235,248,255,${0.18 + rnd() * 0.2})`; g.lineWidth = 1.6;
      g.beginPath();
      const j = (rnd() - 0.5) * 22, s = 0.93 + rnd() * 0.14;
      for (let i = 0; i <= 200; i++) {
        const a = (i / 200) * TAU;
        const x = 512 + (Math.sin(a) * 0.135 * s / (POND.rx * 2.2)) * 1024 + j * 0.4, y = 512 + (Math.sin(2 * a) * 0.5 * 0.125 * s / (POND.rz * 2.2)) * 1024 + j;
        if (i) g.lineTo(x, y); else g.moveTo(x, y);
      }
      g.stroke();
    }
    // cracks
    for (let i = 0; i < 7; i++) {
      let x = 200 + rnd() * 620, y = 200 + rnd() * 620, a = rnd() * TAU;
      g.strokeStyle = 'rgba(210,236,252,0.22)'; g.lineWidth = 1;
      g.beginPath(); g.moveTo(x, y);
      for (let k = 0; k < 11; k++) { a += (rnd() - 0.5) * 1.1; x += Math.cos(a) * 16; y += Math.sin(a) * 16; g.lineTo(x, y); }
      g.stroke();
    }
    // warm glints of the tree and lamp lights on the glossy ice
    g.globalCompositeOperation = 'lighter';
    for (const [x, y, col, w, h] of [[660, 250, '255,170,80', 46, 190], [235, 235, '255,190,100', 40, 170], [610, 230, '255,60,40', 14, 90], [720, 280, '60,140,255', 12, 80]]) {
      g.save(); g.translate(x, y); g.scale(w / 100, h / 100);
      const c = g.createRadialGradient(0, 0, 0, 0, 0, 100); c.addColorStop(0, `rgba(${col},0.4)`); c.addColorStop(1, `rgba(${col},0)`);
      g.fillStyle = c; g.fillRect(-100, -100, 200, 200); g.restore();
    }
  });
}

function buildPondAndStream(B) {
  reseed(505);
  const pond = Gsurf((u, v, o) => {
    const a = u * TAU;
    const wob = 1 + 0.055 * Math.sin(a * 3 + 1.2) + 0.035 * Math.sin(a * 5 + 4.0);
    const r = v * wob * 1.075;
    o.set(POND.x + Math.cos(a) * r * POND.rx, POND.y - 0.0012 * v * v, POND.z + Math.sin(a) * r * POND.rz);
  }, 96, 20, false);
  const p = pond.attributes.position, uv = pond.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, 0.5 + (p.getX(i) - POND.x) / (POND.rx * 2.2), 0.5 - (p.getZ(i) - POND.z) / (POND.rz * 2.2));
  B.add('ice', pond, 0xffffff, null);
  // stream ribbon
  const curve = new THREE.CatmullRomCurve3(STREAM.map((s) => V3(s[0], 0, s[1])));
  const str = Gsurf((u, v, o) => {
    const c = curve.getPointAt(u), t = curve.getTangentAt(u);
    const w = 0.028 + 0.006 * vnoise(u * 14, 0.5, 0.5);
    const s = (v - 0.5) * 2;
    const x = c.x - t.z * s * w, z = c.z + t.x * s * w;
    const lim = Math.sqrt(Math.max(0, 0.9515 ** 2 - 0.49 * 0.49));
    const rad = Math.hypot(x, z), k = rad > lim ? lim / rad : 1;
    const bed = gy(c.x * k, c.z * k);
    o.set(x * k, bed + 0.0085 - 0.0015 * s * s, z * k);
  }, 120, 8, false);
  const sp = str.attributes.position, suv = str.attributes.uv;
  for (let i = 0; i < sp.count; i++) suv.setXY(i, 0.38 + suv.getY(i) * 0.24, 0.1 + suv.getX(i) * 0.8);
  B.add('ice', str, 0xe8f4ff, null);
  // banks: stones with snow caps
  const stoneC = [0x6d737c, 0x7d8088, 0x5e6570, 0x877f74];
  const stone = (x, z, s) => {
    const y = gy(x, z);
    B.add('stone', Gblob(s, s * 0.62, s * rr(0.75, 1.1), { detail: 2, noise: 0.28, freq: 1.6, flat: 0.6, seed: x * 91 + z * 57 }), pick(stoneC), M4([x, y + s * 0.2, z], [0, rr(0, TAU), 0]), 0.14);
    if (RND() < 0.72) B.add('snow', Gblob(s * 0.84, s * 0.34, s * 0.76, { detail: 2, noise: 0.2, flat: 0.15, seed: x * 33 }), 0xf3f7ff, M4([x, y + s * 0.7, z], [0, rr(0, TAU), 0]));
  };
  for (let i = 0; i < 46; i++) {
    const a = (i / 46) * TAU + rr(-0.05, 0.05);
    const wob = 1 + 0.055 * Math.sin(a * 3 + 1.2) + 0.035 * Math.sin(a * 5 + 4.0);
    if (Math.cos(a) < -0.92 && Math.sin(a) > -0.1 && Math.sin(a) < 0.4) continue;
    if (RND() < 0.2) continue;
    stone(POND.x + Math.cos(a) * POND.rx * wob * 1.1, POND.z + Math.sin(a) * POND.rz * wob * 1.11, rr(0.007, 0.0165));
  }
  for (let i = 0; i < 52; i++) {
    const u = (i + rr(0, 0.8)) / 52;
    const c = curve.getPointAt(Math.min(u, 1)), t = curve.getTangentAt(Math.min(u, 1));
    const s = i % 2 ? 1 : -1;
    const x = c.x - t.z * s * 0.039, z = c.z + t.x * s * 0.039;
    if (Math.abs(x - PLACE.bridge.x) < 0.062 || pondDist(x, z) < 1.12 || Math.abs(Math.hypot(x, z) - TRACK_R) < 0.036 || Math.hypot(x, z) > 0.75) continue;
    stone(x, z, rr(0.0055, 0.012));
  }
}

// ── bushes, rocks, grass tufts ───────────────────────────────────────────────
function shrub(B, x, z, s, berries) {
  const y = gy(x, z);
  const greens = [0x1d4030, 0x24503a, 0x15321f, 0x2f5a34];
  for (let i = 0; i < 110; i++) {
    const a = rr(0, TAU), e = Math.acos(rr(0.05, 1));
    const rad = s * rr(0.7, 1.02);
    const px = x + Math.cos(a) * Math.sin(e) * rad, py = y + Math.cos(e) * rad * 0.82, pz = z + Math.sin(a) * Math.sin(e) * rad;
    B.add('needles', Gsph(1, 6, 4), pick(greens), M4([px, py, pz], [rr(-1, 1), rr(0, TAU), rr(-1, 1)], [s * 0.2, s * 0.045, s * 0.12]), 0.15);
  }
  if (berries) for (let i = 0; i < 22; i++) {
    const a = rr(0, TAU), e = rr(0.35, 1.35);
    B.add('gloss', Gsph(0.0029, 8, 6), 0xc8141c, M4([x + Math.cos(a) * Math.sin(e) * s * 1.02, y + Math.cos(e) * s * 0.86, z + Math.sin(a) * Math.sin(e) * s * 1.02]));
  }
  for (let i = 0; i < 5; i++) B.add('snow', Gblob(s * rr(0.3, 0.55), s * 0.17, s * rr(0.3, 0.5), { detail: 2, noise: 0.3, flat: 0.2, seed: i + x * 77 }), 0xf3f7ff, M4([x + rr(-0.45, 0.45) * s, y + s * rr(0.7, 0.9), z + rr(-0.45, 0.45) * s]));
  collSphere(x, y + s * 0.32, z, s * 0.85);
}
function buildScatter(B) {
  reseed(606);
  shrub(B, -0.435, 0.145, 0.026, true);
  shrub(B, 0.215, -0.105, 0.023, true);
  shrub(B, 0.445, -0.075, 0.03, false);
  shrub(B, -0.385, -0.33, 0.033, false);
  shrub(B, 0.285, -0.375, 0.025, true);
  shrub(B, 0.47, 0.115, 0.02, false);
  shrub(B, -0.56, -0.13, 0.028, true);
  shrub(B, -0.3, 0.57, 0.017, true);
  // dry grass poking through the snow
  const spots = [[-0.56, 0.31], [-0.33, 0.43], [0.02, 0.525], [0.43, 0.47], [0.49, 0.27], [-0.58, -0.07], [0.31, -0.2], [-0.29, 0.58], [0.22, 0.55], [0.58, 0.09], [-0.35, -0.2], [0.02, 0.2], [0.44, 0.21], [-0.52, 0.39], [-0.12, 0.36], [0.55, -0.21]];
  for (const [x, z] of spots) {
    const y = gy(x, z);
    for (let i = 0; i < 15; i++) {
      const dx = rr(-0.012, 0.012), dz = rr(-0.012, 0.012);
      B.add('matte', Gcone(0.00105, rr(0.012, 0.027), 4), pick([0xa08a52, 0x8a743f, 0xb9a46c]), M4([x + dx, y + 0.008, z + dz], [dz * 40 + rr(-0.25, 0.25), 0, -dx * 40 + rr(-0.25, 0.25)]), 0.15);
    }
  }
  // the outer ring: deep wind-banked drifts against the glass
  for (let i = 0; i < 120; i++) {
    const a = (i / 120) * TAU + rr(-0.03, 0.03), r = rr(0.722, 0.775);
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    B.add('snow', Gblob(rr(0.03, 0.065), rr(0.009, 0.022), rr(0.02, 0.036), { detail: 3, noise: 0.3, flat: 0.15, seed: i * 1.7 }), 0xeef3ff, M4([x, gy(x, z) - 0.002, z], [0, -a + PI / 2, 0]));
  }
  for (let i = 0; i < 96; i++) {
    const a = (i / 96) * TAU + rr(-0.04, 0.04), r = rr(0.815, 0.84);
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    const y = gy(x, z) - rr(0.004, 0.03);
    const rad = Math.min(r, Math.sqrt(Math.max(0, 0.926 ** 2 - y * y)));
    B.add('snow', Gblob(rr(0.03, 0.056), rr(0.012, 0.026), rr(0.012, 0.022), { detail: 3, noise: 0.34, flat: 0.5, seed: i * 2.9 }), 0xdfe8fb, M4([Math.cos(a) * rad, y, Math.sin(a) * rad], [0, -a + PI / 2, rr(-0.2, 0.2)]));
  }
  // snow-covered rocks and little drifts
  for (let i = 0; i < 90; i++) {
    const a = rr(0, TAU), r = Math.sqrt(RND()) * 0.745;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (pondDist(x, z) < 1.3 || distPoly(STREAM, x, z) < 0.06 || Math.abs(r - TRACK_R) < 0.05 || Math.abs(x - 0.2) < 0.16 && Math.abs(z - 0.565) < 0.05) continue;
    B.add('snow', Gblob(rr(0.014, 0.05), rr(0.004, 0.011), rr(0.012, 0.038), { detail: 3, noise: 0.28, flat: 0.1, seed: i * 3.1 }), 0xf0f4ff, M4([x, gy(x, z) - 0.0012, z], [0, rr(0, TAU), 0]));
  }
  for (const [x, z, s] of [[0.6, 0.27, 0.025], [-0.62, 0.17, 0.021], [0.27, -0.58, 0.026], [-0.1, -0.6, 0.02], [0.57, -0.38, 0.028]]) {
    const y = gy(x, z);
    B.add('stone', Gblob(s, s * 0.75, s * 0.85, { detail: 3, noise: 0.35, freq: 1.4, flat: 0.5, seed: x * 11 }), 0x686d78, M4([x, y + s * 0.3, z]));
    B.add('snow', Gblob(s * 0.86, s * 0.36, s * 0.74, { detail: 3, noise: 0.25, flat: 0.2, seed: z * 17 }), 0xf3f7ff, M4([x, y + s * 0.92, z]));
    collSphere(x, y + s * 0.4, z, s);
  }
}
