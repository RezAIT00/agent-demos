// ---------- EVA astronaut (about 1.85 m in the suit) ----------
GB.prototype.superEll = function (M, a, b, c, e1, e2, nu, nv, mat, seed = 0) {
  const prev = this.M; this.set(M);
  const sp = (x, e) => Math.sign(x) * Math.pow(Math.abs(x), e);
  const base = this.n;
  for (let j = 0; j <= nv; j++) {
    const ph = (j / nv - 0.5) * PI * 0.9999, cp = Math.cos(ph), s = Math.sin(ph);
    for (let i = 0; i <= nu; i++) {
      const th = i / nu * TAU, ct = Math.cos(th), st = Math.sin(th);
      const x = a * sp(cp, e1) * sp(ct, e2), y = b * sp(s, e1), z = c * sp(cp, e1) * sp(st, e2);
      let nx = sp(cp, 2 - e1) * sp(ct, 2 - e2) / a, ny = sp(s, 2 - e1) / b, nz = sp(cp, 2 - e1) * sp(st, 2 - e2) / c;
      const l = Math.hypot(nx, ny, nz) || 1;
      this.v(x, y, z, nx / l, ny / l, nz / l, th * (a + c) * 0.5, ph * b, mat, seed);
    }
  }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const k = base + j * (nu + 1) + i;
    this.quadI(k, k + nu + 1, k + nu + 2, k + 1);
  }
  this.set(prev);
  return this;
};

function crPoints(ctrl, n) {
  const curve = new THREE.CatmullRomCurve3(ctrl, false, 'catmullrom', 0.5);
  return curve.getPoints(n);
}

// pose: joint positions in local space (feet near y=0, facing +Z)
function buildAstronaut(pose, seed = 1) {
  const g = new GB(30000);
  const R = new Rand(seed * 77 + 5);
  const P = Object.assign({
    footL: v3(-0.17, 0.07, 0.02), footR: v3(0.18, 0.07, -0.05),
    kneeL: v3(-0.16, 0.50, 0.12), kneeR: v3(0.17, 0.50, 0.03),
    hipL: v3(-0.12, 0.93, -0.01), hipR: v3(0.12, 0.93, -0.01),
    shL: v3(-0.29, 1.43, -0.01), shR: v3(0.29, 1.43, -0.01),
    elL: v3(-0.50, 1.18, 0.10), elR: v3(0.46, 1.17, 0.13),
    haL: v3(-0.50, 1.05, 0.40), haR: v3(0.38, 1.10, 0.42),
    head: v3(0, 1.69, 0.03), lean: 0,
  }, pose);
  const sleeve = (a, b, c, r0, r1, r2) => {
    const pts = crPoints([a, vlerp(a, b, 0.5).add(vsub(b, c).multiplyScalar(0.03)), b, vlerp(b, c, 0.5), c], 48);
    g.tube(pts, (u) => {
      const base = u < 0.5 ? lerp(r0, r1, u * 2) : lerp(r1, r2, (u - 0.5) * 2);
      // bellows convolutes at joints
      const w = Math.exp(-Math.pow((u - 0.5) / 0.1, 2)) + 0.8 * Math.exp(-Math.pow((u - 0.04) / 0.06, 2)) + 0.8 * Math.exp(-Math.pow((u - 0.95) / 0.05, 2));
      return base * (1 + 0.075 * Math.sin(u * 150) * Math.min(1, w) + 0.02 * Math.sin(u * 41 + seed));
    }, 24, MAT.SUIT, seed);
    return pts;
  };
  const ring = (center, dir, r, w, mat = MAT.METAL) => {
    g.torus(alignY(center, dir), r, w, 28, 8, mat, seed);
  };
  const stripe = (pts, u, r) => {
    const i = Math.floor(u * (pts.length - 2));
    const d = vsub(pts[i + 1], pts[i]);
    g.lathe(alignY(pts[i], d), [[r, -0.032], [r + 0.008, -0.024], [r + 0.008, 0.024], [r, 0.032]], 28, MAT.SUITSTRIPE, seed);
  };
  // legs
  for (const side of [-1, 1]) {
    const foot = side < 0 ? P.footL : P.footR, knee = side < 0 ? P.kneeL : P.kneeR, hip = side < 0 ? P.hipL : P.hipR;
    const pts = sleeve(hip, knee, vadd(foot, v3(0, 0.1, -0.02)), 0.128, 0.103, 0.086);
    ring(vadd(foot, v3(0, 0.12, -0.02)), vsub(knee, foot), 0.088, 0.017);
    ring(vlerp(hip, knee, 0.16), vsub(hip, knee), 0.122, 0.014);
    stripe(pts, 0.66, 0.1);
    // boot with sole
    const fwd = v3(side * 0.08, 0, 1).normalize();
    const bm = basisMat(vadd(foot, v3(0, 0, 0.05)), new V3().crossVectors(v3(0, 1, 0), fwd), v3(0, 1, 0), fwd);
    g.superEll(bm, 0.095, 0.085, 0.17, 0.7, 0.75, 28, 16, MAT.SUIT, seed);
    g.superEll(mm(bm, TRS(0, -0.07, 0.01)), 0.098, 0.028, 0.176, 0.35, 0.7, 28, 8, MAT.RUBBER, seed);
    g.box(mm(bm, TRS(0, 0.02, 0.15)), 0.12, 0.012, 0.03, MAT.METAL, seed, 0.004);
    // knee patch
    g.superEll(TRS(knee.x, knee.y, knee.z + 0.085), 0.07, 0.085, 0.035, 0.6, 0.6, 16, 10, MAT.SUIT, seed + 3);
  }
  // lower torso / waist
  const waistY = (P.hipL.y + P.hipR.y) / 2;
  g.superEll(TRS(0, waistY + 0.02, 0), 0.21, 0.15, 0.165, 0.75, 0.9, 40, 20, MAT.SUIT, seed);
  ring(v3(0, waistY + 0.12, 0), v3(0, 1, 0), 0.178, 0.024);
  ring(v3(0, waistY + 0.075, 0), v3(0, 1, 0), 0.19, 0.016, MAT.DARK);
  // tool belt pouches
  for (let i = 0; i < 6; i++) {
    const a = -0.4 + i * 0.75 + R.r(-0.1, 0.1);
    const p = v3(Math.sin(a) * 0.215, waistY + R.r(-0.02, 0.06), Math.cos(a) * 0.175);
    g.box(mm(new M4().lookAt(p, v3(0, p.y, 0), v3(0, 1, 0)).setPosition(p)), R.r(0.06, 0.1), R.r(0.08, 0.13), 0.05, R.pick([MAT.DARK, MAT.SUIT, MAT.SILVER]), seed + i, 0.012);
  }
  // hard upper torso
  g.superEll(TRS(0, 1.27, 0.005, P.lean), 0.265, 0.24, 0.17, 0.55, 0.65, 56, 32, MAT.SUIT, seed);
  g.lathe(TRS(0, 1.13, 0.0), [[0.19, -0.03], [0.222, 0.0], [0.2, 0.05]], 40, MAT.SUIT, seed + 1, { smooth: true });
  // chest control module (lamps only, no markings)
  g.box(TRS(0, 1.23, 0.185), 0.23, 0.13, 0.075, MAT.SUIT, seed, 0.018);
  g.box(TRS(0, 1.245, 0.226), 0.15, 0.052, 0.012, MAT.GLASS, seed, 0.004);
  [[-0.06, MAT.L_GREEN], [-0.035, MAT.L_AMBER], [0.06, MAT.L_CYAN]].forEach(([x, m], i) => g.sphere(TRS(x, 1.243, 0.236), 0.0075, 10, 8, m, i));
  for (let i = 0; i < 5; i++) g.cyl(TRS(-0.085 + i * 0.042, 1.185, 0.226, PI / 2), 0.012, 0.01, 0.02, 12, i % 2 ? MAT.METAL : MAT.DARK, i);
  // chest hoses and straps
  for (const s of [-1, 1]) {
    g.tube(crPoints([v3(s * 0.09, 1.2, 0.19), v3(s * 0.22, 1.12, 0.17), v3(s * 0.25, 1.1, 0.0), v3(s * 0.16, 1.15, -0.17)], 24), 0.017, 10, MAT.SILVER, seed);
    g.tube(crPoints([v3(s * 0.12, 1.47, 0.1), v3(s * 0.155, 1.34, 0.172), v3(s * 0.13, 1.15, 0.17)], 16), 0.016, 8, MAT.DARK, seed);
    g.box(TRS(s * 0.145, 1.37, 0.178), 0.045, 0.035, 0.02, MAT.METAL, seed, 0.005);
  }
  // life support backpack with thruster unit
  const pz = -0.265;
  g.superEll(TRS(0, 1.30, pz), 0.255, 0.37, 0.135, 0.28, 0.3, 48, 32, MAT.SUIT, seed + 9);
  g.superEll(TRS(0, 1.62, pz - 0.02), 0.2, 0.07, 0.11, 0.4, 0.45, 32, 12, MAT.SILVER, seed + 2);
  g.box(TRS(0, 0.945, pz + 0.02), 0.52, 0.11, 0.2, MAT.SUIT, seed + 4, 0.03);
  for (const s of [-1, 1]) {
    g.box(TRS(s * 0.30, 1.22, pz + 0.05), 0.075, 0.5, 0.13, MAT.SILVER, seed + 5, 0.022);
    for (const y of [1.46, 0.99]) { g.cyl(TRS(s * 0.345, y, pz + 0.05, 0, 0, s * PI / 2), 0.016, 0.024, 0.03, 10, MAT.DARK, 3); }
    g.sphere(TRS(s * 0.2, 1.665, pz - 0.05), 0.014, 10, 8, s < 0 ? MAT.L_STROBE : MAT.L_GREEN, s + 2);
    g.rod(v3(s * 0.18, 1.62, pz - 0.02), v3(s * 0.21, 1.86, pz - 0.04), 0.006, 6, MAT.METAL, 1, true);
  }
  g.box(TRS(0, 1.40, pz - 0.137), 0.3, 0.035, 0.012, MAT.SUITSTRIPE, seed, 0.004);
  g.box(TRS(0, 1.33, pz - 0.137), 0.3, 0.018, 0.012, MAT.SUITSTRIPE, seed + 1, 0.003);
  g.box(TRS(0, 1.15, pz - 0.14), 0.2, 0.16, 0.014, MAT.SILVER, seed + 7, 0.004);
  for (let i = 0; i < 12; i++) g.sphere(TRS(R.r(-0.2, 0.2), R.pick([1.05, 1.56]), pz - 0.132), 0.008, 8, 6, MAT.METAL, i);
  // arms
  for (const side of [-1, 1]) {
    const sh = side < 0 ? P.shL : P.shR, el = side < 0 ? P.elL : P.elR, ha = side < 0 ? P.haL : P.haR;
    const wr = vlerp(ha, el, 0.2);
    g.sphere(TRS(sh.x, sh.y, sh.z), 0.115, 28, 20, MAT.SUIT, seed);
    ring(vlerp(sh, el, 0.14), vsub(el, sh), 0.1, 0.017);
    const pts = sleeve(sh, el, wr, 0.098, 0.083, 0.066);
    stripe(pts, 0.28, 0.092);
    ring(wr, vsub(ha, wr), 0.066, 0.018);
    // wrist mirror
    g.cyl(alignY(vadd(vlerp(wr, el, 0.12), v3(0, 0.075, 0)), v3(0, 1, 0.2)), 0.03, 0.03, 0.012, 16, MAT.GLASS, 1);
    // glove: palm and fingers
    const f = vn(vsub(ha, wr));
    let rt = new V3().crossVectors(f, v3(0, 1, 0)).normalize(); if (rt.lengthSq() < 0.5) rt = v3(1, 0, 0);
    const up = new V3().crossVectors(rt, f).normalize();
    const palm = basisMat(vadd(wr, vmul(f, 0.075)), rt, up, f);
    g.superEll(palm, 0.058, 0.032, 0.07, 0.6, 0.8, 24, 14, MAT.SUIT, seed + 2);
    g.superEll(mm(palm, TRS(0, -0.016, 0.005)), 0.052, 0.022, 0.062, 0.6, 0.8, 18, 10, MAT.RUBBER, seed + 2);
    const L = (x, y, z) => v3(x, y, z).applyMatrix4(palm);
    for (let k = 0; k < 4; k++) {
      const x = -0.04 + k * 0.027;
      const pts2 = crPoints([L(x, 0, 0.05), L(x, -0.004, 0.095), L(x, -0.025, 0.125), L(x, -0.052, 0.132)], 14);
      g.tube(pts2, (u) => 0.0148 * (1 - 0.18 * u) * (1 + 0.07 * Math.sin(u * 38)), 10, MAT.SUIT, seed);
      g.sphere(TRS(pts2[14].x, pts2[14].y, pts2[14].z), 0.0122, 10, 8, MAT.RUBBER, seed);
    }
    const th = crPoints([L(side * 0.045, -0.005, -0.01), L(side * 0.07, -0.025, 0.035), L(side * 0.05, -0.045, 0.07)], 12);
    g.tube(th, (u) => 0.019 * (1 - 0.25 * u), 10, MAT.SUIT, seed);
    g.sphere(TRS(th[12].x, th[12].y, th[12].z), 0.0142, 10, 8, MAT.RUBBER, seed);
  }
  // neck ring and helmet
  const h = P.head;
  ring(v3(h.x, 1.505, h.z - 0.01), v3(0, 1, 0.08), 0.145, 0.022);
  ring(v3(h.x, 1.535, h.z - 0.008), v3(0, 1, 0.08), 0.138, 0.012, MAT.DARK);
  // white outer visor hood (back and top), open toward +Z
  const hm = TRS(h.x, h.y, h.z);
  g.sphere(mm(hm, TRS(0, 0, 0, PI / 2)), 0.178, 56, 36, MAT.SUIT, seed, { t0: 0.0, t1: 0.46 });
  g.sphere(mm(hm, TRS(0, 0, 0, PI / 2)), 0.172, 56, 14, MAT.SILVER, seed, { t0: 0.46, t1: 0.55 });
  // gold visor
  g.sphere(mm(hm, TRS(0, -0.004, 0.004, PI / 2)), 0.166, 72, 40, MAT.VISOR, seed, { t0: 0.45, t1: 1.0 });
  // visor frame
  g.torus(mm(hm, TRS(0, -0.004, 0.026, PI / 2)), 0.1655, 0.0085, 64, 8, MAT.SUIT, seed);
  g.torus(mm(hm, TRS(0, -0.004, 0.040, PI / 2)), 0.1625, 0.0035, 64, 6, MAT.DARK, seed);
  // sunshade brim
  g.surface((u, v) => {
    const a = (u - 0.5) * 2.3;
    const r = 0.176 + v * 0.012;
    return v3(h.x + Math.sin(a) * r, h.y + Math.cos(a) * r * 0.92 + 0.004 - v * 0.012, h.z + 0.02 + v * 0.1 * Math.cos(a * 0.7));
  }, 32, 6, MAT.SUIT, seed, 0.5, 0.12, true);
  for (const s of [-1, 1]) {
    // helmet lamps and cameras
    g.box(TRS(h.x + s * 0.188, h.y + 0.04, h.z + 0.02), 0.05, 0.075, 0.09, MAT.SUIT, seed, 0.014);
    g.cyl(TRS(h.x + s * 0.19, h.y + 0.052, h.z + 0.068, PI / 2), 0.021, 0.021, 0.012, 18, MAT.L_WHITE, 3);
    g.cyl(TRS(h.x + s * 0.19, h.y + 0.016, h.z + 0.07, PI / 2), 0.012, 0.012, 0.014, 14, MAT.GLASS, 4);
    g.torus(TRS(h.x + s * 0.19, h.y + 0.052, h.z + 0.074), 0.022, 0.004, 20, 6, MAT.METAL, 2);
  }
  g.box(TRS(h.x, h.y + 0.188, h.z - 0.03), 0.11, 0.035, 0.1, MAT.SILVER, seed, 0.012);
  return g;
}
