// ---------------------------------------------------------------- furnishings
const PAL = {
  lime: '#f2e8d6', limeWarm: '#efdfc4', limeRose: '#ead0bb', ochre: '#d9a86a',
  terra: '#b4673f', terraDeep: '#9a4c2e', stone: '#c9b795', stoneDark: '#9d8a6c',
  blue: '#2f6fa8', blueDeep: '#245887', teal: '#2f7f7c',
  wood: '#6e4526', woodDark: '#48291a', woodPale: '#a2784c', brass: '#d6a753', iron: '#2a2724',
  cream: '#e8dcc0', rugRed: '#8e2a22', rugTeal: '#1f5c58', rugOchre: '#a8641f',
};

function pot(g, x, y, z, r = 0.22, h = 0.34, color = PAL.terra, soil = true) {
  g.mat(MAT.CLAY, color, 0.82);
  g.lathe([[0.001, 0], [r * 0.68, 0], [r * 0.72, h * 0.06], [r * 0.9, h * 0.55], [r, h * 0.82], [r * 0.98, h * 0.86],
    [r * 1.12, h * 0.9], [r * 1.12, h], [r * 0.96, h * 1.01], [r * 0.9, h * 0.9]], 20, x, y, z);
  if (soil) { g.mat(MAT.SOIL, '#3a2618'); g.lathe([[r * 0.91, h * 0.9], [r * 0.5, h * 0.93], [0.001, h * 0.94]], 14, x, y, z); }
}
function urn(g, x, y, z, s = 1, color = PAL.terraDeep) {
  g.mat(MAT.CLAY, color, 0.7);
  g.lathe([[0.001, 0], [0.12 * s, 0], [0.1 * s, 0.04 * s], [0.21 * s, 0.2 * s], [0.25 * s, 0.36 * s], [0.2 * s, 0.52 * s],
    [0.085 * s, 0.62 * s], [0.08 * s, 0.68 * s], [0.12 * s, 0.72 * s], [0.1 * s, 0.73 * s], [0.065 * s, 0.69 * s]], 18, x, y, z);
}
function bowl(g, x, y, z, r, color, id = MAT.CLAY, rough = 0.3) {
  g.mat(id, color, rough);
  g.lathe([[0.001, 0], [r * 0.45, 0], [r * 0.85, r * 0.22], [r, r * 0.48], [r * 0.94, r * 0.49], [r * 0.8, r * 0.25], [0.001, r * 0.1]], 18, x, y, z);
}
function brassLamp(cell, g, x, y, z, s = 1, power = 0.55) {
  g.mat(MAT.BRASS, PAL.brass, 0.35);
  g.lathe([[0.001, 0], [0.11 * s, 0], [0.11 * s, 0.015 * s], [0.05 * s, 0.035 * s], [0.025 * s, 0.07 * s], [0.045 * s, 0.13 * s],
    [0.014 * s, 0.19 * s], [0.012 * s, 0.36 * s], [0.001, 0.36 * s]], 14, x, y, z);
  g.mat(MAT.EMIT, '#ffb45e', 0.9, 1.7);
  g.lathe([[0.165 * s, 0.31 * s], [0.105 * s, 0.49 * s]], 20, x, y, z);
  g.mat(MAT.EMIT, '#ffe2b0', 0.9, 3.2);
  g.ellipsoid(x, y + 0.37 * s, z, 0.035 * s, 0.05 * s, 0.035 * s, 10, 6);
  g.mat(MAT.BRASS, PAL.brass, 0.35);
  g.lathe([[0.17 * s, 0.305 * s], [0.172 * s, 0.318 * s]], 20, x, y, z);
  g.lathe([[0.11 * s, 0.485 * s], [0.108 * s, 0.5 * s], [0.02 * s, 0.505 * s]], 20, x, y, z);
  const p = V3(x, y + 0.36 * s, z).applyMatrix4(g.m);
  cell.lamps.push({ p, color: '#ffb266', power: power * s, radius: 0.07 });
}
function lantern(cell, g, x, y, z, s = 1, power = 0.4, chain = 0.6) {
  g.mat(MAT.IRON, PAL.iron, 0.5);
  g.tube([V3(x, y + 0.24 * s, z), V3(x, y + 0.24 * s + chain, z)], 0.008, 5);
  g.mat(MAT.BRASS, PAL.brass, 0.4);
  g.lathe([[0.001, -0.25 * s], [0.03 * s, -0.22 * s], [0.015 * s, -0.19 * s], [0.095 * s, -0.15 * s], [0.1 * s, -0.13 * s]], 8, x, y, z);
  g.lathe([[0.1 * s, 0.11 * s], [0.115 * s, 0.13 * s], [0.04 * s, 0.2 * s], [0.012 * s, 0.25 * s]], 8, x, y, z);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    g.tube([V3(x + Math.cos(a) * 0.092 * s, y - 0.14 * s, z + Math.sin(a) * 0.092 * s),
      V3(x + Math.cos(a) * 0.125 * s, y - 0.01 * s, z + Math.sin(a) * 0.125 * s),
      V3(x + Math.cos(a) * 0.092 * s, y + 0.12 * s, z + Math.sin(a) * 0.092 * s)], 0.007 * s, 4, false);
  }
  g.mat(MAT.EMIT, '#ffa74a', 0.9, 2.2);
  g.lathe([[0.085 * s, -0.135 * s], [0.115 * s, -0.01 * s], [0.085 * s, 0.115 * s]], 8, x, y, z);
  cell.lamps.push({ p: V3(x, y, z).applyMatrix4(g.m), color: '#ffa552', power, radius: 0.12 });
}
const BOOK_COLS = ['#6d2a20', '#274c3d', '#233a5c', '#8a5a24', '#4b2f1e', '#a88b5c', '#5e1f2c', '#2e5a63', '#7a6a4a', '#c2ab84', '#39312a', '#93452a'];
function book(g, r, x, y, z, th, h, d, yaw = 0, lean = 0, color = null) {
  const m = M4().compose(V3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, yaw, lean)), V3(1, 1, 1));
  g.push(m);
  const col = color || r.pick(BOOK_COLS);
  g.mat(MAT.BOOK, col, 0.65, r());
  // spine (+z) carries the decorated uv
  g.surface(3, 1, (s, t) => {
    const a = (s - 0.5) * 1.5;
    return { p: V3(Math.sin(a) / Math.sin(0.75) * th / 2, t * h, d / 2 + (Math.cos(a) - Math.cos(0.75)) * th * 0.25), n: V3(Math.sin(a), 0, Math.cos(a)), u: s, v: t };
  });
  g.mat(MAT.PLAIN, col, 0.7);
  g.box(-th / 2, 0, -d / 2, th / 2, h, d / 2, 1, 'Zy');
  g.mat(MAT.PLAIN, PAL.cream, 0.9);
  g.box(-th / 2 + 0.006, h - 0.008, -d / 2 - 0.004, th / 2 - 0.006, h + 0.001, d / 2 - 0.012, 1, 'y');
  g.pop();
}
function bookStack(g, r, x, y, z, n, yaw = 0) {
  let h = y;
  for (let i = 0; i < n; i++) {
    const th = r.range(0.028, 0.055), len = r.range(0.17, 0.26), d = r.range(0.12, 0.18);
    const m = M4().compose(V3(x + r.range(-0.015, 0.015), h + th / 2, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, yaw + r.range(-0.3, 0.3), Math.PI / 2)), V3(1, 1, 1));
    g.within(m, () => book(g, r, 0, -len / 2, 0, th, len, d));
    h += th + 0.002;
  }
}
// Bookcase standing on the floor, front toward +z, width centred on x=0.
function bookcase(g, r, w, h, d, rows, opts = {}) {
  g.mat(MAT.WOOD, opts.wood || PAL.woodDark, 0.6);
  g.rbox(-w / 2 - 0.03, h / 2, 0, 0.06, h, d, 0.012);
  g.rbox(w / 2 + 0.03, h / 2, 0, 0.06, h, d, 0.012);
  g.rbox(0, h + 0.035, 0.015, w + 0.16, 0.07, d + 0.05, 0.015);
  g.box(-w / 2, 0, -d / 2, w / 2, h, -d / 2 + 0.02, 0.4, 'z');
  const rowH = h / rows;
  for (let i = 0; i < rows; i++) {
    const y = i * rowH + 0.03;
    g.mat(MAT.WOOD, opts.wood || PAL.woodDark, 0.6);
    g.rbox(0, y - 0.02, 0.005, w, 0.035, d - 0.01, 0.006);
    let x = -w / 2 + 0.03;
    while (x < w / 2 - 0.06) {
      const roll = r();
      if (roll < 0.07) {
        const kind = r.int(0, 2);
        if (kind === 0) urn(g, x + 0.1, y, 0, r.range(0.3, 0.42), r.pick(['#2f6fa8', '#b4673f', '#e0d3b4']));
        else if (kind === 1) { g.mat(MAT.BRASS, PAL.brass, 0.3); g.ellipsoid(x + 0.1, y + 0.13, 0, 0.075, 0.075, 0.075); g.cyl(x + 0.1, y, 0, 0.045, 0.055, 10); }
        else bookStack(g, r, x + 0.12, y, 0.01, r.int(2, 5));
        x += 0.24;
        continue;
      }
      if (roll < 0.1) { x += r.range(0.05, 0.14); continue; }
      const th = r.range(0.022, 0.058), bh = Math.min(rowH - 0.07, r.range(0.19, 0.31)), bd = r.range(0.14, d - 0.07);
      const lean = roll > 0.95 ? 0.16 : 0;
      book(g, r, x + th / 2 + (lean ? 0.03 : 0), y, d / 2 - bd / 2 - r.range(0.015, 0.05), th, bh, bd, 0, lean);
      x += th + 0.003 + (lean ? 0.07 : 0);
    }
  }
}
function table(g, x, y, z, w, d, h, wood = PAL.wood, yaw = 0) {
  g.at(x, y, z, yaw, () => {
    g.mat(MAT.WOOD, wood, 0.45);
    g.rbox(0, h - 0.03, 0, w, 0.055, d, 0.012);
    g.rbox(0, h - 0.095, d / 2 - 0.07, w - 0.14, 0.075, 0.025, 0.006);
    g.rbox(0, h - 0.095, -d / 2 + 0.07, w - 0.14, 0.075, 0.025, 0.006);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      g.lathe([[0.022, 0], [0.032, 0.05], [0.022, h * 0.35], [0.042, h * 0.52], [0.024, h * 0.62], [0.038, h - 0.14], [0.038, h - 0.05]], 10, sx * (w / 2 - 0.08), 0, sz * (d / 2 - 0.08));
    }
  });
}
function chair(g, x, y, z, yaw = 0, wood = PAL.wood, seatCol = '#b0874e') {
  g.at(x, y, z, yaw, () => {
    g.mat(MAT.WOOD, wood, 0.55);
    for (const sx of [-1, 1]) {
      g.tube([V3(sx * 0.2, 0, 0.19), V3(sx * 0.19, 0.45, 0.18)], 0.022, 8);
      g.tube([V3(sx * 0.2, 0, -0.2), V3(sx * 0.18, 0.46, -0.19), V3(sx * 0.19, 0.95, -0.25)], 0.023, 8);
      g.tube([V3(sx * 0.2, 0.16, 0.18), V3(sx * 0.2, 0.16, -0.19)], 0.012, 6);
    }
    for (const yy of [0.74, 0.9]) g.rbox(0, yy, -0.232 - (yy - 0.74) * 0.1, 0.38, 0.075, 0.022, 0.008);
    g.mat(MAT.FABRIC, seatCol, 0.95);
    g.rbox(0, 0.465, 0, 0.44, 0.055, 0.43, 0.025);
  });
}
function armchair(g, x, y, z, yaw, color) {
  g.at(x, y, z, yaw, () => {
    g.mat(MAT.FABRIC, color, 0.96);
    g.rbox(0, 0.3, 0.02, 0.82, 0.26, 0.74, 0.07);
    g.rbox(0, 0.47, 0.07, 0.56, 0.13, 0.62, 0.062);
    g.push(M4().compose(V3(0, 0.72, -0.29), new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.17, 0, 0)), V3(1, 1, 1)));
    g.rbox(0, 0, 0, 0.8, 0.66, 0.2, 0.095); g.pop();
    for (const sx of [-1, 1]) g.rbox(sx * 0.39, 0.52, 0.04, 0.17, 0.24, 0.7, 0.083);
    g.mat(MAT.WOOD, PAL.woodDark, 0.5);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.cyl(sx * 0.33, 0, sz * 0.29, 0.022, 0.18, 8, true, 0.034);
  });
}
function cushion(g, x, y, z, w, d, color, yaw = 0, tilt = 0, stripes = 0) {
  g.mat(MAT.FABRIC, color, 0.97, stripes);
  g.push(M4().compose(V3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(tilt, yaw, 0, 'YXZ')), V3(1, 1, 1)));
  g.rbox(0, 0, 0, w, 0.12, d, 0.058, 0.12);
  g.pop();
}
function bench(g, x, y, z, yaw, w = 1.5) {
  g.at(x, y, z, yaw, () => {
    g.mat(MAT.PAINT, PAL.blueDeep, 0.6);
    for (const sx of [-1, 1]) { g.rbox(sx * (w / 2 - 0.08), 0.22, 0, 0.07, 0.44, 0.44, 0.015); g.rbox(sx * (w / 2 - 0.08), 0.65, -0.19, 0.055, 0.46, 0.05, 0.012); }
    for (let i = 0; i < 4; i++) g.rbox(0, 0.455, -0.17 + i * 0.115, w, 0.03, 0.095, 0.008);
    for (let i = 0; i < 3; i++) g.rbox(0, 0.62 + i * 0.12, -0.215, w, 0.075, 0.025, 0.008);
    cushion(g, -w * 0.28, 0.65, -0.12, 0.38, 0.36, '#c4742e', 0.15, 1.25, 1);
    cushion(g, w * 0.22, 0.53, 0.02, 0.46, 0.38, '#e5d5b2', -0.1);
  });
}
// Louvred shutter hinged at its left edge (local x = 0), hanging in the XY plane.
function shutter(g, w, h, color = PAL.blue) {
  g.mat(MAT.PAINT, color, 0.55);
  const f = 0.055;
  g.rbox(f / 2, h / 2, 0, f, h, 0.045, 0.008); g.rbox(w - f / 2, h / 2, 0, f, h, 0.045, 0.008);
  for (const y of [f / 2, h / 2, h - f / 2]) g.rbox(w / 2, y, 0, w - f * 1.4, f, 0.04, 0.008);
  const n = Math.floor((h - f * 2) / 0.07);
  for (let i = 0; i < n; i++) {
    const y = f + 0.045 + i * ((h - f * 2 - 0.05) / n);
    if (Math.abs(y - h / 2) < 0.05) continue;
    g.push(M4().compose(V3(w / 2, y, 0), new THREE.Quaternion().setFromEuler(new THREE.Euler(0.62, 0, 0)), V3(1, 1, 1)));
    g.box(-w / 2 + f, -0.032, -0.006, w / 2 - f, 0.032, 0.006, 0.5, 'xX');
    g.pop();
  }
  g.mat(MAT.IRON, PAL.iron, 0.5);
  for (const y of [h * 0.18, h * 0.82]) g.box(-0.01, y - 0.012, 0.022, w * 0.55, y + 0.012, 0.03, 0.4);
}
// A blind blue-shuttered window applied to a wall face (wall plane z=0, facing +z).
function shutteredWindow(g, x, y, w, h, opts = {}) {
  const kind = opts.kind || 'round';
  const spring = h - (kind === 'flat' ? 0 : w / 2);
  g.mat(MAT.PLAIN, '#33261c', 0.9);
  g.polygon(archOutline(x, y, w, spring, kind), [], (u, v) => V3(u, v, 0.006), V3(0, 0, 1), 0.25);
  archTrim(g, { x, y, w, spring, kind }, 0.09, 0.07, PAL.lime, PAL.limeWarm, 9);
  g.mat(MAT.STONE, PAL.stone, 0.8);
  g.rbox(x, y - 0.045, 0.07, w + 0.28, 0.09, 0.17, 0.015);
  const sw = w / 2 - 0.012, sh = spring + (kind === 'flat' ? -0.02 : w * 0.2);
  const open = opts.open ?? 0;
  for (const s of [-1, 1]) {
    const m = M4().compose(V3(x + (s * w) / 2, y + 0.01, 0.05), new THREE.Quaternion().setFromAxisAngle(V3(0, 1, 0), s < 0 ? -open : Math.PI + open), V3(1, 1, 1));
    g.within(m, () => shutter(g, sw, sh, opts.color || PAL.blue));
  }
}
// Rug lying on the plane y: centred (x, z), size w (x) by d (z).
function rug(g, x, y, z, w, d, color = PAL.rugRed, yaw = 0, fringe = true) {
  g.at(x, y + 0.009, z, yaw, () => {
    g.mat(MAT.RUG, color, 0.98, w, d);
    g.plane(V3(-w / 2, 0.004, d / 2), V3(w, 0, 0), V3(0, 0, -d), 0.2);
    g.box(-w / 2, -0.008, -d / 2, w / 2, 0.0038, d / 2, 0.4, 'Yy');
    if (!fringe) return;
    g.mat(MAT.FABRIC, '#cbb890', 1.0);
    for (let i = 0; i < w / 0.035; i++) {
      const fx = -w / 2 + 0.015 + i * 0.035;
      for (const s of [-1, 1]) g.box(fx - 0.006, -0.006, s * (d / 2) + (s > 0 ? 0 : -0.07), fx + 0.006, -0.001, s * (d / 2) + (s > 0 ? 0.07 : 0), 1, 'y');
    }
  });
}
function painting(g, x, y, z, w, h, seed, yaw = 0, frameCol = '#a77a35') {
  g.at(x, y, z, yaw, () => {
    g.mat(MAT.CANVAS, '#ffffff', 0.55, seed * 7.3 % 9);
    g.surface(2, 2, (s, t) => ({ p: V3((s - 0.5) * w, (t - 0.5) * h, 0.022), n: V3(0, 0, 1), u: s, v: t }));
    g.mat(MAT.BRASS, frameCol, 0.5);
    const f = 0.05;
    g.rbox(0, h / 2 + f / 2, 0.025, w + f * 2, f, 0.05, 0.014); g.rbox(0, -h / 2 - f / 2, 0.025, w + f * 2, f, 0.05, 0.014);
    g.rbox(-w / 2 - f / 2, 0, 0.025, f, h, 0.05, 0.014); g.rbox(w / 2 + f / 2, 0, 0.025, f, h, 0.05, 0.014);
  });
}
// Flat roof edge of barrel tiles along +x, pitching down toward +z.
function tileEave(g, x0, x1, y, z, depth = 0.55, drop = 0.18) {
  g.mat(MAT.ROOF, PAL.terra, 0.8);
  const L = x1 - x0;
  g.surface(Math.ceil(L / 0.19) * 4, 3, (s, t) => {
    const x = x0 + s * L;
    const f = ((x - x0) / 0.19) % 1;
    const bump = Math.sqrt(Math.max(0, 1 - (f * 2 - 1) ** 2)) * 0.045;
    return { p: V3(x, y + (1 - t) * drop + bump, z - depth * 0.45 + t * depth), n: V3(-(f * 2 - 1) * 0.6, 1, drop / depth).normalize(), u: x - x0, v: t * depth };
  });
  g.mat(MAT.CLAY, PAL.terraDeep, 0.85);
  for (let x = x0 + 0.095; x < x1; x += 0.19) g.ellipsoid(x, y + 0.012, z + depth * 0.55, 0.075, 0.04, 0.028, 8, 6);
}
function ironRail(g, pts, h = 0.9, spacing = 0.14) {
  g.mat(MAT.IRON, PAL.iron, 0.45);
  const top = pts.map((p) => p.clone().add(V3(0, h, 0)));
  for (let i = 0; i < pts.length - 1; i++) {
    g.tube([top[i], top[i + 1]], 0.022, 6);
    g.tube([pts[i].clone().add(V3(0, 0.1, 0)), pts[i + 1].clone().add(V3(0, 0.1, 0))], 0.012, 5);
    const L = pts[i].distanceTo(pts[i + 1]), n = Math.max(1, Math.round(L / spacing));
    for (let k = 0; k <= n; k++) {
      const p = pts[i].clone().lerp(pts[i + 1], k / n);
      g.tube([p, p.clone().add(V3(0, h, 0))], k % 6 === 0 ? 0.017 : 0.008, 5, false);
      if (k < n && k % 3 === 1) {
        const q = pts[i].clone().lerp(pts[i + 1], (k + 0.5) / n), dir = pts[i + 1].clone().sub(pts[i]).setY(0).normalize();
        const ring = [];
        for (let a = 0; a <= 12; a++) ring.push(q.clone().addScaledVector(dir, Math.cos((a / 12) * TAU) * 0.055).add(V3(0, h * 0.62 + Math.sin((a / 12) * TAU) * 0.055, 0)));
        g.tube(ring, 0.006, 4, false);
      }
    }
  }
}

// ---- the little camera drone -------------------------------------------------
const BLUR_FS = /* glsl */`
precision highp float;
uniform vec4 uClip;
varying vec3 vWP;
void main(){
  if (dot(vec4(vWP, 1.0), uClip) < 0.0) discard;
  float a = 0.20;
  gl_FragColor = vec4(vec3(0.95, 0.82, 0.55) * 0.55 * a, a);
}
`;
// Lens looks along -z. Rotors and gimbal are separate so they can move.
function makeDrone(cell) {
  const root = new THREE.Group();
  const g = new GB();
  g.mat(MAT.PAINT, '#e9dcc2', 0.35);
  g.rbox(0, 0, 0.0, 0.17, 0.072, 0.22, 0.034, 0.06);
  g.mat(MAT.BRASS, PAL.brass, 0.28);
  g.rbox(0, 0.04, 0.012, 0.11, 0.022, 0.15, 0.01, 0.06);
  g.lathe([[0.001, 0.05], [0.028, 0.055], [0.018, 0.072], [0.001, 0.078]], 12, 0, 0, 0.012);
  const arms = [[-1, -1], [1, -1], [-1, 1], [1, 1]];
  for (const [sx, sz] of arms) {
    g.mat(MAT.IRON, '#3a342c', 0.4);
    g.tube([V3(sx * 0.065, 0, sz * 0.075), V3(sx * 0.15, 0.016, sz * 0.15)], 0.012, 8);
    g.mat(MAT.BRASS, PAL.brass, 0.28);
    g.cyl(sx * 0.155, 0.0, sz * 0.155, 0.02, 0.05, 12);
    const ring = [];
    for (let a = 0; a <= 28; a++) ring.push(V3(sx * 0.155 + Math.cos((a / 28) * TAU) * 0.092, 0.056, sz * 0.155 + Math.sin((a / 28) * TAU) * 0.092));
    g.tube(ring, 0.0065, 6, false);
  }
  g.mat(MAT.BRASS, PAL.brass, 0.25);
  g.push(M4().compose(V3(0, -0.012, -0.128), new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0)), V3(1, 1, 1)));
  g.lathe([[0.001, -0.02], [0.044, -0.015], [0.046, 0.025], [0.034, 0.03], [0.031, 0.018]], 18);
  g.mat(MAT.PLAIN, '#05070c', 0.05); g.lathe([[0.031, 0.018], [0.02, 0.027], [0.001, 0.03]], 18);
  g.pop();
  g.mat(MAT.EMIT, '#59e0ff', 0.5, 5.5); g.ellipsoid(0, 0.012, 0.114, 0.022, 0.016, 0.008, 12, 8);
  g.mat(MAT.EMIT, '#ff6a3d', 0.5, 2.0); g.ellipsoid(-0.085, 0.005, -0.05, 0.007, 0.007, 0.007, 8, 6); g.ellipsoid(0.085, 0.005, -0.05, 0.007, 0.007, 0.007, 8, 6);
  g.mat(MAT.IRON, '#2a251e', 0.5);
  for (const sx of [-1, 1]) g.tube([V3(sx * 0.05, -0.03, -0.06), V3(sx * 0.085, -0.095, -0.065), V3(sx * 0.085, -0.095, 0.075), V3(sx * 0.05, -0.03, 0.065)], 0.0065, 6);
  cell.dyn(g, { parent: root, cast: false });
  const rotors = [];
  for (const [sx, sz] of arms) {
    const rg = new GB();
    rg.mat(MAT.IRON, '#5b5348', 0.35);
    for (let b = 0; b < 3; b++) rg.at(0, 0, 0, (b / 3) * TAU, () => rg.rbox(0.042, 0, 0, 0.082, 0.004, 0.016, 0.0018, 0.1));
    const rm = cell.dyn(rg, { parent: root, cast: false });
    rm.position.set(sx * 0.155, 0.058, sz * 0.155);
    rotors.push(rm);
  }
  // the blur of the spinning blades
  const blur = cell.makeMat(MASK_VS, BLUR_FS, { transparent: true, depthWrite: false, blending: 'over', side: THREE.DoubleSide });
  const discs = new THREE.Group();
  for (const [sx, sz] of arms) {
    const disc = new THREE.Mesh(new THREE.RingGeometry(0.014, 0.088, 40, 1).rotateX(-Math.PI / 2), blur);
    disc.position.set(sx * 0.155, 0.0575, sz * 0.155);
    disc.renderOrder = 4;
    discs.add(disc);
  }
  root.userData.discs = discs;
  root.userData.rotors = rotors;
  cell.solid.add(root);
  return root;
}

// ---- wall clock with pendulum ------------------------------------------------
function makeClock(cell, g, x, y, z, yaw) {
  g.at(x, y, z, yaw, () => {
    g.mat(MAT.WOOD, PAL.woodDark, 0.4);
    g.rbox(0, -0.42, 0.045, 0.3, 0.62, 0.09, 0.02);
    g.push(M4().makeRotationX(Math.PI / 2));
    g.lathe([[0.001, 0.0], [0.27, 0.0], [0.285, 0.05], [0.27, 0.105], [0.232, 0.115], [0.225, 0.09]], 40);
    g.mat(MAT.PLAIN, '#efe4c8', 0.6); g.lathe([[0.226, 0.092], [0.001, 0.094]], 40);
    g.mat(MAT.BRASS, PAL.brass, 0.3); g.lathe([[0.232, 0.115], [0.215, 0.124], [0.205, 0.1]], 40);
    g.pop();
    g.mat(MAT.IRON, '#1c1712', 0.4);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU;
      g.push(M4().makeRotationZ(-a));
      g.box(-0.006, 0.158, 0.095, 0.006, i % 3 === 0 ? 0.2 : 0.188, 0.1, 0.5, 'z'); g.pop();
    }
    g.mat(MAT.PLAIN, '#14100c', 0.9);
    g.box(-0.09, -0.68, 0.088, 0.09, -0.32, 0.092, 0.5);
  });
  const base = frameM(x, y, z, yaw);
  const hand = (len, w, off, col, tail = 0.03) => {
    const h = new GB(); h.mat(MAT.IRON, col, 0.35);
    h.rbox(0, (len - tail) / 2, 0, w, len + tail, 0.005, 0.002, 0.2);
    const grp = new THREE.Group(); const inner = new THREE.Group();
    cell.dyn(h, { parent: inner, cast: false });
    inner.position.set(0, 0, off); grp.add(inner);
    grp.applyMatrix4(base); cell.solid.add(grp);
    return inner;
  };
  const hour = hand(0.11, 0.018, 0.104, '#1c1712');
  const minute = hand(0.165, 0.012, 0.11, '#1c1712');
  const second = hand(0.18, 0.006, 0.116, '#a3281a', 0.05);
  const pg = new GB();
  pg.mat(MAT.BRASS, PAL.brass, 0.25);
  pg.tube([V3(0, 0, 0), V3(0, -0.3, 0)], 0.007, 6);
  pg.push(M4().compose(V3(0, -0.33, 0), new THREE.Quaternion().setFromAxisAngle(V3(1, 0, 0), Math.PI / 2), V3(1, 1, 1)));
  pg.lathe([[0.001, -0.014], [0.045, -0.008], [0.058, 0], [0.045, 0.008], [0.001, 0.014]], 24); pg.pop();
  const pgrp = new THREE.Group(), pin = new THREE.Group();
  cell.dyn(pg, { parent: pin, cast: false });
  pin.position.set(0, -0.2, 0.115); pgrp.add(pin); pgrp.applyMatrix4(base); cell.solid.add(pgrp);
  hour.rotation.z = -TAU * (4.2 / 12);
  cell.updates.push((tau) => {
    const sec = clockSecondAngle(tau);
    second.rotation.z = -sec;
    minute.rotation.z = -TAU * (10 / 60) - 0.012 * Math.sin(cyc(tau, 2));
    pin.rotation.z = 0.19 * Math.cos(Math.PI * tau);        // one swing per second, extremes on each tick
  });
}
// The second hand jumps once a second (40 positions a lap) with a small mechanical recoil.
function clockSecondAngle(tau) {
  // the jump starts half a video frame early, so the frame on screen when the tick sounds already shows it
  const lead = tau + 1 / 120;
  const k = Math.floor(lead), f = lead - k;
  const step = TAU / 40;
  const snap = f < 0.05 ? Math.sin((f / 0.05) * Math.PI * 0.5) * 1.16 : 1.0 + 0.16 * Math.exp(-(f - 0.05) * 38) * Math.cos((f - 0.05) * 90);
  return ((k - 1 + snap) % 40) * step;
}
