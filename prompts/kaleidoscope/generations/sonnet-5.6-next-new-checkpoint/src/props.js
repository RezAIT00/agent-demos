// ---------- shared props: people, foliage, rocks, grass ----------
// A person about 1.72 units tall, standing at origin facing +z. pose: legs/arms swing angles.
function personGeo(o = {}) {
  const gb = o.gb || new GB();
  const skin = o.skin || lin(0xd8a27c), top = o.top || lin(0xc0392b), legs = o.legs || lin(0x2c3e66), hair = o.hair || lin(0x3b2416);
  const sw = o.swing || 0, M = (c, e = {}) => ({ color: c, rough: 0.85, ...e });
  const leg = (side, a) => {
    const x = 0.095 * side;
    const knee = [x, 0.48, Math.sin(a) * 0.38], foot = [x, 0.07, Math.sin(a) * 0.72 - Math.max(0, -a) * 0.1];
    gb.tube([[x, 0.9, 0], knee], (t) => mix(0.085, 0.062, t), 8, M(legs, { tex: 7 }));
    gb.tube([knee, foot], (t) => mix(0.062, 0.045, t), 8, M(legs, { tex: 7 }));
    gb.ellipsoid([foot[0], 0.04, foot[2] + 0.055], [0.06, 0.04, 0.12], M(lin(0x3a2c22)), 8, 6);
  };
  leg(1, sw); leg(-1, -sw);
  gb.ellipsoid([0, 0.93, 0], [0.16, 0.12, 0.11], M(legs), 10, 8);
  if (o.skirt) gb.surface((u, v) => { const a = u * TAU, k = mix(0.27, 0.13, v) * (1 + 0.07 * Math.sin(a * 9) * (1 - v)); return [Math.cos(a) * k, mix(0.5, 1.0, v), -Math.sin(a) * k * 0.78]; }, 36, 4, () => M(o.skirt, { tex: 7, trans: 0.2 }));
  if (o.bag) gb.ellipsoid([-0.26, 0.98, 0.0], [0.07, 0.11, 0.13], M(o.bag, { rough: 0.6 }), 10, 8);
  gb.tube([[0, 0.92, 0], [0, 1.18, 0.005], [0, 1.4, 0.01]], (t) => [0.14, 0.15, 0.175][Math.round(t * 2)], 12, M(top, { tex: 7 }), { flat: 0.68 });
  gb.ellipsoid([0, 1.4, 0.0], [0.19, 0.09, 0.11], M(top, { tex: 7 }), 12, 8);
  for (const s of [1, -1]) {
    const sh = [0.19 * s, 1.39, 0];
    const raise = o.armUp && (s === 1 || o.armUp === 2);
    const el = raise ? [0.27 * s, 1.5, 0.12] : [0.23 * s, 1.12, -sw * s * 0.15];
    const ha = raise ? [0.2 * s, 1.72, 0.2] : [0.25 * s, 0.87, -sw * s * 0.28 + 0.03];
    gb.tube([sh, el], (t) => mix(0.055, 0.042, t), 8, M(top, { tex: 7 }));
    gb.tube([el, ha], (t) => mix(0.042, 0.03, t), 8, M(o.sleeves === false ? skin : top));
    gb.ellipsoid(ha, [0.033, 0.05, 0.026], M(skin, { trans: 0.15 }), 8, 6);
  }
  gb.cylinder([0, 1.43, 0], 0.05, 0.045, 0.09, 10, M(skin));
  gb.ellipsoid([0, 1.61, 0.005], [0.1, 0.125, 0.105], M(skin, { trans: 0.15, rough: 0.6 }), 14, 12);
  gb.ellipsoid([0, 1.645, -0.015], [0.112, 0.115, 0.115], M(hair, { rough: 0.55, tex: 13 }), 14, 10, (x, y, z) => (z > 0.45 && y < 0.35 ? 0.86 : 1));
  if (o.hat) gb.ellipsoid([0, 1.73, 0], [0.13, 0.07, 0.13], M(o.hat), 12, 8);
  if (o.longHair) gb.ellipsoid([0, 1.47, -0.075], [0.125, 0.23, 0.065], M(hair, { rough: 0.55, tex: 13 }), 12, 10);
  return gb;
}

// leaf card clump: many small quads in an ellipsoidal volume (for tree crowns, shrubs)
function foliage(gb, c, r, n, col, rnd, o = {}) {
  const size = o.size || r[0] * 0.14;
  for (let i = 0; i < n; i++) {
    let x, y, z, d;
    do { x = rnd() * 2 - 1; y = rnd() * 2 - 1; z = rnd() * 2 - 1; d = x * x + y * y + z * z; } while (d > 1);
    const k = o.shell ? 0.55 + 0.45 * Math.cbrt(rnd()) : 1;
    const l = Math.sqrt(d) || 1;
    const p = [c[0] + (x / l) * k * r[0] * (o.shell ? 1 : l), c[1] + (y / l) * k * r[1] * (o.shell ? 1 : l), c[2] + (z / l) * k * r[2] * (o.shell ? 1 : l)];
    const s = size * (0.65 + rnd() * 0.8);
    // leaf normal: outward from the crown centre with jitter
    let nx = x + (rnd() - 0.5) * 1.2, ny = y + 0.4 + (rnd() - 0.5) * 1.2, nz = z + (rnd() - 0.5) * 1.2;
    const nl = Math.hypot(nx, ny, nz) || 1; nx /= nl; ny /= nl; nz /= nl;
    const ax = new THREE.Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).cross(new THREE.Vector3(nx, ny, nz)).normalize();
    const ay = new THREE.Vector3(nx, ny, nz).cross(ax);
    const col2 = cjit(Array.isArray(col[0]) ? col[Math.floor(rnd() * col.length)] : col, rnd, 0.22);
    const depth = o.shell ? clamp(0.45 + (k - 0.55) * 1.2 + y * 0.25) : clamp(0.55 + y * 0.45);
    const m = { color: col2, rough: 0.6, trans: o.trans ?? 0.55, ao: depth, wind: o.wind || 0 };
    const q = [
      [p[0] - ax.x * s, p[1] - ax.y * s, p[2] - ax.z * s],
      [p[0] - ay.x * s * 0.55, p[1] - ay.y * s * 0.55, p[2] - ay.z * s * 0.55],
      [p[0] + ax.x * s, p[1] + ax.y * s, p[2] + ax.z * s],
      [p[0] + ay.x * s * 0.55, p[1] + ay.y * s * 0.55, p[2] + ay.z * s * 0.55]];
    const a = gb.vert(q[0], [nx, ny, nz], m), b = gb.vert(q[1], [nx, ny, nz], m), cc = gb.vert(q[2], [nx, ny, nz], m), dd = gb.vert(q[3], [nx, ny, nz], m);
    gb.quad(a, b, cc, dd);
  }
  return gb;
}

// broadleaf tree: trunk, a few limbs and leaf clumps
function treeGeo(gb, base, h, rnd, o = {}) {
  const bark = o.bark || lin(0x5a4433), leaf = o.leaf || [lin(0x4c7a24), lin(0x6b9a2c), lin(0x39651d)];
  const M = { color: bark, rough: 0.9, tex: 1 };
  const top = [base[0] + (rnd() - 0.5) * h * 0.08, base[1] + h * 0.55, base[2] + (rnd() - 0.5) * h * 0.08];
  gb.tube([base, [mix(base[0], top[0], 0.5), base[1] + h * 0.28, mix(base[2], top[2], 0.5)], top], (t) => h * mix(0.045, 0.022, t), 8, M);
  const crownC = [base[0], base[1] + h * (o.crownY || 0.68), base[2]];
  const cr = [h * (o.wide || 0.3), h * (o.tall || 0.3), h * (o.wide || 0.3)];
  const n = o.clumps || 9;
  for (let i = 0; i < n; i++) {
    const a = rnd() * TAU, e = rnd() * 2 - 1, k = 0.45 + rnd() * 0.45;
    const c = [crownC[0] + Math.cos(a) * cr[0] * k * Math.sqrt(1 - e * e), crownC[1] + e * cr[1] * k, crownC[2] + Math.sin(a) * cr[2] * k * Math.sqrt(1 - e * e)];
    gb.tube([top, [mix(top[0], c[0], 0.5), mix(top[1], c[1], 0.65), mix(top[2], c[2], 0.5)], c], (t) => h * mix(0.018, 0.003, t), 5, M, { cap: false });
    foliage(gb, c, [cr[0] * 0.55, cr[1] * 0.48, cr[2] * 0.55], o.leaves || 130, leaf, rnd, { size: h * (o.leafSize || 0.022), shell: true, wind: o.wind ?? 0.04, trans: o.trans });
  }
  return gb;
}

function rockGeo(gb, c, r, rnd, opts, detail = 14) {
  const off = [rnd() * 40, rnd() * 40, rnd() * 40];
  const disp = (x, y, z) => 1 + fbm3(x * 1.4 + off[0], y * 1.4 + off[1], z * 1.4 + off[2], 4) * 0.7 - Math.max(0, fbm3(x * 3.1 + off[1], y * 3.1, z * 3.1 + off[2], 3)) * 0.35;
  return gb.ellipsoid(c, r, opts, detail, Math.max(6, detail - 3), disp);
}

// tuft of curved grass blades
function grassTuftGeo(blades, h, w, col, rnd, wind = 0.12) {
  const gb = new GB();
  for (let i = 0; i < blades; i++) {
    const a = rnd() * TAU, r = rnd() * h * 0.35, bx = Math.cos(a) * r, bz = Math.sin(a) * r;
    const lean = rnd() * 0.5 + 0.1, la = a + (rnd() - 0.5) * 1.5, hh = h * (0.6 + rnd() * 0.6);
    const c = cjit(col, rnd, 0.25);
    const seg = 3;
    let prev = null;
    for (let s = 0; s <= seg; s++) {
      const t = s / seg;
      const px = bx + Math.cos(la) * lean * hh * t * t, pz = bz + Math.sin(la) * lean * hh * t * t, py = hh * t * (1 - 0.2 * lean * t);
      const ww = w * (1 - t * 0.9) * 0.5;
      const dx = -Math.sin(la) * ww, dz = Math.cos(la) * ww;
      const m = { color: cmul(c, 0.55 + 0.65 * t), rough: 0.6, trans: 0.6, wind: wind * t * t, ao: 0.4 + 0.6 * t };
      const n = [Math.cos(la) * 0.6, 0.8, Math.sin(la) * 0.6];
      const L = gb.vert([px - dx, py, pz - dz], n, m), R = gb.vert([px + dx, py, pz + dz], n, m);
      if (prev) gb.quad(prev[0], prev[1], R, L);
      prev = [L, R];
    }
  }
  return gb.build();
}

// scatter instances over a region with a predicate; returns instance list
function scatter(n, rnd, fn) {
  const out = [];
  for (let i = 0, tries = 0; i < n && tries < n * 6; tries++) {
    const it = fn(rnd);
    if (it) { out.push(it); i++; }
  }
  return out;
}
