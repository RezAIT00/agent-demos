/* ================= the Leviathan: hull plates, ribs, fins, flukes, antenna, portholes ================= */
class GB {                                   // tiny indexed-geometry builder with per-vertex material / hinge state
  constructor(o = {}) { this.p = []; this.n = []; this.c = []; this.uv = []; this.i = []; this.hinge = !!o.hinge; this.ha = []; this.hb = []; this.col = [0, 0, 0]; this.HA = [0, 0, 0, 0]; this.HB = [0, 0, 0, 0]; this.k = 0; }
  v(p, n, ux = 0, uy = 0) { this.p.push(p.x, p.y, p.z); this.n.push(n.x, n.y, n.z); this.c.push(this.col[0], this.col[1], this.col[2]); this.uv.push(ux, uy); if (this.hinge) { this.ha.push(...this.HA); this.hb.push(...this.HB); } return this.k++; }
  t(a, b, c) {                               // winding is auto-corrected so faces always agree with their vertex normals
    const P = this.p, N = this.n, ax = P[a * 3], ay = P[a * 3 + 1], az = P[a * 3 + 2];
    const e1x = P[b * 3] - ax, e1y = P[b * 3 + 1] - ay, e1z = P[b * 3 + 2] - az, e2x = P[c * 3] - ax, e2y = P[c * 3 + 1] - ay, e2z = P[c * 3 + 2] - az;
    const cx = e1y * e2z - e1z * e2y, cy = e1z * e2x - e1x * e2z, cz = e1x * e2y - e1y * e2x;
    const d = cx * (N[a * 3] + N[b * 3] + N[c * 3]) + cy * (N[a * 3 + 1] + N[b * 3 + 1] + N[c * 3 + 1]) + cz * (N[a * 3 + 2] + N[b * 3 + 2] + N[c * 3 + 2]);
    if (d < 0) this.i.push(a, c, b); else this.i.push(a, b, c);
  }
  q(a, b, c, d) { this.t(a, b, c); this.t(a, c, d); }
  geo() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    if (this.hinge) { g.setAttribute('aHA', new THREE.Float32BufferAttribute(this.ha, 4)); g.setAttribute('aHB', new THREE.Float32BufferAttribute(this.hb, 4)); }
    g.setIndex(this.k > 65535 ? new THREE.Uint32BufferAttribute(this.i, 1) : new THREE.Uint16BufferAttribute(this.i, 1));
    return g;
  }
}
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const _a = V3(), _b = V3(), _c = V3();
function addDome(gb, c, n, r, ux = 10, uy = 0, seg = 8) {          // low-poly rivet / bolt head
  const t1 = Math.abs(n.y) < 0.9 ? V3(0, 1, 0).cross(n).normalize() : V3(1, 0, 0).cross(n).normalize(), t2 = n.clone().cross(t1);
  const ring = (k, rr, h, nrm) => { const ids = []; for (let s = 0; s < seg; s++) { const a = s / seg * TAU, d = t1.clone().multiplyScalar(Math.cos(a)).addScaledVector(t2, Math.sin(a)); const p = c.clone().addScaledVector(d, rr).addScaledVector(n, h); const nn = d.clone().multiplyScalar(nrm).addScaledVector(n, 1 - nrm).normalize(); ids.push(gb.v(p, nn, ux, uy)); } return ids; };
  const r0 = ring(0, r, 0, 0.92), r1 = ring(1, r * 0.82, r * 0.45, 0.55), r2 = ring(2, r * 0.45, r * 0.78, 0.25);
  const apex = gb.v(c.clone().addScaledVector(n, r * 0.88), n, ux, uy);
  for (let s = 0; s < seg; s++) { const s1 = (s + 1) % seg; gb.q(r0[s], r0[s1], r1[s1], r1[s]); gb.q(r1[s], r1[s1], r2[s1], r2[s]); gb.t(r2[s], r2[s1], apex); }
}
function surfaceFrame(x, phi, off = 0) {
  const o = hullPoint(x, phi, off), n = hullNormal(x, phi);
  const u = V3(1, 0, 0).addScaledVector(n, -n.x).normalize(); const v = n.clone().cross(u).normalize();
  return { o, n, u, v };
}
const MATS = {};
function colHull(rnd, phi) {                       // (metal type, patina, wear) of one hull plate
  const r = rnd(); const type = r < 0.16 ? 0.56 + rnd() * 0.08 : r < 0.6 ? rnd() * 0.12 : 0.26 + rnd() * 0.12;
  const belly = sstep(1.2, 3.0, Math.abs(phi));
  return [type, clamp(0.12 + belly * 0.7 + (rnd() - 0.4) * 0.5, 0, 1), 0.35 + rnd() * 0.55];
}

/* ---------- hull plates ---------- */
const HULL = { x0: -800, x1: 960, rings: 44, K: 30, T: 2.2, dx: 40 };
const OPEN_X0 = -120, OPEN_X1 = 560, OPEN_PHI = 72 * Math.PI / 180;     // dorsal plates that hinge open
const PORT_X = 700, PORT_J = 21;                                       // porthole panel (ring containing x=700, plate column [72,84] deg)
function plateSkipped(i, j, xm) {
  const pc = -Math.PI + (j + 0.5) * TAU / HULL.K, ap = Math.abs(pc) * 180 / Math.PI;
  if (xm > -40 && xm < 600 && ap > 84 && ap < 120) return true;       // flank gills: ribs + city glow show through
  if (xm > -770 && xm < -250 && ap > 60 && ap < 120) return true;     // skeletal tail: vertebrae and pistons show
  if (Math.abs(xm - PORT_X) < 20.5 && j === PORT_J) return true;     // replaced by the porthole panel
  return false;
}
function buildHullPlates() {
  const rnd = mulberry32(2024);
  const gs = new GB(), gh = new GB({ hinge: true });
  const dx = HULL.dx;
  for (let i = 0; i < HULL.rings; i++) {
    const x0 = HULL.x0 + i * dx, x1 = x0 + dx, xm = (x0 + x1) / 2;
    for (let j = 0; j < HULL.K; j++) {
      const p0 = -Math.PI + j * TAU / HULL.K, p1 = p0 + TAU / HULL.K, pm = (p0 + p1) / 2;
      if (plateSkipped(i, j, xm)) continue;
      const hinged = Math.abs(pm) < OPEN_PHI && xm > OPEN_X0 && xm < OPEN_X1;
      const gb = hinged ? gh : gs;
      gb.col = colHull(rnd, pm); const id = rnd();
      if (hinged) {                                                    // hinge on the flank-side edge; fan angle grows toward the dorsal midline
        const side = pm > 0 ? 1 : -1, ph = side > 0 ? p1 : p0, jr = Math.round((OPEN_PHI - Math.abs(pm)) / (TAU / HULL.K) - 0.5);   // 0 at flank ... 5 at dorsal
        const P0 = hullPoint(x0, ph, HULL.T * 0.8), P1 = hullPoint(x1, ph, HULL.T * 0.8), H = P0.clone().add(P1).multiplyScalar(0.5), ax = P1.clone().sub(P0).normalize();
        let ang = (40 + jr * 17) * Math.PI / 180;
        const C = hullPoint(xm, pm, HULL.T), out = hullNormal(xm, pm);
        const Cr = C.clone().sub(H).applyAxisAngle(ax, ang).add(H);
        if (Cr.clone().sub(C).dot(out) < 0) ang = -ang;
        const delay = (OPEN_X1 - xm) / (OPEN_X1 - OPEN_X0) * 0.50 + jr / 5 * 0.28 + (rnd() - 0.5) * 0.03;
        gb.HA = [H.x, H.y, H.z, delay]; gb.HB = [ax.x, ax.y, ax.z, ang];
      }
      addPlate(gb, x0, x1, p0, p1, id, hinged, rnd);
    }
  }
  const mS = MATS.hull = makeMat({ vertexColors: true, feat: 0.30, bodyNoise: true, elec: true, bump: 1.0, oil: 0.5, rmin: 0.34, rivet: true });
  const mH = MATS.hullH = makeMat({ vertexColors: true, feat: 0.30, bodyNoise: true, elec: true, hinge: true, bump: 1.0, oil: 0.5, rmin: 0.34, rivet: true });
  const meshS = shadowify(new THREE.Mesh(gs.geo(), mS)), meshH = shadowify(new THREE.Mesh(gh.geo(), mH), { hinge: true });
  return [meshS, meshH];
}
function addPlate(gb, x0, x1, p0, p1, id, hinged, rnd) {
  const g = 0.30, T = HULL.T, xm = (x0 + x1) / 2, rr = Math.max(hullRZ(xm), 8), dp = g / rr;
  const xa = x0 + g, xb = x1 - g, pa = p0 + dp, pb = p1 - dp, W = xb - xa, Hh = (pb - pa) * rr;
  const ch = Math.min(1.1, 0.1 * Math.min(W, Hh)), cs = ch / W, ct = ch / Hh;
  const sv = [0, cs, 0.5, 1 - cs, 1], tv = [0, ct, 0.34, 0.67, 1 - ct, 1];
  const P = (s, t, off) => hullPoint(lerp(xa, xb, s), lerp(pa, pb, t), off), N = (s, t) => hullNormal(lerp(xa, xb, s), lerp(pa, pb, t));
  const dist = (s, t) => Math.min(Math.min(s, 1 - s) * W, Math.min(t, 1 - t) * Hh);
  const tilt = (n, dir, k) => n.clone().multiplyScalar(0.78).addScaledVector(dir, k).normalize();
  // top face (crown)
  const idx = {};
  for (let i = 1; i <= 3; i++) for (let j = 1; j <= 4; j++) idx[i + ',' + j] = gb.v(P(sv[i], tv[j], T), N(sv[i], tv[j]), dist(sv[i], tv[j]), id);
  for (let i = 1; i < 3; i++) for (let j = 1; j < 4; j++) gb.q(idx[i + ',' + j], idx[(i + 1) + ',' + j], idx[(i + 1) + ',' + (j + 1)], idx[i + ',' + (j + 1)]);
  // chamfer strips + side walls on the four edges
  const edge = (pts, dirOut, baseDirFn) => {
    // pts: list of [s,t] border vertices, each paired with the inner ring vertex
    const bi = [], ri = [], wi = [], wb = [];
    for (const [s, t, si, tj] of pts) {
      const n = N(s, t), d = baseDirFn(s, t);
      bi.push(gb.v(P(s, t, T * 0.62), tilt(n, d, 0.62), 0, id)); ri.push(gb.v(P(sv[si], tv[tj], T), tilt(n, d, 0.62), ch, id));
      wi.push(gb.v(P(s, t, T * 0.62), d, 0, id)); wb.push(gb.v(P(s, t, -0.5), d, 0, id));
    }
    for (let k = 0; k < pts.length - 1; k++) { gb.q(bi[k], ri[k], ri[k + 1], bi[k + 1]); gb.q(wb[k], wi[k], wi[k + 1], wb[k + 1]); }
  };
  const tanX = V3(1, 0, 0), tanP = (s, t) => { const x = lerp(xa, xb, s), p = lerp(pa, pb, t); return hullPoint(x, p + 0.002).sub(hullPoint(x, p - 0.002)).normalize(); };
  const bot = [], top = [], lef = [], rig = [];
  for (let i = 0; i <= 4; i++) { bot.push([sv[i], 0, Math.min(Math.max(i, 1), 3), 1]); top.push([sv[i], 1, Math.min(Math.max(i, 1), 3), 4]); }
  for (let j = 0; j <= 5; j++) { lef.push([0, tv[j], 1, Math.min(Math.max(j, 1), 4)]); rig.push([1, tv[j], 3, Math.min(Math.max(j, 1), 4)]); }
  // winding: chosen so faces point outward; verified by the side tests below (flip when needed)
  edge(bot, 0, (s, t) => tanP(s, t).negate()); edge(top.slice().reverse(), 0, (s, t) => tanP(s, t));
  edge(lef.slice().reverse(), 0, () => tanX.clone().negate()); edge(rig, 0, () => tanX.clone());
  // underside for plates that swing open
  if (hinged) {
    const u = []; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { const s = i / 2, t = j / 2; u.push(gb.v(P(s, t, 0.0), N(s, t).negate(), 3, id)); }
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) gb.q(u[i * 3 + j], u[i * 3 + j + 1], u[(i + 1) * 3 + j + 1], u[(i + 1) * 3 + j]);
  }
  // rivet rows along the border
  const inset = 2.5, sp = 4.6, rs = inset / W, rt = inset / Hh, nx = Math.max(2, Math.round((W - 2 * inset) / sp)), ny = Math.max(2, Math.round((Hh - 2 * inset) / sp));
  const save = gb.col; gb.col = [0.12, 0.5, 0.8];
  const rv = (s, t) => addDome(gb, P(s, t, T), N(s, t), 0.55, 10, id);
  for (let i = 0; i <= nx; i++) { const s = lerp(rs, 1 - rs, i / nx); rv(s, rt); rv(s, 1 - rt); }
  for (let j = 1; j < ny; j++) { const t = lerp(rt, 1 - rt, j / ny); rv(rs, t); rv(1 - rs, t); }
  gb.col = save;
}

/* ---------- nose cap closing the head, with ring bands ---------- */
function buildNose() {
  const gb = new GB(), K = 56, NR = 16, x0 = 958, x1 = 1000.2, rings = [];
  gb.col = [0.30, 0.35, 0.7];
  for (let i = 0; i <= NR; i++) {
    const u = i / NR, x = lerp(x0, x1, 1 - Math.pow(1 - u, 1.0)); const ring = [];
    for (let k = 0; k < K; k++) { const phi = -Math.PI + k * TAU / K; const p = hullPoint(x, phi, 0.5); const n = i === NR ? V3(1, 0, 0) : hullNormal(Math.min(x, 999.0), phi); ring.push(gb.v(p, n, 6, 0.5)); }
    rings.push(ring);
  }
  for (let i = 0; i < NR; i++) for (let k = 0; k < K; k++) { const k1 = (k + 1) % K; gb.q(rings[i][k], rings[i][k1], rings[i + 1][k1], rings[i + 1][k]); }
  gb.col = [0.04, 0.3, 0.8]; for (const x of [964, 976, 988]) addRib(gb, x, -Math.PI + 0.02, Math.PI - 0.02, 64, 1.5, 1.4, 0.4, null);
  return shadowify(new THREE.Mesh(gb.geo(), MATS.hull));
}

/* ---------- ribs (arched beams) ---------- */
function addRib(gb, x, phiA, phiB, nseg, hw, hh, off, rnd) {
  const prof = [[-1, -0.6], [-0.7, -1], [0.7, -1], [1, -0.6], [1, 0.6], [0.7, 1], [-0.7, 1], [-1, 0.6]];
  const nrm = [[-1, -0.5], [0, -1], [0, -1], [1, -0.5], [1, 0.5], [0, 1], [0, 1], [-1, 0.5]];
  const rings = [];
  for (let k = 0; k <= nseg; k++) {
    const phi = lerp(phiA, phiB, k / nseg); const C = hullPoint(x, phi, off), N = hullNormal(x, phi); const ids = [];
    for (let s = 0; s < prof.length; s++) {
      const a = prof[s][0] * hw, b = prof[s][1] * hh; const p = C.clone().addScaledVector(V3(1, 0, 0), a).addScaledVector(N, b);
      const nn = V3(nrm[s][0], 0, 0).addScaledVector(N, nrm[s][1]).normalize(); ids.push(gb.v(p, nn, 0, 0));
    }
    rings.push(ids);
  }
  for (let k = 0; k < nseg; k++) for (let s = 0; s < prof.length; s++) { const s1 = (s + 1) % prof.length; gb.q(rings[k][s], rings[k + 1][s], rings[k + 1][s1], rings[k][s1]); }
  // bolt heads along the beam
  const save = gb.col; gb.col = [0.08, 0.5, 0.6];
  for (let k = 1; k < nseg; k += 3) { const phi = lerp(phiA, phiB, k / nseg); addDome(gb, hullPoint(x, phi, off + hh), hullNormal(x, phi), 0.7, 10, 0); }
  gb.col = save;
}
function buildRibs() {
  const rnd = mulberry32(77), gb = new GB();
  for (let i = -2; i <= 41; i++) {
    const x = HULL.x0 + i * HULL.dx + 20 * 0 + HULL.dx * 0 + 0;      // ribs on the ring boundaries
    if (x < -770 || x > 940) continue;
    const r = hullRel(x); const hw = clamp(2.6 + 2.6 * r, 2.6, 5.2), hh = clamp(2.2 + 2.0 * r, 2.2, 4.4);
    gb.col = [0.05 + rnd() * 0.15, 0.25 + rnd() * 0.3, 0.5]; // brass/bronze, light patina
    addRib(gb, x, -Math.PI * 0.86, Math.PI * 0.86, 72, hw, hh, -hh - 0.2, rnd);
  }
  const m = MATS.rib = makeMat({ vertexColors: true, feat: 0.25, bodyNoise: true, bump: 1.0, oil: 0.4 });
  return shadowify(new THREE.Mesh(gb.geo(), m));
}

/* ---------- instanced-mesh helper ---------- */
function makeInst(geo, mat, items, o = {}) {
  const n = items.length; const mesh = new THREE.InstancedMesh(geo, mat, n);
  const col = new Float32Array(n * 3);
  items.forEach((it, i) => { mesh.setMatrixAt(i, it.M); const c = it.col || [0.1, 0.3, 0.5]; col[i * 3] = c[0]; col[i * 3 + 1] = c[1]; col[i * 3 + 2] = c[2]; });
  mesh.instanceColor = new THREE.InstancedBufferAttribute(col, 3);
  if (items.some(it => it.anim)) { const a = new Float32Array(n * 4); items.forEach((it, i) => { const q = it.anim || [0, 0, 0, 0]; a.set(q, i * 4); }); geo.setAttribute('aAnim', new THREE.InstancedBufferAttribute(a, 4)); }
  if (items.some(it => it.flap)) { const a = new Float32Array(n * 4); items.forEach((it, i) => { const q = it.flap || [0, 0, 0, 0]; a.set(q, i * 4); }); geo.setAttribute('aFlap', new THREE.InstancedBufferAttribute(a, 4)); }
  mesh.instanceMatrix.needsUpdate = true; mesh.count = n;
  shadowify(mesh, { anim: items.some(it => it.anim), flap: items.some(it => it.flap), cast: o.cast, receive: o.receive });
  return mesh;
}
const _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _p = new THREE.Vector3(), _mm = new THREE.Matrix4();
function composeM(p, q, s) { return new THREE.Matrix4().compose(p, q, typeof s === 'number' ? new THREE.Vector3(s, s, s) : s); }
function basisQuat(xa, ya, za) { return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(xa, ya, za)); }
