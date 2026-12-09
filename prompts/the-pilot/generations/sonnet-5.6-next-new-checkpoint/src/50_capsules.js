// ---------------------------------------------------------------------------
// cockpit capsules. Capsule k lives in the head of mech k. Capsule units:
// interior radius 10; the pilot (mech k-1, 10 units tall) sits inside it.
// ---------------------------------------------------------------------------
const P_HEAD = V3(0, 1.0, -2.0);        // pilot head centre in capsule space
const PELVIS = V3(0, -3.35, -2.0);      // pilot pelvis
const FLOOR_Y = -6.2;
const CANOPY = [null,
  { mer: 12, ribW: 0.0122, seedT: 3 },
  { mer: 18, ribW: 0.008, seedT: 11 },
  { mer: 24, ribW: 0.0065, seedT: 23 },
  { mer: 32, ribW: 0.005, seedT: 37 }];

const sph = (az, el, r) => V3(Math.sin(az) * Math.cos(el) * r, Math.sin(el) * r, Math.cos(az) * Math.cos(el) * r);
function opaqueAt(az, el) {
  const a = Math.abs(az);
  if (Math.sin(el) < -0.64) return true;
  if (a > 2.72 && el < 0.80) return true;
  if (el > 0.95 && a > 1.9) return true;
  return false;
}

// curved wall panel on a sphere
function pPanel(az0, az1, el0, el1, r, t, nu, nv, inward) {
  const P = new Prim();
  const face = (rad, sign, e) => {
    const rows = [];
    for (let j = 0; j <= nv; j++) {
      const el = lerp(el0, el1, j / nv), row = [];
      for (let i = 0; i <= nu; i++) {
        const az = lerp(az0, az1, i / nu), p = sph(az, el, rad), n = sph(az, el, sign);
        row.push(P.v(p.x, p.y, p.z, n.x, n.y, n.z, e));
      }
      rows.push(row);
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) P.quad(rows[j][i], rows[j][i + 1], rows[j + 1][i + 1], rows[j + 1][i]);
  };
  face(inward ? r : r + t, inward ? -1 : 1, 0);
  // bevelled rim
  const edge = (pts, nrm) => {
    for (let i = 0; i < pts.length - 1; i++) {
      const [a0, e0] = pts[i], [a1, e1] = pts[i + 1];
      const f = inward ? r : r + t, back = inward ? r + t * 0.6 : r + t * 0.4;
      const p0 = sph(a0, e0, f), p1 = sph(a1, e1, f), q0 = sph(a0, e0, back), q1 = sph(a1, e1, back);
      const n = nrm.clone();
      const v0 = P.v(p0.x, p0.y, p0.z, n.x, n.y, n.z, 1), v1 = P.v(p1.x, p1.y, p1.z, n.x, n.y, n.z, 1);
      const v2 = P.v(q1.x, q1.y, q1.z, n.x, n.y, n.z, 1), v3 = P.v(q0.x, q0.y, q0.z, n.x, n.y, n.z, 1);
      P.quad(v0, v1, v2, v3);
    }
  };
  const am = (az0 + az1) / 2, em = (el0 + el1) / 2;
  const tAz = V3(Math.cos(am), 0, -Math.sin(am)), tEl = V3(-Math.sin(am) * Math.sin(em), Math.cos(em), -Math.cos(am) * Math.sin(em));
  const line = (f) => Array.from({ length: 4 }, (_, i) => f(i / 3));
  edge(line((u) => [lerp(az0, az1, u), el0]), tEl.clone().negate());
  edge(line((u) => [lerp(az0, az1, u), el1]), tEl);
  edge(line((u) => [az0, lerp(el0, el1, u)]), tAz.clone().negate());
  edge(line((u) => [az1, lerp(el0, el1, u)]), tAz);
  return P;
}

function arcPoints(fn, a, b, n) { return Array.from({ length: n + 1 }, (_, i) => fn(lerp(a, b, i / n))); }

// ---------------------------------------------------------------- shell + canopy
function buildWalls(k, zm, mt, seed) {
  const b = new Builder(seed), r = rng(seed);
  const daz = [0, 15, 11.25, 9, 7.5][k] * DEG, del = [0, 12, 9, 7.5, 6][k] * DEG;
  const naz = Math.round(TAU / daz);
  for (let i = 0; i < naz; i++) {
    for (let el = -PI / 2 + del * 0.5; el < PI / 2 - 0.02; el += del) {
      const az = -PI + (i + 0.5) * daz;
      if (!opaqueAt(az, el)) continue;
      if (Math.sin(el) < -0.72) continue; // below the deck
      const g = 0.0045 * (1 + r());
      const u = r();
      const mat = u < 0.46 ? mt.main2 : u < 0.62 ? mt.main : u < 0.82 ? mt.gun : u < 0.9 ? mt.accent : u < 0.95 ? mt.dark : mt.stripe;
      const rr = 10.04 + r() * 0.18;
      b.add(pPanel(az - daz / 2 + g, az + daz / 2 - g, el - del / 2 + g, Math.min(el + del / 2 - g, PI / 2 - 0.01), rr, 0.3, 4, 4, true), null, mat);
      // detail mounted on the panel
      const c = sph(az, el, rr - 0.02), n = c.clone().normalize().negate();
      const tu = V3(Math.cos(az), 0, -Math.sin(az)), tv = new THREE.Vector3().crossVectors(n, tu).normalize();
      const hu = daz * Math.max(0.2, Math.cos(el)) * 10 * 0.42, hv = del * 10 * 0.42;
      if (r() < 0.8) greebleFace(b, r, mt, c, tu.clone().multiplyScalar(hu), tv.clone().multiplyScalar(hv), n, 3 + ((r() * 6) | 0), [0, 0.34, 0.2, 0.15, 0.12][k]);
      for (const su of [-1, 1]) for (const sv of [-1, 1]) b.bolt(c.clone().addScaledVector(tu, su * hu * 0.92).addScaledVector(tv, sv * hv * 0.92), n, [0, 0.045, 0.028, 0.02, 0.016][k], mt.steel);
      if (r() < 0.24) {
        const col = [[1, 0.75, 0.42], [0.4, 0.85, 1], [1, 0.45, 0.1], [1, 0.2, 0.7], [0.5, 1, 0.6]][(r() * r() * 5) | 0];
        const lw = hu * (0.5 + r() * 0.6);
        b.box(lw * 2, hv * 0.07, 0.07, 0.02, frameZ(c.clone().addScaledVector(n, 0.07).addScaledVector(tv, (r() - 0.5) * hv), n, tv), emit(col, 3.5 + r() * 4));
        b.box(lw * 2.1, hv * 0.12, 0.05, 0.015, frameZ(c.clone().addScaledVector(n, 0.03), n, tv), mt.dark);
      }
    }
  }
  return b.mesh(zm, 'walls');
}

function buildFrame(k, zm, mt, seed) {
  const b = new Builder(seed), r = rng(seed);
  const C = CANOPY[k];
  const seg = TAU / C.mer;
  const rr = C.ribW * 10 * 0.85;
  const R = 10.02;
  // the giant's canopy is framed in its violet, not its pearl white
  const rib = (pts, rad) => b.tube(pts, k === 4 ? rad * 1.25 : rad, 8, Math.max(8, pts.length * 2), k === 4 ? mt.accentPlain : mt.main);
  const clip = (fnAt, a, b0, n) => {
    // split an arc into runs that lie on the glass
    let run = [];
    const flush = () => { if (run.length > 1) rib(run, rr); run = []; };
    for (let i = 0; i <= n; i++) {
      const [az, el] = fnAt(lerp(a, b0, i / n));
      if (opaqueAt(az, el)) { flush(); continue; }
      run.push(sph(az, el, R));
    }
    flush();
  };
  for (let m = 0; m < C.mer; m++) {
    let az = (m + 0.5) * seg; if (az > PI) az -= TAU;
    clip((el) => [az, el], -0.72, 1.33, 48);
    for (const el of [-0.62, -0.24, 0.2, 0.7, 1.16]) {
      if (opaqueAt(az, el)) continue;
      const p = sph(az, el, R - rr * 0.6);
      const n = p.clone().normalize().negate();
      b.add(pCyl(rr * 1.9, rr * 1.4, 8, rr * 0.2), frameY(p, n), mt.gun);
      b.boltCircle(p.clone().addScaledVector(n, rr * 0.75), n, rr * 1.2, 6, rr * 0.24, mt.chrome);
    }
    // little clamps along the rib
    for (let i = 0; i < 18; i++) {
      const el = -0.6 + i * 0.1;
      if (opaqueAt(az, el)) continue;
      b.add(pBox(rr * 2.6, rr * 0.7, rr * 2.6, rr * 0.2), frameY(sph(az, el, R), V3(-Math.sin(az) * Math.sin(el), Math.cos(el), -Math.cos(az) * Math.sin(el))), i % 4 === 0 ? mt.accentPlain : mt.steel);
    }
  }
  for (const el of [-0.24, 0.2, 0.7, 1.16]) clip((az) => [az, el], -PI, PI, 144);
  clip((az) => [az, 1.37], -PI, PI, 64);
  // heavy rim where glass meets structure
  const rim = (pts, rad) => { b.tube(pts, rad, 12, pts.length * 3, mt.gun); b.tube(pts.map((p) => p.clone().multiplyScalar(0.985)), rad * 0.45, 8, pts.length * 3, mt.accentPlain); };
  rim(arcPoints((az) => sph(az, -0.695, 10.0), -PI, PI, 72), 0.2);
  for (const s of [-1, 1]) {
    rim(arcPoints((el) => sph(s * 2.72, el, 10.0), -0.69, 0.80, 20), 0.2);
    rim(arcPoints((el) => sph(s * 1.9, el, 10.0), 0.96, 1.3, 10), 0.16);
    rim(arcPoints((az) => sph(s * az, 0.955, 10.0), 1.9, PI, 20), 0.16);
    rim(arcPoints((az) => sph(s * az, 0.80, 10.0), 2.72, PI, 8), 0.16);
  }
  // bolted flange all round the rim
  for (let i = 0; i < 180; i++) {
    const az = -PI + (i / 180) * TAU;
    const p = sph(az, -0.665, 9.86);
    b.bolt(p, p.clone().normalize().negate(), 0.05, mt.chrome);
    if (i % 6 === 3) {
      const q = sph(az, -0.645, 9.74);
      b.add(pSphere(0.07, 10, 6), M(q.x, q.y, q.z), emit([[1, 0.68, 0.25], [0.2, 0.9, 1], [1, 0.25, 0.65]][(i / 6) % 3 | 0], 5));
    }
  }
  return b.mesh(zm, 'frame');
}

// exterior of the head: armour, sensors, floodlights, masts
function buildShell(k, zm, mt, seed, opts = {}) {
  const b = new Builder(seed), r = rng(seed);
  const R = 10.6;
  const daz = [0, 12, 9, 7.5, 6][k] * DEG, del = [0, 10, 7.5, 6, 5][k] * DEG;
  const naz = Math.round(TAU / daz);
  for (let i = 0; i < naz; i++) {
    for (let el = -PI / 2 + del * 0.6; el < PI / 2 - 0.02; el += del) {
      const az = -PI + (i + 0.5) * daz;
      if (!opaqueAt(az, el)) continue;
      const u = r();
      const mat = u < 0.62 ? mt.main : u < 0.76 ? mt.accent : u < 0.9 ? mt.main2 : u < 0.95 ? mt.stripe : mt.gun;
      const g = 0.004;
      const rr = R + (r() < 0.15 ? 0.25 : 0) + r() * 0.05;
      b.add(pPanel(az - daz / 2 + g, az + daz / 2 - g, el - del / 2 + g, Math.min(el + del / 2 - g, PI / 2 - 0.01), 10.34, rr - 10.34 + 0.12, 4, 4, false), null, mat);
      const c = sph(az, el, rr + 0.14), n = c.clone().normalize();
      const tu = V3(Math.cos(az), 0, -Math.sin(az)), tv = new THREE.Vector3().crossVectors(n, tu).normalize();
      const hu = daz * Math.max(0.2, Math.cos(el)) * 10 * 0.42, hv = del * 10 * 0.42;
      if (r() < 0.55) greebleFace(b, r, mt, c, tu.clone().multiplyScalar(hu), tv.clone().multiplyScalar(hv), n, 2 + ((r() * 4) | 0), [0, 0.3, 0.2, 0.15, 0.12][k]);
      if (r() < [0, 0.1, 0.5, 0.7, 0.85][k]) {
        // a small upright block of lit windows: the scale cue (long rows of lights read as writing)
        const ws = [0, 0.1, 0.05, 0.03, 0.022][k];
        const cols = 2 + ((r() * 2) | 0), tall = 2 + ((r() * 4) | 0), col = r() < 0.75 ? [1, 0.76, 0.42] : [0.55, 0.85, 1];
        const offu = (r() - 0.5) * hu * 1.2, offv = (r() - 0.5) * hv * 1.0;
        for (let i2 = 0; i2 < cols; i2++) for (let j2 = 0; j2 < tall; j2++) b.box(ws * 0.75, ws * 1.0, ws * 0.5, ws * 0.1, frameZ(c.clone().addScaledVector(tu, offu + i2 * ws * 1.6).addScaledVector(tv, offv + j2 * ws * 1.8), n, tv), emit(col, 4 + r() * 4));
      }
    }
  }
  // armoured collar around the canopy opening, with sensor lenses and floods
  const lensAt = (az, el, rr, col) => {
    const p = sph(az, el, 10.45), n = p.clone().normalize().lerp(V3(0, 0, 1), 0.65).normalize();
    b.add(pCyl(rr * 1.35, rr * 1.7, 28, rr * 0.2), frameY(p, n), mt.main);
    b.add(pRing(rr * 1.16, rr * 0.82, rr * 0.5, 28, rr * 0.1), frameY(p.clone().addScaledVector(n, rr * 0.95), n), mt.gun);
    b.add(pRing(rr * 0.86, rr * 0.68, rr * 0.25, 28, rr * 0.05), frameY(p.clone().addScaledVector(n, rr * 1.05), n), mt.gold);
    b.add(pCyl(rr * 0.7, rr * 0.2, 28, rr * 0.03), frameY(p.clone().addScaledVector(n, rr * 0.8), n), emit(col, 3, MAT.GLOW));
    b.add(pSphere(rr * 0.28, 16, 8), frameY(p.clone().addScaledVector(n, rr * 0.85), n), emit(col, 12));
    b.boltCircle(p.clone().addScaledVector(n, rr * 0.9), n, rr * 1.22, 12, rr * 0.07, mt.chrome);
  };
  const eyeCol = [[0.05, 0.9, 1.0], [1.0, 0.62, 0.05], [0.1, 1.0, 0.55], [1.0, 0.25, 0.1], [0.55, 0.25, 1.0]][k];
  for (const s of [-1, 1]) {
    lensAt(s * 0.62, 1.05, 0.7, eyeCol);
    lensAt(s * 0.25, 1.22, 0.34, eyeCol);
    lensAt(s * 1.42, 0.9, 0.42, eyeCol);
    // cheek hubs
    const p = sph(s * 2.86, 0.05, 11.2);
    b.cyl(2.3, 1.1, 48, 0.2, mmul(M(s * 10.75, -1.0, -3.6), M(0, 0, 0, 0, 0, PI / 2)), mt.gun);
    b.ring(1.9, 1.35, 0.5, 48, 0.1, mmul(M(s * 11.4, -1.0, -3.6), M(0, 0, 0, 0, 0, PI / 2)), mt.accent);
    b.boltCircle(V3(s * 11.67, -1.0, -3.6), V3(s, 0, 0), 1.62, 24, 0.12, mt.chrome);
    b.cyl(0.9, 0.5, 32, 0.1, mmul(M(s * 11.45, -1.0, -3.6), M(0, 0, 0, 0, 0, PI / 2)), mt.main);
    for (let i = 0; i < 4; i++) hose(b, mt, [V3(s * 11.0, -3.0 - i * 0.2, -3.0 - i * 0.7), V3(s * 10.8, -5.6, -3.2 - i * 0.9), V3(s * 8.0, -8.4, -3.0 - i * 0.9), V3(s * 5.0, -10.2, -2.4 - i)], 0.3 - i * 0.03, i % 2 ? mt.rubber : mt.cableK, i % 2 === 1);
    // antenna masts and radomes
    for (let i = 0; i < 5; i++) {
      const az = s * (2.0 + r() * 1.0), el = 0.85 + r() * 0.4;
      const q = sph(az, el, 10.9), n = q.clone().normalize();
      const h = 1.0 + r() * 2.6;
      lattice(b, q, q.clone().addScaledVector(n, h), 0.12, 5, i % 2 ? mt.steel : mt.accentPlain);
      b.add(pSphere(0.09, 8, 6), M(q.x + n.x * (h + 0.1), q.y + n.y * (h + 0.1), q.z + n.z * (h + 0.1)), emit([1, 0.1, 0.05], 14, MAT.LAMP));
      if (r() < 0.5) b.sphere(0.45 + r() * 0.4, 24, 12, M(q.x + n.x * 0.4, q.y + n.y * 0.4, q.z + n.z * 0.4), mt.alu);
    }
  }
  // floodlights under the canopy lip
  for (let i = -6; i <= 6; i++) {
    if (i === 0) continue;
    const az = i * 0.2;
    const p = sph(az, -0.75, 10.65), n = p.clone().normalize();
    b.box(0.7, 0.35, 0.5, 0.1, frameZ(p, n, V3(0, 1, 0)), mt.gun);
    b.box(0.52, 0.2, 0.1, 0.04, frameZ(p.clone().addScaledVector(n, 0.28), n, V3(0, 1, 0)), emit(i % 3 === 0 ? [0.5, 0.8, 1] : [1, 0.8, 0.5], 5));
  }
  b.tube(arcPoints((az) => sph(az, -0.73, 10.42), -PI, PI, 96), 0.42, 14, 288, mt.main);
  for (const s of [-1, 1]) {
    b.tube(arcPoints((el) => sph(s * 2.72, el, 10.4), -0.72, 0.82, 24), 0.4, 14, 72, mt.main);
    b.tube(arcPoints((az) => sph(s * az, 0.95, 10.4), 1.9, PI, 24), 0.28, 10, 72, mt.accentPlain);
    b.tube(arcPoints((el) => sph(s * 1.9, el, 10.35), 0.96, 1.36, 12), 0.28, 10, 36, mt.accentPlain);
  }
  for (let i = 0; i < 140; i++) {
    const az = -PI + (i / 140) * TAU, p = sph(az, -0.73, 10.86);
    b.bolt(p, p.clone().normalize(), 0.1, mt.chrome);
  }
  // lower collar that mates with the neck
  b.ring(7.0, 5.0, 1.4, 64, 0.25, M(0, -8.4, -0.6), k === 4 ? mt.accentPlain : mt.gun);
  b.ring(7.6, 6.4, 0.5, 64, 0.12, M(0, -9.1, -0.6), mt.accent);
  b.boltCircle(V3(0, -8.85, -0.6), V3(0, 1, 0), 7.25, 48, 0.18, mt.chrome);
  b.cyl(5.6, 2.6, 48, 0.4, M(0, -9.6, -0.8), mt.main2);
  return b.mesh(zm, 'shell');
}

// ---------------------------------------------------------------- deck
function buildDeck(k, zm, mt, seed) {
  const b = new Builder(seed), r = rng(seed);
  const R = 7.75;
  b.cyl(R + 0.1, 0.5, 96, 0.08, M(0, FLOOR_Y - 0.3, 0), mt.dark);
  const cell = [0, 1.25, 0.9, 0.7, 0.55][k];
  for (let x = -R; x < R; x += cell) {
    for (let z = -R; z < R; z += cell) {
      const cx = x + cell / 2, cz = z + cell / 2;
      if (cx * cx + cz * cz > (R - cell * 0.55) ** 2) continue;
      const u = r();
      const channel = Math.abs(Math.abs(cx) - 3.4) < cell * 0.5;
      if (channel && k >= 2) continue;
      const mat = u < 0.7 ? { c: [0.13, 0.14, 0.17], r: 0.45, m: MAT.DECK } : u < 0.82 ? mt.gun : u < 0.9 ? mt.main2 : mt.dark;
      if (u > 0.95) {
        // grating
        for (let i = 0; i < 9; i++) b.box(cell * 0.94, 0.05, cell * 0.045, 0.008, M(cx, FLOOR_Y - 0.03, cz + (i - 4) * cell * 0.105), mt.steel);
        b.box(cell * 0.9, 0.04, cell * 0.9, 0.01, M(cx, FLOOR_Y - 0.12, cz), emit([0.1, 0.55, 0.7], 0.5));
      } else {
        b.box(cell * 0.965, 0.09, cell * 0.965, 0.02, M(cx, FLOOR_Y - 0.045 + r() * 0.006, cz), mat);
        for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.bolt(V3(cx + sx * cell * 0.4, FLOOR_Y, cz + sz * cell * 0.4), V3(0, 1, 0), cell * 0.025, mt.steel);
        if (r() < 0.14) {
          b.cyl(cell * 0.24, 0.06, 28, 0.012, M(cx, FLOOR_Y + 0.02, cz), mt.steel);
          b.boltCircle(V3(cx, FLOOR_Y + 0.05, cz), V3(0, 1, 0), cell * 0.19, 8, cell * 0.022, mt.chrome);
        }
      }
    }
  }
  // hazard lane rings and cyan guide lights
  b.ring(3.05, 2.88, 0.03, 128, 0.006, M(0, FLOOR_Y + 0.02, -1.0), mt.stripe);
  for (let i = 0; i < 90; i++) {
    const a = (i / 90) * TAU;
    b.box(0.14, 0.05, 0.07, 0.012, M(Math.sin(a) * (R - 0.25), FLOOR_Y + 0.025, Math.cos(a) * (R - 0.25), 0, a, 0), emit(i % 15 === 0 ? [1, 0.6, 0.1] : [0.1, 0.8, 1.0], 3));
  }
  // cable trays with coloured looms running back to the spine
  const cols = [mt.cableR, mt.cableY, mt.cableB, mt.cableT, mt.cableK, mt.cableK];
  for (const x0 of [-2.4, 2.4, -4.9, 4.9]) {
    const pts = [V3(x0 * 0.55, FLOOR_Y + 0.14, -2.4), V3(x0, FLOOR_Y + 0.14, -4.0), V3(x0 * 0.92, FLOOR_Y + 0.14, -5.6), V3(x0 * 0.7, FLOOR_Y + 0.4, -7.2)];
    for (let i = 0; i < 6; i++) b.tube(pts.map((p, j) => p.clone().add(V3((i - 2.5) * 0.085, j === 0 ? -0.1 : (i % 2) * 0.03, 0))), 0.042, 7, 40, cols[(i + Math.abs(x0 | 0)) % 6]);
    const c = new THREE.CatmullRomCurve3(pts);
    for (let i = 1; i < 12; i++) {
      const p = c.getPoint(i / 12), t = c.getTangent(i / 12);
      b.box(0.72, 0.04, 0.1, 0.01, mmul(frameZ(p.clone().add(V3(0, 0.07, 0)), t, V3(0, 1, 0)), M()), mt.steel);
    }
  }
  return b.mesh(zm, 'deck');
}

// ---------------------------------------------------------------- cradle
function buildCradle(k, zm, mt, seed) {
  const b = new Builder(seed), r = rng(seed);
  const st = 1 + (k - 1) * 0.1;
  const seatY = -3.82;
  const rubber = k === 4 ? { c: srgb(104, 44, 188), r: 0.5, m: MAT.PAINT, p: 0 } : mt.rubber;   // the giant's seats are violet leather
  // pedestal and dampers
  b.cyl(1.9, 0.5, 48, 0.1, M(0, FLOOR_Y + 0.24, -2.3), mt.gun);
  b.ring(2.15, 1.85, 0.2, 48, 0.05, M(0, FLOOR_Y + 0.12, -2.3), mt.main);
  b.boltCircle(V3(0, FLOOR_Y + 0.23, -2.3), V3(0, 1, 0), 2.0, 32, 0.06, mt.chrome);
  b.box(1.3, 1.7, 1.2, 0.14, M(0, -5.0, -2.5), mt.main2);
  greebleFace(b, r, mt, V3(0, -5.0, -1.88), V3(0.55, 0, 0), V3(0, 0.7, 0), V3(0, 0, 1), 12, 0.16);
  for (const x of [-1, 1]) for (const z of [-3.2, -1.5]) {
    const a = V3(x * 1.5, FLOOR_Y + 0.4, z), c = V3(x * 0.92, seatY - 0.15, z * 0.92 - 0.1);
    const d = c.clone().sub(a), l = d.length(); d.normalize();
    b.add(pCyl(0.17, l * 0.55, 20, 0.03), frameY(a.clone().addScaledVector(d, l * 0.27), d), mt.gun);
    b.add(pCyl(0.09, l * 0.55, 16, 0.02), frameY(a.clone().addScaledVector(d, l * 0.72), d), mt.chrome);
    const coil = [];
    for (let i = 0; i <= 80; i++) {
      const u = i / 80, ang = u * TAU * 7;
      const q = frameY(a.clone().addScaledVector(d, l * (0.12 + u * 0.76)), d);
      coil.push(V3(Math.cos(ang) * 0.24, 0, Math.sin(ang) * 0.24).applyMatrix4(q));
    }
    b.tube(coil, 0.04, 7, 220, mt.accentPlain);
    for (const p of [a, c]) b.add(pCyl(0.22, 0.4, 20, 0.04), mmul(M(p.x, p.y, p.z), M(0, 0, 0, 0, 0, PI / 2)), mt.steel);
  }
  // seat pan with padded squabs and side bolsters
  b.box(2.2, 0.32, 2.2, 0.1, M(0, seatY - 0.12, -1.75), mt.gun);
  for (let i = 0; i < 4; i++) b.box(1.85, 0.14, 0.42, 0.065, M(0, seatY + 0.07, -2.45 + i * 0.47), rubber);
  // pressure-sensor light bars between the squabs and along the pan edge
  const seatLit = [[1, 0.55, 0.08], [0.05, 0.85, 1], [1, 0.14, 0.62]];
  for (let i = 0; i < 3; i++) b.box(1.8, 0.04, 0.03, 0.008, M(0, seatY + 0.085, -2.215 + i * 0.47), emit(seatLit[i], 3.2));
  for (const x of [-1, 1]) for (let j = 0; j < 14; j++) b.box(0.035, 0.05, 0.085, 0.008, M(x * 1.02, seatY + 0.07, -2.6 + j * 0.13), emit(seatLit[(j + (x > 0 ? 1 : 0)) % 3], 4));
  for (const x of [-1, 1]) {
    b.box(0.32, 0.6, 1.9, 0.12, M(x * 1.28, seatY + 0.2, -1.9), mt.main);
    b.box(0.2, 0.16, 1.7, 0.06, M(x * 1.28, seatY + 0.55, -1.9), rubber);
    b.box(0.34, 0.12, 0.5, 0.03, M(x * 1.28, seatY + 0.28, -0.82), mt.stripe);
    greebleFace(b, r, mt, V3(x * 1.45, seatY + 0.2, -1.9), V3(0, 0, 0.82), V3(0, 0.24, 0), V3(x, 0, 0), 9, 0.1);
    // backrest rails with shoulder pads
    b.box(0.34, 4.5, 0.36, 0.09, M(x * 1.05, -1.7, -3.52, -0.03, 0, 0), mt.main);
    b.box(0.5, 0.9, 0.3, 0.13, M(x * 0.86, -0.2, -3.3, 0, x * 0.2, 0), rubber);
    b.box(0.5, 1.1, 0.28, 0.12, M(x * 0.8, -2.6, -3.3), rubber);
    b.boltRow(V3(x * 1.23, -3.5, -3.5), V3(x * 1.23, 0.3, -3.6), V3(x, 0, 0), 18, 0.045, mt.chrome);
    // outriggers to the spine
    lattice(b, V3(x * 1.15, -0.5, -3.7), V3(x * 3.4, 0.6, -9.3), 0.22, 9, mt.accentPlain);
    lattice(b, V3(x * 1.15, -3.2, -3.7), V3(x * 3.0, -4.6, -8.4), 0.26, 8, mt.gun);
    // head halo struts curving over the pilot
    b.tube([V3(x * 1.05, 0.5, -3.55), V3(x * 1.55, 2.2, -3.2), V3(x * 1.5, 2.95, -2.2), V3(x * 1.1, 3.02, -1.3)], 0.13, 12, 40, mt.main);
    b.tube([V3(x * 1.16, 0.5, -3.62), V3(x * 1.7, 2.25, -3.28), V3(x * 1.66, 3.07, -2.2), V3(x * 1.24, 3.15, -1.35)], 0.035, 8, 40, x > 0 ? mt.cableR : mt.cableT);
  }
  b.box(2.5, 0.2, 0.24, 0.06, M(0, 3.03, -1.28), mt.gun);
  b.box(2.2, 0.07, 0.26, 0.02, M(0, 3.15, -1.28), mt.stripe);
  b.boltRow(V3(-1.05, 3.03, -1.155), V3(1.05, 3.03, -1.155), V3(0, 0, 1), 14, 0.032, mt.chrome);
  for (let i = -3; i <= 3; i++) b.cyl(0.05, 0.06, 14, 0.012, M(i * 0.3, 2.91, -1.28), emit(i % 2 ? [1, 0.7, 0.35] : [0.5, 0.85, 1], 3.5));
  b.box(2.45, 0.5, 0.42, 0.14, M(0, 0.55, -3.55), mt.gun);
  b.box(2.45, 0.4, 0.4, 0.12, M(0, -3.35, -3.55), mt.gun);
  // headrest
  b.box(1.4, 1.1, 0.24, 0.09, M(0, 1.45, -3.55), mt.main2);
  for (const x of [-1, 1]) b.box(0.3, 0.8, 0.3, 0.13, M(x * 0.62, 1.35, -3.3, 0, x * 0.35, 0), rubber);
  greebleFace(b, r, mt, V3(0, 1.45, -3.42), V3(0.5, 0, 0), V3(0, 0.42, 0), V3(0, 0, 1), 10, 0.09);
  b.cyl(0.13, 1.9, 24, 0.03, M(0, 1.2, -3.72), mt.chrome);

  // control yokes
  const gx = 1.28 + (k - 1) * 0.05;
  for (const x of [-1, 1]) {
    const grip = V3(x * gx, -1.99, 0.26);
    const foot = V3(x * 2.35, FLOOR_Y, 0.55);
    b.cyl(0.55, 0.24, 32, 0.06, M(foot.x, FLOOR_Y + 0.12, foot.z), mt.gun);
    b.boltCircle(V3(foot.x, FLOOR_Y + 0.25, foot.z), V3(0, 1, 0), 0.43, 12, 0.045, mt.chrome);
    const elbow = V3(x * 2.3, -3.55, 0.5);
    for (const [p, q, rad] of [[foot, elbow, 0.24], [elbow, V3(grip.x, grip.y - 0.78, grip.z), 0.17]]) {
      const d = q.clone().sub(p), l = d.length(); d.normalize();
      b.add(pCyl(rad, l, 20, 0.04), frameY(p.clone().addScaledVector(d, l / 2), d), mt.main);
      b.add(pCyl(rad * 0.45, l * 0.8, 12, 0.02), frameY(p.clone().addScaledVector(d, l / 2).add(V3(x * rad * 1.25, 0, 0)), d), mt.chrome);
      b.add(pCyl(rad * 1.4, rad * 2.8, 20, 0.04), mmul(M(q.x, q.y, q.z), M(0, 0, 0, 0, 0, PI / 2)), mt.steel);
    }
    hose(b, mt, [V3(foot.x + x * 0.3, FLOOR_Y + 0.4, foot.z - 0.2), V3(x * 2.8, -4.4, 0.2), V3(x * 2.5, -3.2, 0.1), V3(x * (gx + 0.25), -2.85, 0.2)], 0.075, mt.rubber, true);
    b.tube([V3(foot.x, FLOOR_Y + 0.4, foot.z + 0.3), V3(x * 2.65, -4.2, 0.85), V3(x * 2.2, -2.95, 0.65), V3(x * (gx + 0.12), -2.7, 0.42)], 0.03, 7, 36, x > 0 ? mt.cableY : mt.cableR);
    // gimbal
    b.torus(0.3, 0.06, 40, 10, M(grip.x, grip.y - 0.72, grip.z), mt.steel);
    b.cyl(0.2, 0.2, 24, 0.04, M(grip.x, grip.y - 0.72, grip.z), mt.gun);
    b.ring(0.37, 0.34, 0.025, 48, 0.006, M(grip.x, grip.y - 0.6, grip.z), emit(x > 0 ? [0.05, 0.85, 1.0] : [1.0, 0.18, 0.65], 6));
    // grip column
    b.cyl(0.075, 0.5, 16, 0.015, M(grip.x, grip.y - 0.48, grip.z), mt.chrome);
    b.cyl(0.125, 0.82, 24, 0.045, M(grip.x, grip.y + 0.06, grip.z), mt.rubber);
    for (let i = 0; i < 7; i++) b.torus(0.126, 0.017, 28, 6, M(grip.x, grip.y - 0.26 + i * 0.105, grip.z), mt.rubber);
    b.cyl(0.165, 0.1, 28, 0.025, M(grip.x, grip.y - 0.4, grip.z), mt.accentPlain);
    b.cyl(0.155, 0.16, 28, 0.04, M(grip.x, grip.y + 0.55, grip.z), mt.main);
    b.cyl(0.05, 0.06, 16, 0.015, M(grip.x - x * 0.04, grip.y + 0.65, grip.z), emit([1, 0.2, 0.05], 3));
    b.cyl(0.038, 0.06, 14, 0.012, M(grip.x + x * 0.07, grip.y + 0.65, grip.z + 0.05), emit([0.1, 1, 0.5], 3));
    b.tube([V3(grip.x, grip.y + 0.4, grip.z + 0.16), V3(grip.x, grip.y + 0.1, grip.z + 0.27), V3(grip.x, grip.y - 0.3, grip.z + 0.17)], 0.025, 8, 18, mt.chrome);
  }
  // footrests
  for (const x of [-1, 1]) {
    b.box(1.15, 0.12, 2.0, 0.04, M(x * 0.74, FLOOR_Y + 0.02, 0.5), mt.gun);
    b.box(1.2, 0.14, 0.18, 0.04, M(x * 0.74, FLOOR_Y + 0.1, 1.55), mt.stripe);
  }
  // umbilicals into the pilot's back
  const sockets = [[0.1, 0.9, 1], [1, 0.55, 0.05], [1, 0.1, 0.6], [0.2, 1, 0.4]];
  for (let i = 0; i < 4; i++) {
    const x = (i - 1.5) * 0.34 * st, s = Math.sign(x);
    const end = V3(x, -1.23, -3.12);
    const pts = [V3(s * (2.4 + Math.abs(x)), -4.4 + i * 0.1, -9.2), V3(s * (2.9 - (i % 2)), -3.6 - (i % 2) * 0.8, -6.6), V3(x * 3.2, -2.0 - (i % 2) * 0.5, -4.9), V3(x * 1.1, -1.3, -3.9), end];
    b.tube(pts, 0.14, 12, 90, i % 2 ? mt.rubber : mt.cableK, { rib: 0.17 });
    b.add(pCyl(0.2, 0.34, 20, 0.04), frameY(V3(x, -1.23, -3.28), V3(0, 0, 1)), mt.steel);
    b.add(pRing(0.23, 0.18, 0.07, 20, 0.015), frameY(V3(x, -1.23, -3.42), V3(0, 0, 1)), emit(sockets[i], 5));
    b.add(pCyl(0.17, 0.2, 6, 0.03), frameY(V3(x, -1.23, -3.16), V3(0, 0, 1)), mt.accentPlain);
    const c = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
    for (const u of [0.2, 0.46, 0.68]) b.add(pRing(0.19, 0.13, 0.12, 16, 0.02), frameY(c.getPointAt(u), c.getTangentAt(u)), mt.steel);
  }
  return b.mesh(zm, 'cradle');
}

// ---------------------------------------------------------------- catwalks, ladders, frosted pipes
function buildGantries(k, zm, mt, seed) {
  const b = new Builder(seed), r = rng(seed);
  const sz = [0, 1, 0.45, 0.2, 0.12][k]; // human-ish scale shrinks with the tier
  const levels = k === 1 ? [-2.6, 2.2] : [-3.2, -0.6, 2.0, 4.4];
  for (const y of levels) {
    const rad = Math.sqrt(100 - y * y) - 0.95;
    const a0 = 1.75, a1 = TAU - 1.75;
    const n = Math.round(40 / Math.max(sz, 0.3));
    for (let i = 0; i < n; i++) {
      const a = lerp(a0, a1, (i + 0.5) / n), da = (a1 - a0) / n;
      const c = V3(Math.sin(a) * rad, y, Math.cos(a) * rad);
      const wd = 1.0 * Math.max(sz, 0.35);
      b.box(rad * da * 0.985, 0.07 * Math.max(sz, 0.4), wd, 0.015, M(c.x, c.y, c.z, 0, a, 0), { c: [0.15, 0.16, 0.19], r: 0.45, m: MAT.DECK });
      b.box(rad * da * 0.985, 0.12 * sz, 0.05 * sz, 0.012, M(Math.sin(a) * (rad - wd / 2), y - 0.05, Math.cos(a) * (rad - wd / 2), 0, a, 0), i % 7 === 0 ? mt.stripe : mt.accentPlain);
      // railing
      const ri = rad - wd / 2 + 0.04;
      const h = 0.62 * sz;
      for (const o of [-0.5, 0]) b.box(0.035 * sz, h, 0.035 * sz, 0.008 * sz, M(Math.sin(a + o * da) * ri, y + h / 2, Math.cos(a + o * da) * ri, 0, a, 0), mt.trim);
      for (const hh of [h, h * 0.55]) b.box(rad * da * 1.0, 0.03 * sz, 0.03 * sz, 0.007 * sz, M(Math.sin(a) * ri, y + hh, Math.cos(a) * ri, 0, a, 0), mt.trim);
      if (i % 4 === 1) {
        b.box(0.22 * sz, 0.08 * sz, 0.1 * sz, 0.02 * sz, M(Math.sin(a) * ri, y + h + 0.06 * sz, Math.cos(a) * ri, 0, a, 0), emit([1, 0.62, 0.24], 3.2));
      }
      if (i % 5 === 2) {
        // bracket back to the wall
        const w = V3(Math.sin(a) * (rad + 1.0), y - 0.9, Math.cos(a) * (rad + 1.0));
        lattice(b, w, c.clone().add(V3(0, -0.06, 0)), 0.07 * Math.max(sz, 0.5), 4, mt.gun);
      }
      // cabinets on the catwalk
      if (r() < 0.3) {
        const s = (0.18 + r() * 0.25) * Math.max(sz, 0.3);
        const q = V3(Math.sin(a) * (rad + wd * 0.2), y + s * 0.8, Math.cos(a) * (rad + wd * 0.2));
        b.box(s * 1.3, s * 1.6, s, s * 0.08, M(q.x, q.y, q.z, 0, a, 0), r() < 0.5 ? mt.main2 : mt.gun);
        b.box(s * 0.4, s * 0.08, s * 0.05, s * 0.02, M(q.x - Math.sin(a) * s * 0.52, q.y + s * 0.4, q.z - Math.cos(a) * s * 0.52, 0, a, 0), emit([0.2, 1, 0.7], 5, MAT.LAMP));
      }
    }
  }
  // ladders
  for (const a of [2.15, -2.15]) {
    const rad = 8.1, y0 = FLOOR_Y, y1 = levels[levels.length - 1] + 0.6 * sz;
    const wd = 0.42 * Math.max(sz, 0.3);
    const tv = V3(Math.cos(a), 0, -Math.sin(a));
    const c = V3(Math.sin(a) * rad, 0, Math.cos(a) * rad);
    for (const s of [-1, 1]) b.tube([c.clone().addScaledVector(tv, s * wd / 2).setY(y0), c.clone().addScaledVector(tv, s * wd / 2).setY(y1)], 0.028 * Math.max(sz, 0.4), 6, 2, mt.trim);
    const step = 0.3 * Math.max(sz, 0.3);
    for (let y = y0 + step; y < y1; y += step) b.tube([c.clone().addScaledVector(tv, -wd / 2).setY(y), c.clone().addScaledVector(tv, wd / 2).setY(y)], 0.012 * Math.max(sz, 0.4), 5, 2, mt.steel);
  }
  // frosted coolant pipes climbing the spine
  for (let i = 0; i < 6; i++) {
    const s = i < 3 ? -1 : 1, j = i % 3;
    const az = s * (2.8 + j * 0.1);
    const pts = [sph(az, -0.62, 9.55), sph(az, -0.3, 9.45), sph(az, 0.2, 9.5), sph(az, 0.6, 9.4), sph(az + s * 0.1, 0.95, 9.3)];
    const rad = 0.2 - j * 0.035;
    b.tube(pts, rad, 14, 90, { c: [0.8, 0.88, 1.0], r: 0.6, m: MAT.FROST });
    const c = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
    for (let u = 0.06; u < 1; u += 0.13) {
      const p = c.getPointAt(u), t = c.getTangentAt(u);
      b.add(pRing(rad * 1.45, rad * 0.8, rad * 0.55, 20, rad * 0.1), frameY(p, t), mt.steel);
      b.boltCircle(p.clone().addScaledVector(t, rad * 0.29), t, rad * 1.22, 8, rad * 0.11, mt.chrome);
    }
    // icicles
    for (let q = 0; q < 26; q++) {
      const p = c.getPointAt(r());
      const L = 0.08 + r() * 0.3;
      b.add(pLathe([[0, -L, 0], [0.012 + r() * 0.016, 0, 0]], 6), M(p.x + (r() - 0.5) * rad, p.y - rad * 0.85, p.z + (r() - 0.5) * rad), { c: [0.75, 0.88, 1.0], r: 0.12, m: MAT.FROST });
    }
  }
  // fat ducts and cable runs along the walls
  const cols = [mt.copper, mt.alu, mt.foil, mt.main, mt.accentPlain, mt.cableR, mt.cableB, mt.cableY];
  for (let i = 0; i < 26; i++) {
    const s = r() < 0.5 ? -1 : 1;
    const az0 = s * (2.74 + r() * 0.4), el0 = -0.6 + r() * 0.5;
    const pts = [sph(az0, el0, 9.75)];
    let az = az0, el = el0;
    for (let j = 0; j < 4; j++) {
      if (r() < 0.5) el += 0.12 + r() * 0.2; else az += (r() - 0.5) * 0.35;
      pts.push(sph(az, Math.min(el, 1.3), 9.7 + r() * 0.12));
    }
    const rad = 0.03 + r() * r() * 0.16;
    b.tube(pts, rad, 8, 60, cols[(r() * cols.length) | 0], rad > 0.12 && r() < 0.5 ? { rib: rad * 0.9 } : {});
  }
  return b.mesh(zm, 'gantries');
}

// ---------------------------------------------------------------- welding arms
const WELD_TIP = V3(0.46, 1.79, -1.52);
function buildWelder(zm, mt, base, j1, j2, tip, seed) {
  const b = new Builder(seed);
  const wrist = tip.clone().add(j2.clone().sub(tip).normalize().multiplyScalar(0.62));
  const seg = (a, c, rad) => {
    const d = c.clone().sub(a), l = d.length(); d.normalize();
    b.add(pBox(rad * 2, l, rad * 1.5, rad * 0.35), frameY(a.clone().addScaledVector(d, l / 2), d), mt.trim.m === MAT.PAINT ? mt.trim : mt.accent);
    b.add(pCyl(rad * 0.45, l * 0.62, 12, rad * 0.1), mmul(frameY(a.clone().addScaledVector(d, l / 2), d), M(rad * 1.5, 0, 0)), mt.chrome);
    b.add(pCyl(rad * 0.65, l * 0.3, 14, rad * 0.1), mmul(frameY(a.clone().addScaledVector(d, l * 0.28), d), M(rad * 1.5, 0, 0)), mt.gun);
    const side = new THREE.Vector3().crossVectors(d, V3(0, 0, 1)).normalize();
    b.tube([a.clone().addScaledVector(side, -rad * 1.2), a.clone().lerp(c, 0.5).addScaledVector(side, -rad * 2.2), c.clone().addScaledVector(side, -rad * 1.2)], rad * 0.28, 8, 24, mt.cableK, { rib: rad * 0.35 });
  };
  const joint = (p, rad) => {
    b.add(pCyl(rad * 1.7, rad * 2.6, 24, rad * 0.3), mmul(M(p.x, p.y, p.z), M(PI / 2, 0, 0)), mt.gun);
    b.add(pCyl(rad * 0.7, rad * 2.9, 6, rad * 0.1), mmul(M(p.x, p.y, p.z), M(PI / 2, 0, 0)), mt.chrome);
    b.boltCircle(p.clone().add(V3(0, 0, rad * 1.35)), V3(0, 0, 1), rad * 1.3, 8, rad * 0.16, mt.chrome);
  };
  b.add(pCyl(0.62, 0.35, 32, 0.08), frameY(base, j1.clone().sub(base)), mt.gun);
  seg(base, j1, 0.22); joint(j1, 0.18); seg(j1, j2, 0.17); joint(j2, 0.14); seg(j2, wrist, 0.12); joint(wrist, 0.085);
  const d = tip.clone().sub(wrist), l = d.length(); d.normalize();
  b.add(pCyl(0.09, l * 0.45, 20, 0.02), frameY(wrist.clone().addScaledVector(d, l * 0.28), d), mt.gun);
  b.add(pLathe([[0.03, 0.16, 1], [0.07, 0.13, 1], [0.085, -0.12, 1], [0.04, -0.14, 0]], 20), frameY(wrist.clone().addScaledVector(d, l * 0.62), d.clone().negate()), mt.copper);
  b.add(pCyl(0.032, l * 0.3, 12, 0.006), frameY(wrist.clone().addScaledVector(d, l * 0.83), d), mt.heat);
  for (let i = 0; i < 3; i++) b.add(pRing(0.1 - i * 0.006, 0.08, 0.025, 20, 0.004), frameY(wrist.clone().addScaledVector(d, l * (0.18 + i * 0.09)), d), mt.steel);
  b.add(pSphere(0.028, 12, 8), M(tip.x, tip.y, tip.z), emit([0.75, 0.86, 1.0], 38));
  b.tube([wrist.clone(), wrist.clone().add(V3(0.35, 0.2, 0.15)), j2.clone().add(V3(0.2, 0.2, 0.2))], 0.022, 7, 30, mt.cableR);
  return b.mesh(zm, 'welder');
}

// ---------------------------------------------------------------- drones
function buildDrone(zm, mt, seed) {
  const b = new Builder(seed);
  b.box(0.42, 0.16, 0.34, 0.07, M(0, 0, 0), mt.trim);
  b.box(0.3, 0.07, 0.24, 0.025, M(0, 0.11, 0), mt.gun);
  for (const x of [-1, 1]) for (const z of [-1, 1]) {
    b.tube([V3(x * 0.16, 0, z * 0.12), V3(x * 0.34, 0.02, z * 0.28)], 0.022, 8, 2, mt.steel);
    b.torus(0.12, 0.022, 28, 8, M(x * 0.36, 0.03, z * 0.3), mt.gun);
    b.cyl(0.025, 0.05, 10, 0.006, M(x * 0.36, 0.03, z * 0.3), mt.chrome);
    for (let i = 0; i < 5; i++) b.box(0.2, 0.004, 0.026, 0.001, M(x * 0.36, 0.045, z * 0.3, 0.2, (i / 5) * PI, 0), mt.alu);
  }
  b.ring(0.08, 0.05, 0.05, 20, 0.01, M(0, -0.02, 0.19, PI / 2, 0, 0), mt.chrome);
  b.sphere(0.05, 14, 8, M(0, -0.02, 0.18), emit([0.15, 0.9, 1.0], 9));
  b.sphere(0.022, 8, 6, M(0.12, 0.14, -0.1), emit([1, 0.3, 0.05], 8, MAT.LAMP));
  b.cyl(0.04, 0.12, 12, 0.01, M(0, -0.13, 0), mt.dark);
  return b.mesh(zm, 'drone');
}
