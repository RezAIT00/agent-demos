/* ======================= de-extinction reserve + birds + butterflies ======================= */
const FUR = [0x8a4e2a, 0x7a4220, 0x9a5a30, 0x6e3a1c];
function furFn(lo, hi) { return (x, y, z) => { const h = clamp((y - lo) / (hi - lo), 0, 1), j = hash3(x, y, z, 5); let c = mixHex(0x4a2410, pickp(FUR, x, y, z), 0.35 + 0.65 * h); if (j < 0.12) c = shade(c, 0.7); return V(c); }; }
function mammothParts() {
  const body = new VB(46, 28, 18), c = 8;
  body.ell(18, 13, c, 13, 8.5, 7.5, 0, furFn(3, 20));
  body.ell(13, 18, c, 7, 5.5, 5.5, 0, furFn(6, 24));
  body.ell(31, 14, c, 6, 6.5, 5, 0, furFn(6, 22)); body.ell(31, 18, c, 4.5, 4.5, 4.4, 0, furFn(8, 24));
  for (const sg of [-1, 1]) { body.ell(26, 14, c + sg * 6.4, 3.2, 4.6, 0.9, 0, furFn(6, 20)); body.set(35, 14, c + sg * 4, V(0x1a1010)); }
  const trunk = [[36, 12], [38, 9], [38.5, 6], [37.5, 3.5], [36, 2]], rad = [2.2, 1.9, 1.7, 1.5, 1.2];
  for (let i = 0; i < trunk.length - 1; i++) for (let t = 0; t < 1; t += 0.25) body.sphere(lerp(trunk[i][0], trunk[i + 1][0], t), lerp(trunk[i][1], trunk[i + 1][1], t), c, lerp(rad[i], rad[i + 1], t), 0, (x, y, z) => V(mixHex(0x6a3a22, 0x9a5a38, hash3(x, y, z, 2))));
  for (const sg of [-1, 1]) { const tp = [[34, 9], [38, 6], [42, 5], [45, 7], [45.5, 11]]; for (let i = 0; i < tp.length - 1; i++) for (let t = 0; t < 1; t += 0.2) body.sphere(lerp(tp[i][0], tp[i + 1][0], t), lerp(tp[i][1], tp[i + 1][1], t), c + sg * (4.2 + 0.4 * i), 0.85, V(0xf4ead0)); }
  body.box(3, 12, c - 1, 6, 14, c + 1, V(0x3a1c0c));
  body.ell(18, 6, c, 12, 2.6, 7, 0, (x, y, z) => V(hash3(x, y, z, 8) < 0.5 ? 0x4a2410 : 0x5e3016));
  const leg = new VB(8, 14, 8); leg.cylY(4, 4, 2, 14, 3.1, 0, (x, y, z) => V(mixHex(0x4a2410, 0x7a4220, hash3(x, y, z, 3) * 0.6 + (y - 2) / 24))); leg.cylY(4, 4, 0, 2.5, 3.5, V(0xcdb890));
  return { body: meshVB(body, { s: 0.3, px: 18, py: 0, pz: c, jit: 0.03 }).solid, leg: meshVB(leg, { s: 0.3, px: 4, py: 13, pz: 4, jit: 0.03 }).solid };
}
const MAMMOTH = mammothParts();
function makeMammoth(scale) {
  const g = new THREE.Group(), body = new THREE.Mesh(MAMMOTH.body, MAT.soft); body.castShadow = body.receiveShadow = true; body.position.y = 0.9; g.add(body);
  const legs = [[8, -3.4, 0], [8, 3.4, 0.5], [26, -3.5, 0.5], [26, 3.5, 0]].map(([x, z, p]) => { const l = new THREE.Mesh(MAMMOTH.leg, MAT.soft); l.castShadow = true; l.position.set((x - 18) * 0.3, 13 * 0.3, (z) * 0.3); g.add(l); return { l, p }; });
  g.scale.setScalar(scale); world.add(g); g.userData.legs = legs; return g;
}
function elkParts() {
  const body = new VB(34, 30, 12), c = 6;
  body.ell(12, 14, c, 9, 4.8, 3.8, 0, (x, y, z) => V(y < 12 ? 0xb07a48 : 0x9a6638)); body.ell(3, 14, c, 3.2, 4, 3.4, V(0xf0e6d0)); body.ell(21, 19, c, 3, 5.5, 2.4, 0, (x, y, z) => V(0x8a5a30));
  body.ell(25, 24, c, 3.4, 2.4, 2.2, V(0x8a5a30)); body.box(27, 22, c - 1, 30, 24, c + 1, V(0x2a1a10));
  for (const sg of [-1, 1]) { const a = [[24, 26], [22, 31], [19, 35], [21, 38]]; for (let i = 0; i < a.length - 1; i++) body.line(a[i][0], a[i][1], c + sg * (1.5 + i * 0.9), a[i + 1][0], a[i + 1][1], c + sg * (2.4 + i * 0.9), V(0xe8d8b8), 0.5); body.line(21, 33, c + sg * 3, 25, 37, c + sg * 5, V(0xe8d8b8), 0.5); body.line(20, 30, c + sg * 2.5, 17, 36, c + sg * 6, V(0xe8d8b8), 0.5); }
  const leg = new VB(4, 14, 4); leg.cylY(2, 2, 0, 14, 1.1, 0, (x, y, z) => V(y < 3 ? 0x3a2a1c : 0x8a5a30));
  return { body: meshVB(body, { s: 0.3, px: 12, py: 0, pz: c, jit: 0.04 }).solid, leg: meshVB(leg, { s: 0.3, px: 2, py: 13, pz: 2 }).solid };
}
const ELK = elkParts();
function makeElk(scale) {
  const g = new THREE.Group(), body = new THREE.Mesh(ELK.body, MAT.soft); body.castShadow = true; g.add(body);
  const legs = [[5, -1.8, 0], [5, 1.8, 0.5], [19, -1.8, 0.5], [19, 1.8, 0]].map(([x, z, p]) => { const l = new THREE.Mesh(ELK.leg, MAT.soft); l.castShadow = true; l.position.set((x - 12) * 0.3, 13 * 0.3, z * 0.3); g.add(l); return { l, p }; });
  g.scale.setScalar(scale); world.add(g); g.userData.legs = legs; return g;
}
function dodoParts() {
  const b = new VB(20, 20, 12), c = 6;
  b.ell(9, 8, c, 6, 5, 4.5, V(0x7f93a3)); b.ell(9, 6, c, 5, 3, 4, V(0x9fb0bc)); b.ell(15, 13, c, 3, 3.6, 3, V(0x8aa0b0)); b.box(17, 13, c - 1, 18, 14, c + 1, V(0x111111));
  b.line(17, 12, c, 21, 11, c, V(0xe8c040), 0.9); b.line(20, 11, c, 21, 9, c, V(0xd8402e), 0.6); b.line(3, 9, c, 0, 12, c, V(0xdfe6ea), 0.9); b.line(3, 9, c + 1, 0, 11, c + 1, V(0xdfe6ea), 0.7);
  b.box(8, 1, c - 2, 9, 4, c - 1, V(0xe8b040)); b.box(8, 1, c + 1, 9, 4, c + 2, V(0xe8b040));
  return meshVB(b, { s: 0.22, px: 9, py: 0, pz: c, jit: 0.04 }).solid;
}
const DODO = dodoParts();

/* herd + wanderers ---------------------------------------------------- */
const HERD = [];
function setupFauna() {
  const Vc = LAY.valley.clear, cx = Vc.x, cz = Vc.z;
  const mk = [
    { sc: 1.0, r: 11, ph: 0.0, laps: 1, ex: 1.0, ez: 0.8 }, { sc: 0.92, r: 11, ph: 0.19, laps: 1, ex: 1.0, ez: 0.8 }, { sc: 1.05, r: 11, ph: 0.4, laps: 1, ex: 1.0, ez: 0.8 },
    { sc: 0.55, r: 7, ph: 0.12, laps: 1, ex: 1.0, ez: 0.8 }, { sc: 0.5, r: 7, ph: 0.55, laps: 1, ex: 1.0, ez: 0.8 }, { sc: 0.95, r: 15, ph: 0.72, laps: 1, ex: 1.0, ez: 0.7 }, { sc: 0.9, r: 15, ph: 0.85, laps: 1, ex: 1.0, ez: 0.7 },
  ];
  mk.forEach(m => { const g = makeMammoth(m.sc * 0.85); HERD.push({ g, kind: 'mam', cx: cx + 1, cz: cz - 3, ...m }); });
  [[-8, 4, 0.0, 0.3], [6, -8, 0.5, 0.3], [-4, 12, 0.3, 0.3], [-14, 14, 0.8, 0.28]].forEach((e, i) => { const g = makeElk(e[3] + 0.7); HERD.push({ g, kind: 'elk', cx: cx + e[0] - 4, cz: cz + e[1], r: 4.5 + i, ph: e[2], laps: 1, ex: 1, ez: 1, sc: 1 }); });
  const dod = [], dm = new THREE.InstancedMesh(DODO, MAT.soft, 7); dm.castShadow = true; dm.frustumCulled = false; world.add(dm);
  const dpaths = Array.from({ length: 7 }, (_, i) => ({ x: cx + 8 + Math.cos(i * 1.1) * 9, z: cz + 4 + Math.sin(i * 1.1) * 9, a: i * 0.7, d: 2.5 + (i % 3) }));
  const m4 = new THREE.Matrix4();
  onTime(t => {
    for (const h of HERD) {
      const a = TAU * (h.laps * t / LOOP + h.ph), rx = h.r * h.ex, rz = h.r * h.ez * 0.9 * 1.0;
      const x = h.cx + Math.cos(a) * rx, z = h.cz + Math.sin(a) * rz;
      const dx = -Math.sin(a) * rx, dz = Math.cos(a) * rz;
      const L = TAU * (rx + rz) / 2, stride = h.kind === 'mam' ? 3.3 * h.sc : 3.0, N = Math.max(2, Math.round(L / stride)), cyc = TAU * N * (h.laps * t / LOOP + h.ph);
      const gy0 = (gY(x, z) + gY(x + dx / Math.hypot(dx, dz) * 2, z + dz / Math.hypot(dx, dz) * 2) + gY(x - dx / Math.hypot(dx, dz) * 2, z - dz / Math.hypot(dx, dz) * 2)) / 3;
      h.g.position.set(x, gy0 + 0.05 + 0.1 * Math.abs(Math.sin(cyc)) * h.sc * 0.4, z);
      h.g.rotation.y = Math.atan2(-dz, dx);           // model forward is +x
      h.g.rotation.z = 0.02 * Math.sin(cyc);
      for (const lg of h.g.userData.legs) lg.l.rotation.z = 0.5 * Math.sin(cyc + lg.p * TAU) * (h.kind === 'mam' ? 0.75 : 1);
    }
    dpaths.forEach((p, i) => {
      const s = sinT(t, 1, p.a), v = cosT(t, 1, p.a), x = p.x + s * p.d, z = p.z + 0.5 * s * p.d, gy2 = gY(x, z);
      TMP.e.set(0, Math.atan2(-0.5 * (v > 0 ? 1 : -1), v > 0 ? 1 : -1), 0.12 * Math.sin(TAU * (6 * t / LOOP + i)), 'YXZ'); TMP.q.setFromEuler(TMP.e); TMP.v.set(x, gy2 + 0.05, z); TMP.s.set(1, 1, 1); m4.compose(TMP.v, TMP.q, TMP.s); dm.setMatrixAt(i, m4);
    });
    dm.instanceMatrix.needsUpdate = true;
  });
  /* keepers and visitors in the reserve */
  for (let k = 0; k < 6; k++) { const a = k * 1.0 + 0.4, x = cx + Math.cos(a) * 21, z = cz + Math.sin(a) * 17; addAgent(stroll([[x, z], [x + 4 * Math.cos(a), z + 3]], k * 0.17)); }
  addAgent(still(cx - 13, cz + 3, Math.PI * 0.5, 2, null, 0, 0.1)); addAgent(still(cx + 14, cz - 6, -Math.PI * 0.5, 0, null, 0, 0.3));
  BEAM_TARGETS.push({ x: cx, y: gY(cx, cz) + 4, z: cz });
}

/* ------------------------------------------------------------------ birds */
function setupBirds() {
  const wing = (sg) => { const v = new VB(14, 2, 8); for (let x = 0; x < 14; x++) { const w = Math.round(5 - x * 0.28); for (let z = 0; z < Math.max(1, w); z++) v.set(sg > 0 ? x : 13 - x, 0, 3 + z - (x > 8 ? 2 : 0), V(0xffffff)); } return meshVB(v, { s: 0.16, px: sg > 0 ? 0 : 14, py: 0, pz: 4, jit: 0, ao: false }).solid; };
  const NB = 44;
  const mkI = (g, col) => { const m = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ color: col, roughness: 0.7, side: THREE.DoubleSide }), NB); m.frustumCulled = false; m.castShadow = true; world.add(m); return m; };
  const wl = mkI(wing(-1), 0xf4f1ea), wr = mkI(wing(1), 0xf4f1ea);
  const bg = new THREE.BoxGeometry(0.5, 0.45, 1.3); const bm = new THREE.InstancedMesh(bg, new THREE.MeshStandardMaterial({ color: 0xe8e2d4, roughness: 0.7 }), NB); bm.frustumCulled = false; world.add(bm);
  const flocks = [];
  for (let i = 0; i < NB; i++) { const f = i % 4; flocks.push({ f, cx: [-70, 60, -150, 120][f] + (hash3(i, 1, 1, 1) - 0.5) * 6, cz: [30, -10, 20, 40][f], cy: [44, 70, 30, 58][f] + (hash3(i, 2, 2, 2) - 0.5) * 8, r: [26, 34, 22, 30][f] + (hash3(i, 3, 3, 3) - 0.5) * 5, laps: f % 2 ? -1 : 1, ph: f * 0.23 + (i / NB) * 0.12 + hash3(i, 4, 4, 4) * 0.05 }); }
  const m4 = new THREE.Matrix4(), mw = new THREE.Matrix4(), qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), P = new THREE.Vector3(), Sc = new THREE.Vector3(1, 1, 1);
  onTime(t => {
    flocks.forEach((b, i) => {
      const a = TAU * (b.laps * t / LOOP + b.ph), x = b.cx + Math.cos(a) * b.r, z = b.cz + Math.sin(a) * b.r * 0.8, y = b.cy + 2.5 * Math.sin(TAU * (2 * t / LOOP + i * 0.3));
      const yaw = Math.atan2(-Math.sin(a) * b.laps, Math.cos(a) * b.laps * 0.8) , bank = -0.35 * b.laps;
      TMP.e.set(0.1 * Math.cos(TAU * (2 * t / LOOP + i * 0.3)), yaw, bank, 'YXZ'); qa.setFromEuler(TMP.e); P.set(x, y, z);
      m4.compose(P, qa, Sc); bm.setMatrixAt(i, m4);
      const fl = 0.7 * Math.sin(TAU * (5 * t / LOOP * 2 + i * 0.37));
      for (const [mesh, sgn] of [[wr, 1], [wl, -1]]) { TMP.e.set(0, 0, sgn * fl); qb.setFromEuler(TMP.e); mw.compose(P, qa, Sc); const lm = new THREE.Matrix4().compose(new THREE.Vector3(sgn * 0.2, 0.1, 0), qb, Sc); mw.multiply(lm); mesh.setMatrixAt(i, mw); }
    });
    for (const m of [wl, wr, bm]) m.instanceMatrix.needsUpdate = true;
  });
}

/* ------------------------------------------------------------ butterflies */
function setupButterflies() {
  const NBF = 30, v = new VB(6, 1, 6); v.box(0, 0, 0, 5, 1, 5, V(0xffffff));
  const g = meshVB(v, { s: 0.18, px: 0, py: 0, pz: 3, jit: 0, ao: false }).solid;
  const g2 = g.clone(); g2.scale(-1, 1, 1);
  const mats = [0xff9a2e, 0x3fa0ff, 0xffd84a, 0xff6fb0, 0xb07cff, 0xffffff];
  const mk = geo => { const m = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide }), NBF); m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(NBF * 3), 3); m.frustumCulled = false; world.add(m); return m; };
  const A = mk(g), B = mk(g2), col = new THREE.Color();
  const zones = [[-95, 10, 20], [-60, 8, 12], [50, 18, 15], [80, 10, 14], [10, 24, 18], [-120, 40, 12], [30, 5, 10]];
  const items = Array.from({ length: NBF }, (_, i) => { const z = zones[i % zones.length]; col.setHex(mats[i % mats.length]); A.setColorAt(i, col); B.setColorAt(i, col); return { cx: z[0] + (hash3(i, 1, 2, 3) - 0.5) * z[2], cz: z[1] + (hash3(i, 3, 2, 1) - 0.5) * z[2], r: 2 + hash3(i, 5, 5, 5) * 4, ph: hash3(i, 6, 6, 6), laps: 1 + (i % 2) }; });
  A.instanceColor.needsUpdate = B.instanceColor.needsUpdate = true;
  const m4 = new THREE.Matrix4(), qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), P = new THREE.Vector3(), S1 = new THREE.Vector3(1, 1, 1), mw = new THREE.Matrix4();
  onTime(t => {
    items.forEach((b, i) => {
      const a = TAU * (b.laps * t / LOOP + b.ph), x = b.cx + Math.cos(a) * b.r, z = b.cz + Math.sin(a * 2) * b.r * 0.6, gyy = gY(x, z), y = gyy + 2.2 + 1.2 * Math.sin(TAU * (3 * t / LOOP + b.ph * 4));
      TMP.e.set(0, Math.atan2(-Math.sin(a), Math.cos(a)), 0, 'YXZ'); qa.setFromEuler(TMP.e); P.set(x, y, z);
      const fl = 0.2 + 0.9 * Math.abs(Math.sin(TAU * (6 * t / LOOP + i * 0.17)));
      for (const [m, s] of [[A, 1], [B, -1]]) { TMP.e.set(0, 0, s * fl); qb.setFromEuler(TMP.e); mw.compose(P, qa, S1); mw.multiply(new THREE.Matrix4().makeRotationFromQuaternion(qb)); m.setMatrixAt(i, mw); }
    });
    A.instanceMatrix.needsUpdate = B.instanceMatrix.needsUpdate = true;
  });
}
