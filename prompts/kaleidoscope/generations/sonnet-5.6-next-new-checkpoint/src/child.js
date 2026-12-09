// ---------- smooth organic meshes (signed distance fields) ----------
const sdCapsule = (px, py, pz, a, b, ra, rb) => {
  const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2];
  const x = px - a[0], y = py - a[1], z = pz - a[2];
  const h = clamp((x * bx + y * by + z * bz) / (bx * bx + by * by + bz * bz || 1e-9));
  return Math.hypot(x - bx * h, y - by * h, z - bz * h) - (ra + (rb - ra) * h);
};
const sdEllipsoid = (px, py, pz, c, r) => {
  const x = (px - c[0]) / r[0], y = (py - c[1]) / r[1], z = (pz - c[2]) / r[2];
  const k0 = Math.hypot(x, y, z), k1 = Math.hypot(x / r[0], y / r[1], z / r[2]);
  return k1 > 1e-9 ? (k0 * (k0 - 1)) / k1 : -Math.min(r[0], r[1], r[2]);
};
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };

// primitives: ['c', a, b, ra, rb, blend] capsule or ['e', centre, radii, 0, 0, blend] ellipsoid
function sdfPrims(prims) {
  return (x, y, z) => {
    let d = 1e9;
    for (const p of prims) {
      const v = p[0] === 'c' ? sdCapsule(x, y, z, p[1], p[2], p[3], p[4]) : sdEllipsoid(x, y, z, p[1], p[2]);
      d = d > 1e8 ? v : smin(d, v, p[5] || 1e-4);
    }
    return d;
  };
}

// surface nets mesher; matFn(point, normal) -> material
function sdfMesh(gb, sdf, lo, hi, cell, matFn) {
  const nx = Math.ceil((hi[0] - lo[0]) / cell), ny = Math.ceil((hi[1] - lo[1]) / cell), nz = Math.ceil((hi[2] - lo[2]) / cell);
  const sx = nx + 1, sy = ny + 1;
  const V = new Float32Array(sx * sy * (nz + 1));
  for (let k = 0; k <= nz; k++) for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) V[(k * sy + j) * sx + i] = sdf(lo[0] + i * cell, lo[1] + j * cell, lo[2] + k * cell);
  const vid = new Int32Array(nx * ny * nz).fill(-1);
  const at = (i, j, k) => V[(k * sy + j) * sx + i];
  const EDGES = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  const e = cell * 0.35;
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const c = [];
    let mask = 0;
    for (let n = 0; n < 8; n++) { const v = at(i + (n & 1), j + ((n >> 1) & 1), k + ((n >> 2) & 1)); c.push(v); if (v < 0) mask |= 1 << n; }
    if (mask === 0 || mask === 255) continue;
    let px = 0, py = 0, pz = 0, cnt = 0;
    for (const [a, b] of EDGES) {
      if ((c[a] < 0) === (c[b] < 0)) continue;
      const t = c[a] / (c[a] - c[b]);
      px += (a & 1) + ((b & 1) - (a & 1)) * t; py += ((a >> 1) & 1) + (((b >> 1) & 1) - ((a >> 1) & 1)) * t; pz += ((a >> 2) & 1) + (((b >> 2) & 1) - ((a >> 2) & 1)) * t;
      cnt++;
    }
    const p = [lo[0] + (i + px / cnt) * cell, lo[1] + (j + py / cnt) * cell, lo[2] + (k + pz / cnt) * cell];
    let gx = sdf(p[0] + e, p[1], p[2]) - sdf(p[0] - e, p[1], p[2]), gy = sdf(p[0], p[1] + e, p[2]) - sdf(p[0], p[1] - e, p[2]), gz = sdf(p[0], p[1], p[2] + e) - sdf(p[0], p[1], p[2] - e);
    const l = Math.hypot(gx, gy, gz) || 1;
    const n = [gx / l, gy / l, gz / l];
    vid[(k * ny + j) * nx + i] = gb.vert(p, n, matFn(p, n), p[0] * 3 + p[2], p[1]);
  }
  const id = (i, j, k) => vid[(k * ny + j) * nx + i];
  const quad = (a, b, c, d, flip) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; if (flip) gb.quad(a, d, c, b); else gb.quad(a, b, c, d); };
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const v0 = at(i, j, k) < 0;
    if (j > 0 && k > 0 && v0 !== (at(i + 1, j, k) < 0)) quad(id(i, j - 1, k - 1), id(i, j, k - 1), id(i, j, k), id(i, j - 1, k), !v0);
    if (i > 0 && k > 0 && v0 !== (at(i, j + 1, k) < 0)) quad(id(i - 1, j, k - 1), id(i - 1, j, k), id(i, j, k), id(i, j, k - 1), !v0);
    if (i > 0 && j > 0 && v0 !== (at(i, j, k + 1) < 0)) quad(id(i - 1, j - 1, k), id(i, j - 1, k), id(i, j, k), id(i - 1, j, k), !v0);
  }
  return gb;
}

// ---------- the brass and walnut kaleidoscope (metres; eyepiece at z=0, object end at z=TUBE.len) ----------
const TUBE = { len: 0.168, r: 0.0215, eye: 0.0085, cellR: 0.0245 };
function kaleidoscopeGeo() {
  const gb = new GB();
  const brass = lin(0xc9953c), brassD = lin(0xa87a2a), wood = lin(0x6e3414);
  const B = { color: brass, rough: 0.22, metal: 1 }, K = { color: brass, rough: 0.34, metal: 1, tex: 10 };
  // lathe about y, then stand along +z
  gb.push(M4([0, 0, 0], [PI / 2, 0, 0]));
  // eyepiece cup
  gb.lathe([[TUBE.eye, 0.004], [TUBE.eye + 0.0012, 0.0006], [TUBE.eye + 0.003, 0.0], [0.0155, 0.0004], [0.0172, 0.002], [0.0172, 0.006], [0.0158, 0.0072]], 96, B);
  gb.lathe([[0.0158, 0.0072], [0.0188, 0.0085], [0.0188, 0.0125], [TUBE.r + 0.0015, 0.014]], 96, K);
  gb.lathe([[TUBE.r + 0.0015, 0.014], [TUBE.r + 0.0032, 0.0155], [TUBE.r + 0.0032, 0.02], [TUBE.r, 0.0215]], 96, B);
  // walnut barrel
  gb.lathe([[TUBE.r, 0.0215], [TUBE.r + 0.0004, 0.045], [TUBE.r + 0.0006, 0.07], [TUBE.r + 0.0002, 0.095], [TUBE.r, 0.1185]], 96, { color: wood, rough: 0.2, tex: 9 });
  gb.lathe([[TUBE.r, 0.0685], [TUBE.r + 0.0022, 0.07], [TUBE.r + 0.0022, 0.0735], [TUBE.r, 0.075]], 96, B);
  // brass collar and the turning object cell
  gb.lathe([[TUBE.r, 0.1185], [TUBE.r + 0.0033, 0.12], [TUBE.r + 0.0033, 0.1255], [TUBE.r + 0.0008, 0.127]], 96, B);
  gb.lathe([[TUBE.r + 0.0008, 0.127], [TUBE.cellR, 0.1285], [TUBE.cellR, 0.147]], 96, K);
  gb.lathe([[TUBE.cellR, 0.147], [TUBE.cellR + 0.0012, 0.149], [TUBE.cellR + 0.0012, 0.164], [TUBE.cellR, 0.1665], [TUBE.cellR - 0.002, TUBE.len], [TUBE.r - 0.0015, TUBE.len]], 96, B);
  // turquoise enamel inlaid in the face of the eyepiece, set with a ring of brass pin-heads
  gb.lathe([[0.01175, 0.0004], [0.012, -0.0002], [0.0135, -0.00045], [0.0151, -0.0001], [0.01535, 0.0006]], 96, { color: lin(0x14b4b4), rough: 0.1 });
  for (let i = 0; i < 24; i++) { const a = (i / 24) * TAU; gb.ellipsoid([Math.cos(a) * 0.01355, -0.0005, Math.sin(a) * 0.01355], [0.00042, 0.00032, 0.00042], B, 8, 6); }
  // dark inside of the eyepiece
  gb.lathe([[TUBE.eye, 0.004], [TUBE.eye, 0.03], [0, 0.03]], 48, { color: lin(0x050403), rough: 0.9 });
  gb.pop();
  // frosted end window with a few coloured pieces glowing through
  const rnd = rng(404);
  const R = TUBE.r - 0.0015;
  gb.surface((u, v) => [Math.cos(u * TAU) * v * R, Math.sin(u * TAU) * v * R, TUBE.len - 0.0012 + 0.0008 * (1 - v * v)], 64, 24, (u, v, p) => {
    const a = noise2(p[0] * 190 + 4, p[1] * 190), b = noise2(p[0] * 170, p[1] * 170 + 9);
    let c = cmix(lin(0xfff2d8), lin(0xff3a5a), clamp(a * 3.2));
    c = cmix(c, lin(0x20c8c0), clamp(b * 3.2));
    c = cmix(c, lin(0xffb818), clamp(-a * 3.0));
    c = cmix(c, lin(0x7a38e0), clamp(-b * 3.0));
    return { color: c, rough: 0.55, emit: 0.55, trans: 0.4 };
  });
  return gb.build();
}

// a child's hand wrapped round the tube. side: +1 right hand (palm on -x side in tube space)
function handGeo(side, z0) {
  const gb = new GB();
  const R = TUBE.r;
  const prims = [];
  const polar = (a, r, z) => [Math.cos(a) * r, Math.sin(a) * r, z];
  // palm cupping the lower side of the barrel
  const palmA = side > 0 ? PI * 1.12 : -PI * 0.12;
  const dir = side > 0 ? 1 : -1; // fingers wrap underneath towards the far side
  const wristPos = polar(palmA - dir * 0.55, R + 0.017, z0 - 0.022);
  for (let k = 0; k < 4; k++) {
    const z = z0 - 0.002 + k * 0.0128;
    const fr = [0.0068, 0.0071, 0.0067, 0.0058][k];
    const reach = [1.0, 1.08, 1.02, 0.86][k];
    const j0 = polar(palmA + dir * 0.05, R + fr + 0.0042, z);
    const j1 = polar(palmA + dir * 0.82 * reach, R + fr + 0.0016, z + 0.001);
    const j2 = polar(palmA + dir * 1.5 * reach, R + fr * 0.9 + 0.0009, z + 0.0018);
    const j3 = polar(palmA + dir * 2.08 * reach, R + fr * 0.8, z + 0.002);
    prims.push(['c', [wristPos[0], wristPos[1], wristPos[2] + 0.004 + k * 0.006], j0, 0.0115, fr * 1.12, 0.006]);
    prims.push(['c', j0, j1, fr * 1.1, fr * 0.98, 0.0022]);
    prims.push(['c', j1, j2, fr * 0.98, fr * 0.9, 0.0016]);
    prims.push(['c', j2, j3, fr * 0.9, fr * 0.76, 0.0016]);
  }
  // thumb over the top
  const t0 = polar(palmA - dir * 0.28, R + 0.012, z0 - 0.012);
  const t1 = polar(palmA - dir * 0.85, R + 0.0095, z0 + 0.002);
  const t2 = polar(palmA - dir * 1.42, R + 0.0072, z0 + 0.013);
  prims.push(['c', wristPos, t0, 0.0128, 0.0105, 0.008]);
  prims.push(['c', t0, t1, 0.0102, 0.0086, 0.003]);
  prims.push(['c', t1, t2, 0.0086, 0.0068, 0.0025]);
  // heel of the palm and the wrist
  prims.push(['c', polar(palmA + dir * 0.0, R + 0.0125, z0 + 0.002), polar(palmA + dir * 0.05, R + 0.012, z0 + 0.026), 0.0105, 0.009, 0.01]);
  const back = [wristPos[0] * 1.45, wristPos[1] * 1.45 - 0.012, wristPos[2] - 0.034];
  prims.push(['c', wristPos, back, 0.0155, 0.0165, 0.012]);
  const tube = sdfPrims(prims);
  // keep the flesh outside the barrel
  const sdf = (x, y, z) => Math.max(tube(x, y, z), z > -0.004 && z < TUBE.len ? R + 0.0003 - Math.hypot(x, y) : -1);
  const skin = lin(0xd99a74), warm = lin(0xd9776a), pale = lin(0xe8b090);
  sdfMesh(gb, sdf, [-0.062, -0.075, z0 - 0.07], [0.062, 0.062, z0 + 0.062], 0.00125, (p) => {
    const n = noise3(p[0] * 220, p[1] * 220, p[2] * 220), m = noise3(p[0] * 70 + 4, p[1] * 70, p[2] * 70);
    let c = cmix(skin, m > 0 ? warm : pale, clamp(Math.abs(m) * 1.1));
    c = cmul(c, 1 + n * 0.1);
    return { color: c, rough: 0.52, trans: 0.32, tex: 14 };
  });
  // fingernails
  const nail = (j2, j3, fr) => {
    const dirv = new THREE.Vector3(j3[0] - j2[0], j3[1] - j2[1], j3[2] - j2[2]).normalize();
    const out = new THREE.Vector3(j3[0], j3[1], 0).normalize();
    const c = new THREE.Vector3(...j3).addScaledVector(out, fr * 0.62).addScaledVector(dirv, -fr * 0.45);
    const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(dirv, out).normalize(), out, dirv));
    gb.push(new THREE.Matrix4().compose(c, q, new THREE.Vector3(1, 1, 1)));
    gb.ellipsoid([0, 0, 0], [fr * 0.62, fr * 0.26, fr * 0.82], { color: lin(0xe3978a), rough: 0.18, trans: 0.3 }, 18, 12);
    gb.pop();
  };
  const t = prims[prims.length - 3];
  nail(t[1], t[2], 0.0074);
  return { geo: gb.build(), wrist: new THREE.Vector3(...back) };
}

// knitted beanie, hair, ears, neck: seen from behind
function headGroup(w, parent) {
  const rnd = rng(505);
  const head = new THREE.Group();
  parent.add(head);
  // dithered fade-out for when the camera becomes the child's eye
  const gone = { value: 0 };
  const headMat = w.material({ uniforms: { uGone: gone }, fragFn: `uniform float uGone;
    void fragFn(inout vec3 alb, inout vec3 N, inout float rough, inout float metal, inout float trans, inout float emit, inout vec3 emitC, inout float ao){
      if(uGone>0.0 && hash12(gl_FragCoord.xy+uSeed*13.7)<uGone) discard; }` });
  head.userData.gone = gone;
  const gb = new GB();
  const skin = lin(0xd9a07a), knit = lin(0xc8202c), knit2 = lin(0xf2e6cc);
  const prims = [['e', [0, 0, 0], [0.073, 0.086, 0.08], 0, 0, 0], ['e', [0, -0.03, 0.022], [0.058, 0.055, 0.058], 0, 0, 0.03], ['c', [0, -0.07, -0.004], [0, -0.14, -0.01], 0.034, 0.037, 0.022]];
  sdfMesh(gb, sdfPrims(prims), [-0.09, -0.16, -0.1], [0.09, 0.1, 0.1], 0.004, (p) => ({ color: cmul(skin, 1 + noise3(p[0] * 90, p[1] * 90, p[2] * 90) * 0.1), rough: 0.55, trans: 0.25 }));
  for (const s of [1, -1]) {
    gb.push(M4([s * 0.075, -0.012, -0.004], [0, s * 0.25, -s * 0.12]));
    gb.ellipsoid([0, 0, 0], [0.007, 0.023, 0.015], { color: lin(0xdc8a70), rough: 0.55, trans: 0.7 }, 18, 14);
    const ring = []; for (let i = 0; i <= 18; i++) { const a = -2.2 + (i / 18) * 4.9; ring.push([s * 0.004, Math.sin(a) * 0.019, Math.cos(a) * 0.012]); }
    gb.tube(ring, 0.0035, 8, { color: lin(0xdc8f74), rough: 0.55, trans: 0.7 });
    gb.pop();
  }
  // beanie with ribbed brim
  const cap = (u, v) => {
    const a = u * TAU, ph = mix(0.02, PI / 2, v);
    const tilt = Math.sin(a) * 0.018; // lower at the back
    const rib = 1 + 0.012 * Math.sin(a * 64) * (v < 0.18 ? 1 : 0.35) + (v < 0.2 ? 0.045 : 0);
    const rr = Math.cos(ph) * rib;
    return [Math.cos(a) * 0.0805 * rr, 0.012 + tilt * (1 - v) + Math.sin(ph) * 0.093 * (v < 0.2 ? 0.96 : 1), Math.sin(a) * 0.0875 * rr - 0.004];
  };
  gb.surface(cap, 192, 40, (u, v) => ({ color: v < 0.2 ? knit2 : (Math.floor(v * 11) === 5 ? knit2 : knit), rough: 0.96, tex: 15, trans: 0.18 }), { flip: true });
  // pom-pom of loose yarn
  for (let i = 0; i < 520; i++) {
    const d = new THREE.Vector3(rnd.gauss(), rnd.gauss(), rnd.gauss()).normalize();
    const c = [0, 0.118, -0.006];
    const r0 = 0.006, r1 = 0.022 + rnd() * 0.007;
    gb.tube([[c[0] + d.x * r0, c[1] + d.y * r0, c[2] + d.z * r0], [c[0] + d.x * r1, c[1] + d.y * r1, c[2] + d.z * r1]], 0.0012, 4, { color: cjit(knit, rnd, 0.2), rough: 0.9, trans: 0.7 }, { cap: false });
  }
  // hair falling from under the brim
  const hairC = [lin(0x6a3c1a), lin(0x8a5224), lin(0xa96a30), lin(0x4e2a12)];
  const LOCKS = 58;
  for (let i = 0; i < 3400; i++) {
    const lock = i % LOCKS;
    const ac = PI * 0.5 + (((lock * 0.618034) % 1) - 0.5) * PI * 1.66; // back and sides (sin > 0 is the back)
    const spread = (rnd() - 0.5) * 0.17;
    const phase = lock * 2.39996, turns = 1.1 + 0.8 * ((lock * 0.7548) % 1);
    const curl = 0.0055 + 0.0045 * ((lock * 0.5698) % 1);
    const lockLen = 0.075 + 0.07 * ((lock * 0.3247) % 1);
    const by = 0.016 - Math.max(0, Math.sin(ac)) * 0.012 + rnd() * 0.016;
    const len = lockLen * (0.78 + rnd() * 0.34) * (1 - 0.22 * Math.abs(Math.cos(ac)));
    const jx = (rnd() - 0.5) * 0.0035, jz = (rnd() - 0.5) * 0.0035, stray = rnd() < 0.05 ? 3 : 1;
    const pts = [];
    for (let k = 0; k <= 13; k++) {
      const t = k / 13;
      const a = ac + spread * (1 - 0.75 * smooth(0.0, 0.75, t)); // strands gather into their lock
      const out = [Math.cos(a), -Math.sin(a)];
      const w1 = curl * Math.pow(t, 0.7) * Math.sin(t * TAU * turns + phase), w2 = curl * 0.7 * Math.pow(t, 0.7) * Math.cos(t * TAU * turns + phase);
      const bulge = Math.sin(t * PI * 0.8) * 0.013 + w2 + t * t * 0.007;
      pts.push([Math.cos(a) * 0.0775 + out[0] * bulge - out[1] * w1 + jx * t * stray, by - len * t, -Math.sin(a) * 0.082 - 0.004 + out[1] * bulge + out[0] * w1 + jz * t * stray]);
    }
    gb.tube(pts, (t) => 0.00046 * (1 - t * 0.75), 3, { color: cjit(hairC[lock % 4], rnd, 0.22), rough: 0.33, trans: 0.65 }, { cap: false });
  }
  w.add(gb.build(), { parent: head, cull: false, material: headMat });
  return head;
}

// the child: body, head, two arms posed every frame to follow the kaleidoscope
function makeChild(w) {
  const root = new THREE.Group();
  w.scene.add(root);
  const jumper = lin(0xe8a21a), stripe = lin(0x1f6a78), jeans = lin(0x2e4a74);
  const body = new GB();
  const torso = [
    ['e', [0, 0.62, -0.01], [0.115, 0.09, 0.082], 0, 0, 0], ['e', [0, 0.75, -0.008], [0.112, 0.15, 0.08], 0, 0, 0.06],
    ['e', [0, 0.86, -0.012], [0.138, 0.085, 0.085], 0, 0, 0.06], ['c', [-0.12, 0.88, -0.015], [0.12, 0.88, -0.015], 0.05, 0.05, 0.05],
    ['c', [0, 0.9, -0.012], [0, 0.955, -0.01], 0.07, 0.045, 0.04],
  ];
  const smoothTorso = sdfPrims(torso);
  const folds = (x, y, z) => smoothTorso(x, y, z) + noise3(x * 22, y * 44, z * 22) * 0.0055 * smooth(0.9, 0.78, y) + noise3(x * 52 + 3, y * 60, z * 52) * 0.0018;
  sdfMesh(body, folds, [-0.2, 0.52, -0.13], [0.2, 1.02, 0.11], 0.0055, (p) => ({
    color: p[1] > 0.935 ? stripe : (p[1] > 0.7 && p[1] < 0.735) || (p[1] > 0.755 && p[1] < 0.768) ? stripe : jumper, rough: 0.96, tex: 15, trans: 0.05,
  }));
  for (const s of [1, -1]) {
    body.tube([[0.06 * s, 0.62, -0.01], [0.068 * s, 0.35, 0.0], [0.07 * s, 0.07, -0.005]], (t) => mix(0.06, 0.036, t), 16, { color: jeans, rough: 0.9, tex: 7 });
    body.ellipsoid([0.072 * s, 0.035, 0.025], [0.048, 0.038, 0.085], { color: lin(0xb03028), rough: 0.6, tex: 12 }, 20, 14);
    body.ellipsoid([0.072 * s, 0.012, 0.025], [0.05, 0.015, 0.09], { color: lin(0xf0ead8), rough: 0.7 }, 20, 8);
  }
  // collar
  const col = []; for (let i = 0; i <= 40; i++) { const a = (i / 40) * TAU; col.push([Math.cos(a) * 0.044, 0.962 - Math.sin(a) * 0.006, -0.01 + Math.sin(a) * 0.043]); }
  body.tube(col, 0.011, 10, { color: stripe, rough: 0.96, tex: 15 }, { cap: false });
  w.add(body.build(), { parent: root, cull: false });

  const head = headGroup(w, root);
  head.position.set(0, 1.065, -0.005);

  // kaleidoscope with both hands, one rigid group
  const held = new THREE.Group();
  root.add(held);
  // polished brass shows what is around it: dark trampled grass, a ring of tents and trees, the golden
  // horizon, blue overhead, the low sun and strings of bulbs. The contrast is what reads as metal.
  const brassMat = w.material({ uniforms: {}, fragFn: `void fragFn(inout vec3 alb, inout vec3 N, inout float rough, inout float metal, inout float trans, inout float emit, inout vec3 emitC, inout float ao){
      vec3 V=normalize(cameraPosition-vW); vec3 R=reflect(-V,N); float h=R.y; float az=atan(R.x,R.z);
      float blur=rough*0.22;
      float line=0.05+0.07*sin(az*3.0+1.0)+0.05*sin(az*8.0)+0.03*sin(az*17.0+2.0);
      vec3 env=mix(vec3(0.035,0.018,0.007), vec3(0.5,0.3,0.09), smoothstep(-0.85,-0.12,h));
      vec3 ring=mix(vec3(0.06,0.035,0.025), vec3(0.75,0.1,0.07), smoothstep(-0.1,0.3,sin(az*11.0)));
      ring=mix(ring, vec3(1.5,1.25,0.9), smoothstep(0.82,0.96,sin(az*5.0+0.7)));
      vec3 sky=mix(vec3(2.4,1.55,0.75), vec3(0.16,0.26,0.6), smoothstep(0.08,0.75,h));
      env=mix(env, mix(ring, sky, smoothstep(line-0.03-blur, line+0.05+blur, h)), smoothstep(-0.16-blur,-0.05+blur,h));
      env+=vec3(9.0,6.2,3.4)*pow(max(dot(R,uSunDir),0.0),mix(220.0,24.0,clamp(rough*2.2,0.0,1.0)));
      env+=vec3(2.2,1.9,1.5)*pow(max(dot(R,normalize(vec3(-0.75,0.35,0.15))),0.0),30.0);
      vec2 g=vec2(az*13.0, h*20.0); vec2 id=floor(g); env+=vec3(5.0,3.0,1.2)*step(0.9,hash12(id))*smoothstep(0.34,0.1,length(fract(g)-0.5))*step(-0.05,h);
      float shiny=clamp(1.0-rough*1.6,0.0,1.0);
      if(metal>0.5){ ao*=0.16; emitC+=alb*env*mix(0.5,0.95,shiny); }
      else emitC+=env*0.045*shiny*pow(1.0-max(dot(N,V),0.0),3.0)*4.0; }` });
  const tube = w.add(kaleidoscopeGeo(), { parent: held, cull: false, material: brassMat });
  const hr = handGeo(1, 0.052), hl = handGeo(-1, 0.084);
  w.add(hr.geo, { parent: held, cull: false });
  w.add(hl.geo, { parent: held, cull: false });

  // sleeves: unit tubes stretched between joints each frame
  const sleeve = (r0, r1, mat) => {
    const g = new GB();
    g.tube(Array.from({ length: 33 }, (_, i) => [0, 0, i / 32]), (t) => mix(r0, r1, t) * (1 + 0.09 * Math.sin(t * 41 + 2 * Math.sin(t * 13)) * smooth(0.45, 0.98, t) + 0.05 * Math.sin(t * 17)), 28, mat, { cap: false });
    g.ellipsoid([0, 0, 0], [r0, r0, 0.001], mat, 16, 8);
    return g.build();
  };
  const knitM = { color: jumper, rough: 0.96, tex: 15 };
  const arms = [1, -1].map((s) => {
    const hand = s > 0 ? hr : hl; // s>0: the hand on tube -x, child's right arm
    const up = w.add(sleeve(0.04, 0.029, knitM), { parent: root, cull: false });
    const lo = w.add(sleeve(0.029, 0.019, knitM), { parent: root, cull: false });
    const elbowB = new GB(); elbowB.sphere([0, 0, 0], 0.029, knitM, 20, 14);
    const el = w.add(elbowB.build(), { parent: root, cull: false });
    const cuffB = new GB(); cuffB.lathe([[0.0175, -0.014], [0.0212, -0.012], [0.0212, 0.012], [0.0175, 0.014]], 28, { color: stripe, rough: 0.96, tex: 15 });
    const cuff = w.add(cuffB.build(), { parent: root, cull: false });
    return { s, hand, up, lo, el, cuff, shoulder: new THREE.Vector3(-s * 0.128, 0.882, -0.018) };
  });
  const seg = (m, a, b) => {
    m.position.copy(a);
    const d = b.clone().sub(a), len = d.length();
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), d.multiplyScalar(1 / len));
    m.scale.set(1, 1, len);
  };
  const child = { root, head, held, tube };
  // lift: 0 = held at the chest, 1 = raised to the eye
  child.pose = (lift, breathe = 0) => {
    const l = lift * lift * (3 - 2 * lift);
    const pos = new THREE.Vector3(0.008, 0.928, 0.168).lerp(new THREE.Vector3(0.03, 1.052, 0.118), l);
    pos.y += breathe * 0.002;
    const pitch = mix(-0.34, -0.16, l), yaw = mix(0.1, 0.0, l);
    held.position.copy(pos);
    held.rotation.set(pitch, yaw, 0, 'YXZ');
    held.updateMatrix();
    head.rotation.set(mix(0.2, -0.05, l), 0, 0);
    for (const a of arms) {
      // wrist in root space, then two-bone reach with the elbow pointing down and out
      const wrist = a.hand.wrist.clone().applyMatrix4(held.matrix);
      const L1 = 0.17, L2 = 0.165;
      const d = wrist.clone().sub(a.shoulder);
      const len = Math.min(d.length(), L1 + L2 - 0.002);
      const dir = d.normalize();
      const x = (L1 * L1 - L2 * L2 + len * len) / (2 * len), h = Math.sqrt(Math.max(L1 * L1 - x * x, 0));
      const pole = new THREE.Vector3(-a.s * 0.85, -0.75, -0.25);
      pole.addScaledVector(dir, -pole.dot(dir)).normalize();
      const elbow = a.shoulder.clone().addScaledVector(dir, x).addScaledVector(pole, h);
      seg(a.up, a.shoulder, elbow);
      seg(a.lo, elbow, wrist);
      a.el.position.copy(elbow);
      a.cuff.position.copy(wrist).addScaledVector(elbow.clone().sub(wrist).normalize(), 0.008);
      a.cuff.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), wrist.clone().sub(elbow).normalize());
    }
  };
  child.pose(0);
  return child;
}
