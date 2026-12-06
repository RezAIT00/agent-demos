// ---------------------------------------------------------------------------
// The mechanism: cylinder, end plates, comb, gear train, worm and governor,
// spring barrel, stop lever, bedplate, wooden case, glass inner lid.
// ---------------------------------------------------------------------------
const CANAL = { x0: -84.4, x1: -75.6 };
const axisFrame = (x, y, z) => new Frame([x, y, z], [0, 0, 1], [1, 0, 0], [0, 1, 0]); // lathe axis = world X

function discFace(gb, x, r0, r1, dir, n = 96, uvMode = 0) {
  for (let i = 0; i < n; i++) {
    const a0 = i / n * TAU, a1 = (i + 1) / n * TAU;
    const P = (r, a) => [x, r * Math.cos(a), r * Math.sin(a)];
    const U = (r, a) => [r * Math.sin(a), r * Math.cos(a)];
    const q = [P(r0, a0), P(r1, a0), P(r1, a1), P(r0, a1)], u = [U(r0, a0), U(r1, a0), U(r1, a1), U(r0, a1)];
    if (dir > 0) gb.quad(q[0], q[1], q[2], q[3], u, [1, 0, 0]);
    else gb.quad(q[0], q[3], q[2], q[1], [u[0], u[3], u[2], u[1]], [-1, 0, 0]);
  }
}

function gearGeometry(N, m, width, bore, spokes = 6, psi0 = 0) {
  const rp = N * m / 2, ra = rp + m * 0.92, rf = rp - m * 1.18, p = TAU / N;
  const shape = new THREE.Shape();
  const pts = [];
  for (let k = 0; k < N; k++) {
    const c = psi0 + k * p;
    pts.push([rf, c - 0.34 * p], [rf + (rp - rf) * 0.55, c - 0.275 * p], [rp, c - 0.23 * p], [ra - m * 0.24, c - 0.17 * p],
      [ra, c - 0.11 * p], [ra, c + 0.11 * p], [ra - m * 0.24, c + 0.17 * p], [rp, c + 0.23 * p],
      [rf + (rp - rf) * 0.55, c + 0.275 * p], [rf, c + 0.34 * p], [rf, c + 0.5 * p]);
  }
  pts.forEach(([r, a], i) => i ? shape.lineTo(r * Math.cos(a), r * Math.sin(a)) : shape.moveTo(r * Math.cos(a), r * Math.sin(a)));
  const hub = Math.max(bore * 1.7, rp * 0.2), rim = rf - Math.max(m * 1.4, rp * 0.1);
  if (spokes && rim - hub > 16) {
    for (let s = 0; s < spokes; s++) {
      const a0 = psi0 + s / spokes * TAU, a1 = a0 + TAU / spokes;
      const gr = Math.max(7, rp * 0.055);
      const hole = new THREE.Path();
      const o0 = a0 + gr / rim, o1 = a1 - gr / rim, i0 = a0 + gr / hub, i1 = a1 - gr / hub;
      const steps = 10;
      for (let i = 0; i <= steps; i++) {
        const a = o0 + (o1 - o0) * i / steps;
        if (i === 0) hole.moveTo(rim * Math.cos(a), rim * Math.sin(a)); else hole.lineTo(rim * Math.cos(a), rim * Math.sin(a));
      }
      for (let i = steps; i >= 0; i--) {
        const a = i0 + Math.max(0, i1 - i0) * i / steps;
        hole.lineTo(hub * Math.cos(a), hub * Math.sin(a));
      }
      shape.holes.push(hole);
    }
  }
  const bv = Math.min(2.4, m * 0.18);
  const g = new THREE.ExtrudeGeometry(shape, { depth: width - 2 * bv, bevelEnabled: true, bevelThickness: bv, bevelSize: bv, bevelOffset: -bv, bevelSegments: 2, curveSegments: 4 });
  const mat = new THREE.Matrix4().makeBasis(V3(0, 1, 0), V3(0, 0, 1), V3(1, 0, 0));
  mat.setPosition(-width / 2 + bv, 0, 0);
  return { g, mat };
}

function wheel(gbTarget, N, m, width, bore, spokes, psi0, tint = [1, 1, 1]) {
  const gb = gbTarget || new GB();
  const { g, mat } = gearGeometry(N, m, width, bore, spokes, psi0);
  gb.set(M.GEAR, tint);
  gb.addThree(g, mat);
  // hub boss and screw
  gb.set(M.BRASS, [0.95, 0.9, 0.82]);
  gb.lathe(axisFrame(0, 0, 0), 0, 0, [[0.1, -width / 2 - 8], [bore * 1.45, -width / 2 - 8], [bore * 1.45, width / 2 + 8], [bore * 0.9, width / 2 + 12], [0.1, width / 2 + 12]], 32);
  gb.set(M.STEEL, [0.7, 0.75, 0.9]);
  gb.lathe(axisFrame(0, 0, 0), 0, 0, [[bore * 0.62, width / 2 + 11], [bore * 0.55, width / 2 + 17], [0.1, width / 2 + 19]], 24);
  return gb;
}

// --------------------------------------------------------------------- comb
function toothPoint(x, u, n, s) { return [x + u, R_TIP + s * SB + n * CB, s * CB - n * SB]; }
function buildTooth(i) {
  const th = TEETH[i], t = th.thick, L = th.L, x = th.x;
  const gb = new GB();
  const c = 0.9;
  const sec = [[-9 + c, 0], [9 - c, 0], [9, c], [9, t - c], [9 - c, t], [-9 + c, t], [-9, t - c], [-9, c]];
  const sweep = (ss, mat, color, scaleTip) => {
    gb.set(mat, color, i, i * 0.137);
    let per = 0;
    for (let k = 0; k < 8; k++) {
      const a = sec[k], b = sec[(k + 1) % 8];
      const du = b[0] - a[0], dn = b[1] - a[1], l = Math.hypot(du, dn);
      const nu = dn / l, nn = -du / l;                      // outward in (u,n)
      const nrm = [nu, nn * CB, -nn * SB];
      let prev = null;
      // the narrow chamfers are ground and polished: they catch the light along the whole blade
      gb.set(mat, k % 2 ? [color[0] * 1.55, color[1] * 1.5, color[2] * 1.3] : color, i, i * 0.137);
      for (const s of ss) {
        gb.setFace(s, L, i, 0);
        const sc = scaleTip ? scaleTip(s) : 1;
        const pa = toothPoint(x, a[0] * sc, t / 2 + (a[1] - t / 2) * sc, s);
        const pb = toothPoint(x, b[0] * sc, t / 2 + (b[1] - t / 2) * sc, s);
        const ia = gb.v(pa[0], pa[1], pa[2], nrm[0], nrm[1], nrm[2], per, s);
        const ib = gb.v(pb[0], pb[1], pb[2], nrm[0], nrm[1], nrm[2], per + l, s);
        if (prev) gb.quadI(prev[0], prev[1], ib, ia);
        prev = [ia, ib];
      }
      per += l;
    }
  };
  const tipScale = s => s < 0.5 ? 0.94 + s * 0.12 : 1;
  sweep([0, 0.5, 1.4, 2.6], M.STEEL, [0.62, 0.66, 0.82], tipScale);
  const ss = [2.6, 4, 7, 11, 16, 23, 31, 40, 52];
  const step = (L - 52) / 28;
  for (let k = 1; k <= 28; k++) ss.push(52 + step * k);
  ss.push(L + 7);
  sweep(ss, M.BLUED, [1, 1, 1]);
  // tip end cap
  gb.set(M.STEEL, [0.62, 0.66, 0.82], i, 0).setFace(0, L, i, 0);
  const cap = sec.map(p => toothPoint(x, p[0] * 0.94, t / 2 + (p[1] - t / 2) * 0.94, 0));
  // texture coordinates in metres across the ground end face
  const cuv = k => [sec[k][0], sec[k][1]];
  for (let k = 1; k < 7; k++) gb.triP(cap[0], cap[k + 1], cap[k], [cuv(0), cuv(k + 1), cuv(k)]);
  // lead tuning weights soldered under the longest bass teeth
  if (i < 15) {
    const h = lerp(8.5, 3.5, i / 14), w = lerp(14, 11, i / 14);
    const s0 = 62, s1 = lerp(100, 82, i / 14);
    const slab = (w2, n0, n1, a0, a1, chamf, color) => {
      gb.set(M.LEAD, color, i, i * 0.31);
      const pts = [[-w2 / 2 + chamf, n0], [w2 / 2 - chamf, n0], [w2 / 2, n1], [-w2 / 2, n1]];
      const ring = s => pts.map(p => { gb.setFace(s, L, i, 0); return toothPoint(x, p[0], p[1], s); });
      const rows = [a0, a0 + chamf, (a0 + a1) / 2, a1 - chamf, a1];
      const R = rows.map((s, k) => {
        const sc = (k === 0 || k === 4) ? 0.72 : 1;
        return { s, p: pts.map(p => toothPoint(x, p[0] * sc, p[1] * (k === 0 || k === 4 ? 0.7 : 1), s)) };
      });
      for (let k = 0; k < R.length - 1; k++) {
        for (const [a, b] of [[0, 1], [1, 2], [3, 0]]) {
          const A = R[k], B = R[k + 1];
          const v = (r, j) => { gb.setFace(r.s, L, i, 0); const p = r.p[j]; const du = b === 1 ? 0 : (a === 1 ? 1 : -1); const nn = b === 1 ? -1 : 0; return gb.v(p[0], p[1], p[2], du, nn * CB, -nn * SB, j * w2, r.s); };
          gb.quadI(v(A, a), v(A, b), v(B, b), v(B, a));
        }
      }
      for (const [r, flip] of [[R[0], false], [R[4], true]]) {
        const ids = r.p.map(p => { gb.setFace(r.s, L, i, 0); return gb.v(p[0], p[1], p[2], 0, flip ? SB : -SB, flip ? CB : -CB, p[0], p[1]); });
        if (!flip) { gb.tri(ids[0], ids[2], ids[1]); gb.tri(ids[0], ids[3], ids[2]); } else { gb.tri(ids[0], ids[1], ids[2]); gb.tri(ids[0], ids[2], ids[3]); }
      }
    };
    slab(w, -h, 0.2, s0, s1, 3, [1, 1, 1]);
    slab(Math.min(17, w + 3), -1.3, 0.3, s0 - 4, s1 + 4, 1.2, [1.5, 1.45, 1.35].map(v => Math.min(1, v)));
  }
  return gb.build();
}
const toothLengthAtX = x => 400 * Math.pow(150 / 400, clamp((x + 490) / 980));

function buildCombBlock() {
  const gb = new GB();
  const ZB = 522, N = 100;
  const top = (z, x) => R_TIP + z * TB + lerp(8, 5, clamp((x + 490) / 980)) * CB + 4.5;
  const bot = z => R_TIP + z * TB - 17;
  gb.set(M.SCREW, [1, 1, 1], 0, 0.4).setFace(0, 1);
  for (let k = 0; k < N; k++) {
    const x0 = -500 + 10 * k, x1 = x0 + 10;
    const z0 = toothLengthAtX(x0) * CB, z1 = toothLengthAtX(x1) * CB;
    const A = [x0, top(z0, x0), z0], B = [x1, top(z1, x1), z1], C = [x1, top(ZB, x1), ZB], D = [x0, top(ZB, x0), ZB];
    gb.quad(A, D, C, B, [[x0, z0], [x0, ZB], [x1, ZB], [x1, z1]]);                    // top
    const E = [x0, bot(z0), z0], F = [x1, bot(z1), z1], G2 = [x1, bot(ZB), ZB], H = [x0, bot(ZB), ZB];
    gb.quad(E, F, G2, H, [[x0, z0], [x1, z1], [x1, ZB], [x0, ZB]]);                   // underside
    const Ab = [x0, top(z0, x0) - 3, z0 - 3], Bb = [x1, top(z1, x1) - 3, z1 - 3];
    gb.quad(Ab, A, B, Bb, [[x0, 0], [x0, 4], [x1, 4], [x1, 0]]);                      // front chamfer
    gb.quad(E, Ab, Bb, F, [[x0, 0], [x0, 25], [x1, 25], [x1, 0]]);                    // front face
    gb.quad(H, G2, C, D, [[x0, 0], [x1, 0], [x1, 25], [x0, 25]]);                     // back
  }
  for (const [x, dir] of [[-500, -1], [500, 1]]) {
    const z0 = toothLengthAtX(x) * CB;
    const q = [[x, bot(z0), z0], [x, bot(ZB), ZB], [x, top(ZB, x), ZB], [x, top(z0, x), z0]];
    const uv = [[0, 0], [100, 0], [100, 30], [0, 30]];
    if (dir > 0) gb.quad(q[3], q[2], q[1], q[0], uv); else gb.quad(q[0], q[1], q[2], q[3], uv);
  }
  // screws with heads the size of stadiums
  const nrm = [0, CB, -SB], dirS = [0, SB, CB];
  for (const [k, x] of [-420, -255, -85, 85, 255, 420].entries()) {
    const z = 468;
    const o = [x, top(z, x), z];
    const F = new Frame(o, [1, 0, 0], nrm, dirS);
    gb.set(M.BRASS, [0.9, 0.82, 0.62], 0, k * 0.2);
    gb.lathe(F, 0, 0, [[52, 0], [51, 3], [46, 4.5], [43, 4.5]], 48);
    const ang = hash1(k * 3.7) * PI;
    const sf = F.sub(0, 4.5, 0, ang);
    gb.set(M.STEEL, [0.55, 0.62, 0.85], 0, k * 0.11);
    for (const side of [0, 1]) {
      const hf = new Frame(sf.p(0, 0, side ? -3.6 : 3.6), sf.x, sf.y, sf.z);
      const a0 = side ? PI / 2 : -PI / 2;
      gb.lathe(hf, 0, 0, [[40, 0], [40, 5], [36, 10], [27, 14], [14, 16.4], [0.1, 17]], 24, { a0, arc: PI });
      // slot wall
      const zz = 0;
      const prof = [[40, 0], [40, 5], [36, 10], [27, 14], [14, 16.4], [0, 17]];
      const wallPts = [];
      for (const [r, y] of prof) wallPts.push([r, y]);
      for (let j = 0; j < wallPts.length - 1; j++) {
        const [r0, y0] = wallPts[j], [r1, y1] = wallPts[j + 1];
        const a = hf.p(-r0, y0, zz), b = hf.p(r0, y0, zz), c2 = hf.p(r1, y1, zz), d = hf.p(-r1, y1, zz);
        if (side) gb.quad(a, b, c2, d, [[0, 0], [8, 0], [8, 4], [0, 4]]); else gb.quad(b, a, d, c2, [[0, 0], [8, 0], [8, 4], [0, 4]]);
      }
    }
  }
  return gb.build();
}

function buildCombBridge() {
  const gb = new GB();
  const bot = z => R_TIP + z * TB - 17;
  // brass ledge the comb is screwed to
  gb.set(M.AGED, [0.9, 0.84, 0.72], 0, 0.2);
  const z0 = 432, z1 = 545;
  const q = (x0, x1, za, zb, ya, yb) => {
    const A = [x0, bot(za) - ya, za], B = [x1, bot(za) - ya, za], C = [x1, bot(zb) - ya, zb], D = [x0, bot(zb) - ya, zb];
    const E = [x0, yb, za], F = [x1, yb, za], H = [x1, yb, zb], K = [x0, yb, zb];
    gb.quad(F, E, A, B, [[x1, 0], [x0, 0], [x0, 60], [x1, 60]]);
    gb.quad(K, H, C, D, [[x0, 0], [x1, 0], [x1, 60], [x0, 60]]);
    gb.quad(E, K, D, A, [[za, 0], [zb, 0], [zb, 60], [za, 60]]);
    gb.quad(H, F, B, C, [[zb, 0], [za, 0], [za, 60], [zb, 60]]);
    gb.quad(E, F, H, K, [[x0, za], [x1, za], [x1, zb], [x0, zb]]);
  };
  q(-502, 502, z0, z1, 0, 268);
  for (const x of [-470, -280, -95, 95, 280, 470]) {
    gb.set(M.AGED, [0.85, 0.76, 0.6], 0, 0.5);
    const F = new Frame([x, 0, (z0 + z1) / 2]);
    gb.box(F, 0, -70, 0, 64, 680, 84);
    gb.set(M.BRASS, [0.95, 0.88, 0.7]);
    gb.box(F, 0, 258, 0, 86, 22, 108);
    gb.box(F, 0, -390, 0, 100, 26, 120);
    gb.set(M.ENGRAVED, [0.9, 0.85, 0.75], 0, 0.3);
    gb.box(F, 0, -70, -45, 40, 560, 5);
  }
  gb.set(M.ENGRAVED, [0.85, 0.8, 0.68], 0, 0.7);
  gb.box(new Frame([0, 0, 0]), 0, 232, z0 - 3, 1000, 46, 5);
  return gb.build();
}

// ----------------------------------------------------------------- end plates
function buildEndPlates(gb) {
  for (const side of [-1, 1]) {
    const xi = side * 508, xo = side * 524;
    gb.set(M.ENGRAVED, [0.95, 0.88, 0.7], 0, side * 0.3);
    discFace(gb, xi, 24, 244, -side);
    gb.set(M.ENGRAVED, [0.8, 0.74, 0.6], 0, side * 0.7);
    discFace(gb, xo, 24, 244, side);
    gb.set(M.BRASS, [0.98, 0.9, 0.72], 0, 0.1);
    const F = axisFrame(0, 0, 0);
    // polished rim with stepped bead
    const a = Math.min(xi, xo), b = Math.max(xi, xo);
    gb.lathe(F, 0, 0, [[244, a], [247, a - 1.5], [250, a + 1], [250, b - 1], [247, b + 1.5], [244, b]], 256);
    for (const r of [206, 232, 118, 56]) {
      const s = -side;
      const prof = s > 0 ? [[r + 3, xi], [r + 2, xi + 2.4], [r - 2, xi + 2.4], [r - 3, xi]] : [[r - 3, xi], [r - 2, xi - 2.4], [r + 2, xi - 2.4], [r + 3, xi]];
      gb.lathe(F, 0, 0, prof, 160);
    }
    gb.lathe(F, 0, 0, side > 0 ? [[30, xi - 9], [30, xi]] : [[30, xi], [30, xi + 9]], 40);
    discFace(gb, xi - side * 9, 0, 30, -side, 40);
    // stairs and lift shafts carved up the cliff face (citizen scale)
    for (let k = 0; k < 14; k++) {
      const phi = k / 14 * TAU + (side > 0 ? 0.11 : 0.31);
      const F2 = cylFrame(xi - side * 1.55, phi, 0);
      if (k % 3 === 0) {
        // lift shaft
        gb.set(M.AGED, [0.8, 0.7, 0.5]);
        gb.box(F2, -side * 1.2, 23, -2.6, 1.2, 46, 0.5);
        gb.box(F2, -side * 1.2, 23, 2.6, 1.2, 46, 0.5);
        for (let h = 4; h < 46; h += 6) gb.box(F2, -side * 1.9, h, 0, 0.3, 0.3, 5.6);
        gb.set(M.BRASS, [1, 0.9, 0.7]); gb.box(F2, -side * 0.5, 46.4, 0, 4.6, 1.2, 7);
      } else {
        // switchback stair: landings and flights with treads
        const flights = 7, rise = 6.2, run = 11;
        for (let f = 0; f < flights; f++) {
          const dir = f % 2 ? -1 : 1;
          const h0 = f * rise;
          gb.set(M.ASHLAR, [0.85, 0.78, 0.65], 0, k * 0.1);
          for (let st = 0; st < 22; st++) {
            const z = dir * (-run / 2 + st / 22 * run);
            gb.box(F2, 0, h0 + st / 22 * rise + 0.14, z, 3.0, 0.28, run / 22 + 0.02);
          }
          gb.box(F2, 0, h0 + rise - 0.2, dir * (run / 2 + 1), 3.4, 0.45, 2.4);
          gb.set(M.BRASS, [0.9, 0.75, 0.45]);
          gb.beam(F2, [-side * 1.5, h0 + 1.1, -dir * run / 2], [-side * 1.5, h0 + rise + 1.1, dir * run / 2], 0.12);
          if (f % 2 === 0) { gb.set(M.EMIT, [1, 0.6, 0.24], 0, 0, 0); gb.sphere(F2, -side * 1.5, h0 + rise + 2, dir * (run / 2 + 1), 0.28, 6, 4); }
        }
      }
    }
  }
}

// ----------------------------------------------------------------------- mechanism
function buildMechanism(scene, cylGroup) {
  const mat = uberMaterial([]);
  const matCyl = uberMaterial(['CYL']);
  const matRoom = uberMaterial(['ROOM']);
  const dyn = {};

  // --- cylinder bedrock with the canal groove cut into the brass
  {
    const gb = new GB();
    gb.set(M.BEDROCK);
    cylStrip(gb, -508, CANAL.x0, 0, TAU, -0.15, { step: 0.0087 });
    cylStrip(gb, CANAL.x1, 508, 0, TAU, -0.15, { step: 0.0087 });
    cylStrip(gb, CANAL.x0, CANAL.x1, 0, TAU, -2.8, { step: 0.0087 });
    gb.set(M.ASHLAR, [0.62, 0.55, 0.44], 0, 0.6);
    cylWallX(gb, CANAL.x0, 0, TAU, -2.8, -0.12, 1);
    cylWallX(gb, CANAL.x1, 0, TAU, -2.8, -0.12, -1);
    gb.set(M.WATER);
    cylStrip(gb, CANAL.x0, CANAL.x1, 0, TAU, -0.95, { step: 0.0087 });
    makeMesh(gb.build(), matCyl, cylGroup);
  }
  { const gb = new GB(); buildEndPlates(gb); makeMesh(gb.build(), matCyl, cylGroup); }

  // --- arbor, great drive gear (turns with the cylinder), barrel pinion
  const D2 = { y: -150, z: -286 };                    // second arbor
  const D3 = { y: -25, z: -286 };                     // third arbor
  const BAR_C = { y: -200, z: 160 };                  // barrel arbor
  const psi = (dy, dz) => Math.atan2(dz, dy);
  const g12 = psi(D2.y, D2.z), g0b = psi(BAR_C.y, BAR_C.z);
  {
    const gb = new GB();
    gb.set(M.STEEL, [0.8, 0.82, 0.86]);
    gb.lathe(axisFrame(0, 0, 0), 0, 0, [[0.1, -640], [17, -640], [22, -632], [22, 700], [17, 708], [0.1, 708]], 40);
    makeMesh(gb.build(), mat, cylGroup);
    const great = wheel(null, 60, 9.5, 28, 24, 6, g12);
    great.set(M.BRASS, [0.95, 0.86, 0.66]);
    for (const x of [-15, 15]) great.lathe(axisFrame(x, 0, 0), 0, 0, [[250, -1.6], [253, -2.2], [262, -2.2], [265, 1.6], [262, 2.2], [253, 2.2]], 120);
    const gm = makeMesh(great.build(), mat, cylGroup); gm.position.set(540, 0, 0); gm.updateMatrix();
    const p0 = wheel(null, 16, 8, 26, 22, 0, g0b);
    const pm = makeMesh(p0.build(), mat, cylGroup); pm.position.set(604, 0, 0); pm.updateMatrix();
  }

  const spin = (geomBuilder, x, y, z, material = mat) => {
    const m = makeMesh(geomBuilder.build(), material, scene, { dynamic: true });
    m.position.set(x, y, z);
    return m;
  };
  const axle = (gb, x0, x1, r) => {
    gb.set(M.STEEL, [0.82, 0.83, 0.88]);
    gb.lathe(axisFrame(0, 0, 0), 0, 0, [[0.1, x0], [r, x0 + 2], [r, x1 - 2], [0.1, x1]], 24);
  };
  // second arbor: pinion meshing the great gear + wheel
  {
    const gb = wheel(null, 8, 9.5, 30, 12, 0, g12 + PI + TAU / 8 / 2);
    gb.set(M.STEEL, [0.82, 0.83, 0.88]); gb.lathe(axisFrame(0, 0, 0), 0, 0, [[9, -30], [9, 66]], 24);
    dyn.p2 = spin(gb, 540, D2.y, D2.z);
    const w = wheel(null, 40, 5, 20, 11, 5, 0);
    axle(w, -26, 40, 9);
    dyn.w2 = spin(w, 580, D2.y, D2.z);
  }
  {
    const p3 = wheel(null, 10, 5, 22, 8, 0, PI + TAU / 10 / 2);
    axle(p3, -24, 62, 7);
    dyn.p3 = spin(p3, 580, D3.y, D3.z);
    const ww = wheel(null, 28, 3.6, 14, 7, 4, 0);
    dyn.ww = spin(ww, 624, D3.y, D3.z);
  }
  // endless screw (worm) with the governor fan on top
  const WX = 624, WZ = D3.z - 50 - 8;
  {
    const ny = 520, na = 28;
    const pos = [], idx = [];
    const pitch = PI * 3.6;
    for (let j = 0; j <= ny; j++) {
      const y = -90 + j / ny * 380;
      for (let i = 0; i <= na; i++) {
        const a = i / na * TAU;
        let q = fract(y / pitch - a / TAU);
        const tri = clamp((1 - Math.abs(q - 0.5) * 2) * 1.8 - 0.35);
        const inThread = smooth(-62, -52, y) * (1 - smooth(18, 28, y));
        const r = 5.4 + 5.2 * tri * inThread;
        pos.push(r * Math.sin(a), y, r * Math.cos(a));
      }
    }
    for (let j = 0; j < ny; j++) for (let i = 0; i < na; i++) {
      const a = j * (na + 1) + i, b = a + na + 1;
      idx.push(a, a + 1, b + 1, a, b + 1, b);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx); g.computeVertexNormals();
    const gb = new GB(); gb.set(M.STEEL, [0.86, 0.84, 0.82]);
    gb.addThree(g, new THREE.Matrix4(), 20);
    dyn.worm = spin(gb, WX, 0, WZ);
  }
  {
    const gb = new GB();
    const F = new Frame([0, 0, 0]);
    gb.set(M.BRASS, [1, 0.9, 0.7]);
    gb.lathe(F, 0, 0, [[7, -22], [11, -16], [11, 40], [7, 46], [3, 58], [0.1, 60]], 24);
    for (const s of [-1, 1]) {
      gb.set(M.AGED, [0.92, 0.78, 0.52]);
      // curved paddle
      let prev = null;
      for (let i = 0; i <= 10; i++) {
        const u = i / 10, r = 11 + u * 59, bend = Math.sin(u * PI * 0.5) * 7;
        const p = [s * r, bend * s];
        if (prev) {
          const F2 = F;
          gb.quad(F2.p(prev[0], -20, prev[1]), F2.p(p[0], -20, p[1]), F2.p(p[0], 40, p[1]), F2.p(prev[0], 40, prev[1]), [[0, 0], [6, 0], [6, 60], [0, 60]]);
          gb.quad(F2.p(p[0], -20, p[1] - 1.6), F2.p(prev[0], -20, prev[1] - 1.6), F2.p(prev[0], 40, prev[1] - 1.6), F2.p(p[0], 40, p[1] - 1.6), [[0, 0], [6, 0], [6, 60], [0, 60]]);
          gb.quad(F2.p(prev[0], 40, prev[1]), F2.p(p[0], 40, p[1]), F2.p(p[0], 40, p[1] - 1.6), F2.p(prev[0], 40, prev[1] - 1.6), [[0, 0], [6, 0], [6, 2], [0, 2]]);
        }
        prev = p;
      }
      gb.set(M.STEEL, [0.8, 0.8, 0.86]);
      gb.box(F, s * 70, 10, s * 6.2, 3, 62, 3);
    }
    dyn.fan = spin(gb, WX, 305, WZ);
  }
  // governor cage and bearings
  {
    const gb = new GB();
    gb.set(M.AGED, [0.9, 0.78, 0.55], 0, 0.4);
    const F = new Frame([WX, 0, WZ]);
    gb.box(F, 36, -35, 0, 16, 810, 20);                    // standard
    gb.set(M.BRASS, [1, 0.9, 0.68]);
    for (const y of [-76, 52, 262]) gb.box(F, 18, y, 0, 42, 12, 22);
    gb.box(F, 18, 372, 0, 52, 10, 20); gb.box(F, 36, 372, 0, 18, 10, 24);
    for (const y of [-76, 52, 262, 372]) gb.lathe(F, 0, 0, [[12, y - 8], [14, y - 4], [14, y + 4], [12, y + 8]], 24);
    makeMesh(gb.build(), mat, scene);
  }
  // stop lever: swings into the fan as the spring dies
  {
    const gb = new GB();
    const F = new Frame([0, 0, 0]);
    gb.set(M.STEEL, [0.75, 0.78, 0.92]);
    gb.box(F, -52, 0, 0, 104, 7, 10);
    gb.box(F, -102, -12, 0, 8, 30, 8);
    gb.box(F, 40, 0, 0, 80, 7, 10);
    gb.set(M.BRASS, [1, 0.88, 0.62]);
    gb.lathe(F, 0, 0, [[13, -9], [15, -4], [15, 8], [6, 12], [0.1, 13]], 28);
    gb.sphere(F, 84, 0, 0, 12, 16, 10);
    dyn.lever = spin(gb, WX + 62, 356, WZ + 54);
    const g2 = new GB();
    g2.set(M.AGED, [0.85, 0.72, 0.5]);
    g2.box(new Frame([WX + 62, 0, WZ + 54]), 0, -33, 0, 18, 760, 18);
    makeMesh(g2.build(), mat, scene);
  }
  // spring barrel, coiled mainspring, ratchet and pawl
  {
    const drum = wheel(null, 48, 8, 30, 26, 0, g0b + PI + TAU / 48 / 2);
    const F = axisFrame(0, 0, 0);
    drum.set(M.AGED, [0.96, 0.82, 0.55], 0, 0.3);
    drum.lathe(F, 0, 0, [[150, 15], [150, 112], [146, 118], [136, 118], [134, 112], [134, 22]], 96);
    drum.set(M.BRASS, [1, 0.9, 0.66]);
    for (const x of [20, 66, 108]) drum.lathe(F, 0, 0, [[150, x - 3], [153.5, x - 1], [153.5, x + 1], [150, x + 3]], 96);
    // the coiled mainspring, visible through the open face
    drum.set(M.STEEL, [0.42, 0.52, 0.80]);
    const turns = 9, seg = turns * 60;
    let prev = null;
    for (let i = 0; i <= seg; i++) {
      const u = i / seg, a = u * turns * TAU, r = 34 + 98 * Math.pow(u, 0.85);
      const c = Math.cos(a), s = Math.sin(a);
      const p = [r * c, r * s];
      if (prev) {
        drum.quad([26, prev[0], prev[1]], [26, p[0], p[1]], [104, p[0], p[1]], [104, prev[0], prev[1]], [[0, 0], [5, 0], [5, 80], [0, 80]]);
        drum.quad([26, p[0] * 1.028, p[1] * 1.028], [26, prev[0] * 1.028, prev[1] * 1.028], [104, prev[0] * 1.028, prev[1] * 1.028], [104, p[0] * 1.028, p[1] * 1.028], [[0, 0], [5, 0], [5, 80], [0, 80]]);
        drum.quad([104, prev[0], prev[1]], [104, p[0], p[1]], [104, p[0] * 1.028, p[1] * 1.028], [104, prev[0] * 1.028, prev[1] * 1.028], [[0, 0], [5, 0], [5, 3], [0, 3]]);
      }
      prev = p;
    }
    dyn.barrel = spin(drum, 604, BAR_C.y, BAR_C.z);
    const arb = new GB();
    axle(arb, -20, 190, 20);
    // ratchet wheel (square arbor end), held by its pawl
    arb.set(M.STEEL, [0.78, 0.8, 0.92]);
    const sh = new THREE.Shape(); const nt = 18;
    for (let k = 0; k < nt; k++) {
      const a0 = k / nt * TAU, a1 = (k + 0.86) / nt * TAU;
      if (k === 0) sh.moveTo(46 * Math.cos(a0), 46 * Math.sin(a0)); else sh.lineTo(46 * Math.cos(a0), 46 * Math.sin(a0));
      sh.lineTo(60 * Math.cos(a1), 60 * Math.sin(a1));
    }
    const eg = new THREE.ExtrudeGeometry(sh, { depth: 14, bevelEnabled: false });
    const em = new THREE.Matrix4().makeBasis(V3(0, 1, 0), V3(0, 0, 1), V3(1, 0, 0)); em.setPosition(134, 0, 0);
    arb.addThree(eg, em);
    arb.set(M.BRASS, [1, 0.9, 0.7]); arb.box(new Frame([160, 0, 0]), 0, 0, 0, 24, 30, 30);
    dyn.ratchet = spin(arb, 604, BAR_C.y, BAR_C.z);
    const pawl = new GB();
    const PF = new Frame([0, 0, 0]);
    pawl.set(M.STEEL, [0.7, 0.74, 0.9]);
    pawl.beam(PF, [0, 0, 0], [0, -26, -62], 12);
    pawl.set(M.BRASS, [1, 0.9, 0.7]); pawl.lathe(axisFrame(0, 0, 0), 0, 0, [[10, -12], [11, 8], [5, 12], [0.1, 13]], 20);
    dyn.pawl = spin(pawl, 745, BAR_C.y + 82, BAR_C.z + 56);
  }
  // bearing blocks and gear plates
  {
    const gb = new GB();
    const F = new Frame([0, 0, 0]);
    const post = (x, y, z, w = 34, d = 74) => {
      gb.set(M.AGED, [0.9, 0.8, 0.58], 0, x * 0.001);
      gb.box(F, x, (y - 400) / 2, z, w, y + 400, d);
      gb.set(M.BRASS, [1, 0.9, 0.68]);
      gb.lathe(axisFrame(x, y, z), 0, 0, [[36, -w / 2 - 3], [42, -w / 2 + 3], [42, w / 2 - 3], [36, w / 2 + 3]], 36);
      gb.box(F, x, -393, z, w + 36, 16, d + 36);
      gb.set(M.STEEL, [0.75, 0.8, 0.95]);
      for (const dz of [-d / 2 - 6, d / 2 + 6]) gb.sphere(F, x, -386, z + dz, 11, 14, 6, 0.55);
    };
    post(-590, 0, 0); post(676, 0, 0);
    post(665, D2.y, D2.z, 22, 46); post(665, D3.y, D3.z, 20, 40);
    post(760, BAR_C.y, BAR_C.z, 26, 60);
    makeMesh(gb.build(), mat, scene);
  }
  // bedplate
  {
    const gb = new GB();
    const F = new Frame([0, 0, 0]);
    gb.set(M.AGED, [0.80, 0.72, 0.54], 0, 0.9);
    gb.box(F, 5, -420, 100, 1580, 40, 1000);
    gb.set(M.BRASS, [0.92, 0.82, 0.58]);
    for (const [x, z] of [[-740, -350], [740, -350], [-740, 560], [740, 560], [0, -350], [-300, 300], [300, 300]]) {
      gb.lathe(F, x, z, [[40, -400], [40, -394], [32, -386], [16, -382], [0.1, -381]], 32);
      gb.set(M.PAINT, [0.05, 0.035, 0.02]); gb.box(F.sub(x, -382, z, x * 0.013), 0, 0, 0, 54, 4, 8);
      gb.set(M.BRASS, [0.92, 0.82, 0.58]);
    }
    for (let i = 0; i < 3; i++) {
      gb.set(M.ENGRAVED, [0.8, 0.72, 0.55], 0, i * 0.3);
      gb.box(F, -480 + i * 480, -399, -180, 330, 3, 250);
    }
    makeMesh(gb.build(), mat, scene);
  }
  // comb
  dyn.teeth = [];
  const toothMat = uberMaterial(['TOOTH']);
  for (let i = 0; i < N_TEETH; i++) {
    const g = buildTooth(i);
    g.boundingSphere.radius += 14;
    const m = makeMesh(g, toothMat, scene);
    dyn.teeth.push(m);
  }
  makeMesh(buildCombBlock(), mat, scene);
  makeMesh(buildCombBridge(), mat, scene);

  buildCase(scene, mat, matRoom, dyn);

  dyn.update = (t, rot) => {
    const ph = rot !== undefined ? rot : Phi(t);
    cylGroup.rotation.x = -ph;
    cylGroup.updateMatrixWorld(true);
    dyn.p2.rotation.x = 7.5 * ph; dyn.w2.rotation.x = 7.5 * ph;
    dyn.p3.rotation.x = -30 * ph; dyn.ww.rotation.x = -30 * ph;
    dyn.worm.rotation.y = -28 * 30 * ph;
    dyn.fan.rotation.y = -28 * 30 * ph;
    dyn.barrel.rotation.x = ph / 3;
    // stop lever: held clear during the tune, catches the fan at the very end
    const tl = clamp((t - (STOP_T - 0.16)) / 0.14);
    const bounce = t > STOP_T - 0.02 ? Math.exp(-(t - STOP_T + 0.02) / 0.08) * Math.sin((t - STOP_T + 0.02) * 60) * 0.03 : 0;
    dyn.lever.rotation.y = 0.34 - 0.34 * tl * tl + bounce;
    dyn.ratchet.rotation.x = 0;
    dyn.pawl.rotation.x = 0;
    for (const m of [dyn.p2, dyn.w2, dyn.p3, dyn.ww, dyn.worm, dyn.fan, dyn.barrel, dyn.lever, dyn.ratchet, dyn.pawl]) { m.updateMatrix(); m.updateMatrixWorld(true); }
  };
  return dyn;
}

// ------------------------------------------------------------- the wooden case
function buildCase(scene, mat, matRoom, dyn) {
  const X = 800, ZB = -420, ZF = 640, TH = 90, FL = -480, RIM = 430, BOT = -530;
  const inner = new GB(), outer = new GB();
  const uvq = (w, h) => [[0, 0], [w, 0], [w, h], [0, h]];
  // inner walls (strata of walnut, lit by the city's own sun)
  inner.set(M.WALNUT, [1, 0.95, 0.9], 0, 0.13);
  inner.quad([-X, FL, ZB], [X, FL, ZB], [X, RIM, ZB], [-X, RIM, ZB], uvq(2 * X, RIM - FL));
  inner.set(M.WALNUT, [1, 0.95, 0.9], 0, 0.47);
  inner.quad([X, FL, ZF], [-X, FL, ZF], [-X, RIM, ZF], [X, RIM, ZF], uvq(2 * X, RIM - FL));
  inner.set(M.WALNUT, [1, 0.95, 0.9], 0, 0.71);
  inner.quad([-X, FL, ZF], [-X, FL, ZB], [-X, RIM, ZB], [-X, RIM, ZF], uvq(ZF - ZB, RIM - FL));
  inner.set(M.WALNUT, [1, 0.95, 0.9], 0, 0.29);
  inner.quad([X, FL, ZB], [X, FL, ZF], [X, RIM, ZF], [X, RIM, ZB], uvq(ZF - ZB, RIM - FL));
  inner.set(M.WALNUT, [0.55, 0.5, 0.48], 0, 0.9);
  inner.quad([-X, FL, ZF], [X, FL, ZF], [X, FL, ZB], [-X, FL, ZB], uvq(2 * X, ZF - ZB));
  // brass string inlay inside, below the rim
  inner.set(M.BRASS, [0.95, 0.82, 0.55]);
  for (const y of [RIM - 34, RIM - 62]) {
    inner.box(WORLD, 0, y, ZB + 2, 2 * X, 6, 4);
    inner.box(WORLD, 0, y, ZF - 2, 2 * X, 6, 4);
    inner.box(WORLD, -X + 2, y, (ZB + ZF) / 2, 4, 6, ZF - ZB);
    inner.box(WORLD, X - 2, y, (ZB + ZF) / 2, 4, 6, ZF - ZB);
  }
  makeMesh(inner.build(), mat, scene, { cast: false });

  // outer faces and rim (lit by the room)
  const xo = X + TH, zb = ZB - TH, zf = ZF + TH;
  outer.set(M.WALNUT, [0.95, 0.85, 0.8], 0, 0.55);
  outer.quad([-xo, BOT, zf], [xo, BOT, zf], [xo, RIM, zf], [-xo, RIM, zf], uvq(2 * xo, RIM - BOT));
  outer.quad([xo, BOT, zb], [-xo, BOT, zb], [-xo, RIM, zb], [xo, RIM, zb], uvq(2 * xo, RIM - BOT));
  outer.set(M.WALNUT, [0.95, 0.85, 0.8], 0, 0.81);
  outer.quad([xo, BOT, zf], [xo, BOT, zb], [xo, RIM, zb], [xo, RIM, zf], uvq(zf - zb, RIM - BOT));
  outer.quad([-xo, BOT, zb], [-xo, BOT, zf], [-xo, RIM, zf], [-xo, RIM, zb], uvq(zf - zb, RIM - BOT));
  // rim top with moulding
  outer.set(M.WALNUT, [1.0, 0.9, 0.85], 0, 0.2);
  outer.quad([-xo, RIM, zf], [xo, RIM, zf], [X, RIM, ZF], [-X, RIM, ZF], uvq(2 * xo, TH));
  outer.quad([xo, RIM, zb], [-xo, RIM, zb], [-X, RIM, ZB], [X, RIM, ZB], uvq(2 * xo, TH));
  outer.quad([xo, RIM, zf], [xo, RIM, zb], [X, RIM, ZB], [X, RIM, ZF], uvq(zf - zb, TH));
  outer.quad([-xo, RIM, zb], [-xo, RIM, zf], [-X, RIM, ZF], [-X, RIM, ZB], uvq(zf - zb, TH));
  const loop = (y, h, d, matId, color) => {
    outer.set(matId, color, 0, 0.33);
    outer.box(WORLD, 0, y, zf + d / 2, 2 * xo + 2 * d, h, d);
    outer.box(WORLD, 0, y, zb - d / 2, 2 * xo + 2 * d, h, d);
    outer.box(WORLD, xo + d / 2, y, (zb + zf) / 2, d, h, zf - zb);
    outer.box(WORLD, -xo - d / 2, y, (zb + zf) / 2, d, h, zf - zb);
  };
  loop(RIM - 14, 28, 22, M.WALNUT, [1, 0.88, 0.8]);
  loop(BOT + 36, 72, 26, M.WALNUT, [0.8, 0.7, 0.66]);
  loop(RIM - 56, 9, 5, M.BRASS, [1, 0.86, 0.56]);
  loop(RIM - 88, 4, 4, M.BRASS, [1, 0.86, 0.56]);
  loop(BOT + 100, 9, 5, M.BRASS, [1, 0.86, 0.56]);
  // inlaid brass: lozenges, curls and stars on the long faces and sides
  const motif = (F, w) => {
    outer.set(M.BRASS, [1, 0.84, 0.52]);
    const diamond = (cx, cy, a, b) => {
      outer.quad(F.p(cx - a, cy, 3), F.p(cx, cy - b, 3), F.p(cx + a, cy, 3), F.p(cx, cy + b, 3), [[0, 0], [8, 0], [8, 8], [0, 8]]);
    };
    const arc = (cx, cy, r, a0, a1, t) => {
      for (let i = 0; i < 18; i++) {
        const p = a0 + (a1 - a0) * i / 18, q = a0 + (a1 - a0) * (i + 1) / 18;
        const tp = t * (1 - i / 22), tq = t * (1 - (i + 1) / 22);
        const rp = r * (1 - i / 30), rq = r * (1 - (i + 1) / 30);
        const c = (ang, rr) => F.p(cx + Math.cos(ang) * rr, cy + Math.sin(ang) * rr, 3);
        if (a1 > a0) outer.quad(c(p, rp), c(p, rp + tp), c(q, rq + tq), c(q, rq), [[0, 0], [4, 0], [4, 4], [0, 4]]);
        else outer.quad(c(p, rp + tp), c(p, rp), c(q, rq), c(q, rq + tq), [[0, 0], [4, 0], [4, 4], [0, 4]]);
      }
    };
    diamond(0, 0, 58, 96); diamond(-110, 0, 22, 36); diamond(110, 0, 22, 36);
    for (let k = 0; k < 8; k++) { const a = k / 8 * TAU; diamond(Math.cos(a) * 128 * 0.62, Math.sin(a) * 128, 9, 9); }
    for (const sx of [-1, 1]) {
      for (const sy of [-1, 1]) {
        arc(sx * 190, sy * 56, 62, sx > 0 ? PI : 0, sx > 0 ? PI - sy * 4.2 : sy * 4.2, 9);
        arc(sx * 318, sy * 30, 40, sx > 0 ? PI : 0, sx > 0 ? PI + sy * 4.4 : -sy * 4.4, 7);
        diamond(sx * (w / 2 - 70), sy * 150, 20, 20);
      }
      diamond(sx * 420, 0, 46, 14); diamond(sx * 500, 0, 12, 12);
    }
    const bx = w / 2 - 34;
    for (const yy of [-188, 188]) { outer.quad(F.p(-bx, yy - 3, 3), F.p(bx, yy - 3, 3), F.p(bx, yy + 3, 3), F.p(-bx, yy + 3, 3), [[0, 0], [60, 0], [60, 4], [0, 4]]); }
    for (const xx of [-bx, bx]) outer.quad(F.p(xx - 3, -185, 3), F.p(xx + 3, -185, 3), F.p(xx + 3, 185, 3), F.p(xx - 3, 185, 3), [[0, 0], [4, 0], [4, 60], [0, 60]]);
  };
  const cy = (RIM - 88 + BOT + 100) / 2;
  motif(new Frame([0, cy, zf]), 2 * xo);
  motif(new Frame([0, cy, zb], [-1, 0, 0], [0, 1, 0], [0, 0, -1]), 2 * xo);
  motif(new Frame([xo, cy, (zb + zf) / 2], [0, 0, -1], [0, 1, 0], [1, 0, 0]), zf - zb);
  motif(new Frame([-xo, cy, (zb + zf) / 2], [0, 0, 1], [0, 1, 0], [-1, 0, 0]), zf - zb);
  // brass corner mounts and bun feet
  outer.set(M.ENGRAVED, [1, 0.86, 0.56], 0, 0.5);
  for (const sx of [-1, 1]) for (const [z, sz] of [[zf, 1], [zb, -1]]) {
    for (const [y, h] of [[RIM - 40, 82], [BOT + 55, 112]]) {
      outer.box(WORLD, sx * (xo - 35), y, z + sz * 15, 130, h, 30);
      outer.box(WORLD, sx * (xo + 15), y, z - sz * 50, 30, h, 100);
    }
    outer.set(M.BRASS, [0.95, 0.8, 0.5]);
    outer.sphere(WORLD, sx * (xo - 40), BOT - 6, z - sz * 40, 52, 24, 12, 0.48);
    outer.set(M.ENGRAVED, [1, 0.86, 0.56], 0, 0.5);
  }
  // key escutcheon
  outer.set(M.BRASS, [1, 0.85, 0.54]);
  outer.lathe(axisFrame(xo, -200, 160), 0, 0, [[74, 0], [70, 8], [42, 12], [38, 20], [20, 22]], 40);
  makeMesh(outer.build(), matRoom, scene, { cast: false });

  // winding key
  {
    const gb = new GB();
    gb.set(M.BRASS, [1, 0.87, 0.58]);
    gb.lathe(axisFrame(0, 0, 0), 0, 0, [[0.1, -150], [18, -148], [18, 74], [26, 82], [26, 96], [14, 104]], 28);
    for (const s of [-1, 1]) {
      const tg = new THREE.TorusGeometry(58, 17, 16, 44);
      const m = new THREE.Matrix4().makeBasis(V3(0, 0, 1), V3(0, 1, 0), V3(-1, 0, 0));
      m.setPosition(128, s * 78, 0);
      const sm = new THREE.Matrix4().makeScale(1.0, 0.92, 1.22);
      tg.applyMatrix4(sm);
      gb.addThree(tg, m, 40);
    }
    gb.box(WORLD, 122, 0, 0, 30, 54, 44);
    dyn.key = makeMesh(gb.build(), matRoom, scene, { dynamic: true, cast: false });
    dyn.key.position.set(xo + 8, -200, 160);
    dyn.key.rotation.x = 0.5;
    dyn.key.updateMatrix();
  }

  // the open lid, leaning back, with a night sky of brass stars inside
  {
    const gb = new GB(), deco = new GB();
    const D = zf - zb, T = 66;
    const F = new Frame([0, 0, 0]);
    gb.set(M.WALNUT, [0.95, 0.85, 0.8], 0, 0.4);
    gb.box(F, 0, T / 2, D / 2, 2 * xo, T, D);
    gb.set(M.WALNUT, [1.05, 0.92, 0.85], 0, 0.05);
    for (const [cx, cz, sx, sz] of [[0, 36, 2 * xo, 72], [0, D - 36, 2 * xo, 72], [-xo + 36, D / 2, 72, D - 144], [xo - 36, D / 2, 72, D - 144]]) gb.box(F, cx, -12, cz, sx, 24, sz);
    // velvet night panel
    deco.set(M.CLOTH, [0.030, 0.045, 0.14], 0, 0, 0);
    deco.quad([-xo + 72, -2, 72], [xo - 72, -2, 72], [xo - 72, -2, D - 72], [-xo + 72, -2, D - 72], uvq(2 * xo - 144, D - 144), [0, -1, 0]);
    deco.set(M.BRASS, [1, 0.84, 0.52]);
    for (const [x0, x1, z0, z1] of [[-xo + 92, xo - 92, 92, 98], [-xo + 92, xo - 92, D - 98, D - 92], [-xo + 92, -xo + 98, 98, D - 98], [xo - 98, xo - 92, 98, D - 98]])
      deco.box(F, (x0 + x1) / 2, -5, (z0 + z1) / 2, x1 - x0, 6, z1 - z0);
    const star = (cx, cz, r, pts = 5) => {
      for (let k = 0; k < pts * 2; k++) {
        const a0 = k / (pts * 2) * TAU, a1 = (k + 1) / (pts * 2) * TAU;
        const r0 = k % 2 ? r * 0.42 : r, r1 = k % 2 ? r : r * 0.42;
        deco.triP([cx, -7, cz], [cx + Math.sin(a1) * r1, -7, cz + Math.cos(a1) * r1], [cx + Math.sin(a0) * r0, -7, cz + Math.cos(a0) * r0], [[0, 0], [4, 0], [4, 4]]);
      }
    };
    const rnd = mulberry32(77);
    for (let k = 0; k < 46; k++) star(-xo + 150 + rnd() * (2 * xo - 300), 150 + rnd() * (D - 300), 9 + rnd() * rnd() * 30, rnd() > 0.8 ? 8 : 5);
    // crescent moon
    for (let i = 0; i < 40; i++) {
      const a0 = -2.2 + i / 40 * 4.4, a1 = -2.2 + (i + 1) / 40 * 4.4;
      const outerP = a => [-330 + Math.cos(a) * 150, -8, D * 0.62 + Math.sin(a) * 150];
      const innerP = a => { const u = (a + 2.2) / 4.4; const w = Math.sin(u * PI); const o = outerP(a); return [o[0] - Math.cos(a) * 66 * w, -8, o[2] - Math.sin(a) * 66 * w]; };
      deco.quad(outerP(a0), outerP(a1), innerP(a1), innerP(a0), uvq(10, 10), [0, -1, 0]);
    }
    const lidMat = uberMaterial(['ROOM'], { double: true });
    const g = new THREE.Group();
    g.position.set(0, RIM + 4, zb);
    g.rotation.x = -110 * PI / 180;
    g.updateMatrix(); g.updateMatrixWorld(true);
    makeMesh(gb.build(), matRoom, g, { cast: false });
    makeMesh(deco.build(), lidMat, g, { cast: false });
    scene.add(g);
    const hinge = new GB();
    hinge.set(M.BRASS, [1, 0.86, 0.56]);
    for (const x of [-560, 560]) hinge.lathe(axisFrame(x, RIM + 6, zb - 4), 0, 0, [[0.1, -90], [16, -90], [16, -32], [12, -30], [12, -28], [16, -26], [16, 26], [12, 28], [12, 30], [16, 32], [16, 90], [0.1, 90]], 24);
    makeMesh(hinge.build(), matRoom, scene, { cast: false });
  }

  // glass inner lid on its brass frame: the city's sky ceiling
  {
    const GY = 408;
    const gb = new GB();
    gb.set(M.BRASS, [0.98, 0.85, 0.58]);
    gb.box(WORLD, 0, GY, ZB + 11, 2 * X, 14, 22);
    gb.box(WORLD, 0, GY, ZF - 11, 2 * X, 14, 22);
    gb.box(WORLD, -X + 11, GY, (ZB + ZF) / 2, 22, 14, ZF - ZB - 44);
    gb.box(WORLD, X - 11, GY, (ZB + ZF) / 2, 22, 14, ZF - ZB - 44);
    gb.box(WORLD, 515, GY, (ZB + ZF) / 2, 10, 10, ZF - ZB - 44);
    makeMesh(gb.build(), mat, scene, { cast: false });
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(2 * X - 40, ZF - ZB - 40), new THREE.ShaderMaterial({
      uniforms: { uSunDir: G.uSunDir, uOpacity: { value: 1 } },
      transparent: true, depthWrite: false, side: THREE.DoubleSide,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: `varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
      fragmentShader: `uniform vec3 uSunDir; uniform float uOpacity; varying vec3 vW;
        float h21(vec2 p){ vec3 p3=fract(vec3(p.xyx)*.1031); p3+=dot(p3,p3.yzx+33.33); return fract((p3.x+p3.y)*p3.z); }
        float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x), f.y); }
        void main(){
          vec3 V = normalize(cameraPosition - vW); vec3 n = vec3(0., sign(cameraPosition.y - vW.y), 0.);
          float nv = max(dot(n,V), 0.);
          float F = .035 + .965*pow(1.-nv, 5.);
          vec3 R = reflect(-V,n);
          // reflections of the window and lamp sliding on the pane
          vec3 refl = vec3(.10,.11,.17) + vec3(1.6,.85,.42)*pow(max(dot(R,vec3(-.8,.395,-.452)),0.),40.)
                    + vec3(1.4,.8,.36)*pow(max(dot(R,vec3(.62,.383,.685)),0.),120.);
          float streak = smoothstep(.55,.85, vn(vec2((vW.x + vW.z*1.6)*.006, vW.x*.0008)));
          float dust = step(.9965, h21(floor(vW.xz*.45))) * .5;
          float edge = smoothstep(26., 0., min(780.-abs(vW.x), 505.-abs(vW.z-110.)));
          float a = (F*.8 + .012 + streak*.012) * uOpacity;
          vec3 c = refl*F*(.7+streak*.6) + vec3(.10,.09,.08)*(streak*.05 + dust*.3) + vec3(.25,.35,.30)*edge*.25;
          // the pane is not there at the instant the lens passes through it
          float h = cameraPosition.y - vW.y;
          float thru = h > 0. ? smoothstep(6., 170., h) : smoothstep(6., 45., -h);
          gl_FragColor = vec4(c*uOpacity*thru, a*thru);
        }`,
    }));
    glass.rotation.x = -PI / 2;
    glass.position.set(0, GY, (ZB + ZF) / 2);
    glass.updateMatrix(); glass.matrixAutoUpdate = false;
    glass.userData.cast = false;
    glass.renderOrder = 10;
    scene.add(glass);
    dyn.glass = glass;
  }
}
