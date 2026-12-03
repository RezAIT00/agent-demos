/* ================================ eight floating islets ================================ */
const ISLETS = [];
const isletOff = (id, t) => { const a = TAU * (t / LOOP + id * 0.37); return [0.7 * Math.sin(a), 1.4 * Math.sin(2 * a + 1), 0.7 * Math.cos(a)]; };
function isletBase(seed, R, depth) {
  const r = rng(seed), n = Math.ceil(R * 2 + 8), c = n / 2, ny = depth + 30, vb = new VB(n, ny, n), top = depth;     // top surface plane at voxel y = top
  for (let z = 0; z < n; z++) for (let x = 0; x < n; x++) {
    const dx = x + 0.5 - c, dz = z + 0.5 - c, d = Math.hypot(dx, dz), a = Math.atan2(dz, dx);
    const Re = R * (1 + 0.14 * Math.sin(a * 3 + seed) + 0.07 * Math.sin(a * 5 + seed * 2)); if (d > Re) continue;
    const f = d / Re, bot = Math.round(top - (depth - 2) * Math.pow(1 - f, 0.9) - 3 - 3 * (1 - f) * hash3(x, z, seed, 1));
    for (let y = Math.max(0, bot); y < top; y++) { const dd = top - 1 - y; vb.set(x, y, z, V(dd === 0 ? pickp(PALS.grass, x, y, z) : dd < 3 ? pickp(PALS.dirt, x, y, z) : strataColor(x * 1.0, y - 40, z * 1.0))); }
    if (f > 0.9 && hash3(x, z, seed, 5) < 0.5) for (let k = 1; k < 3 + Math.floor(hash3(x, z, seed, 6) * 7); k++) vb.setIfEmpty(x, top - 1 - k, z, V(hash3(x, z, k, 3) < 0.2 ? 0xffd34a : pickp([0x3fae44, 0x52b848], x, k, z)));
    if (hash3(x, z, seed, 9) < 0.03) vb.set(x, top, z, V(pickp(FLOWER_COLS, x, z, 1)));
  }
  return { vb, c, top, n };
}
function addIslet(def) {
  const { x, y, z, R, depth, seed, id } = def;
  const isl = isletBase(seed, R, depth), g = new THREE.Group(); g.position.set(x, y, z); world.add(g);
  const top = isl.top, c = isl.c, vs = 0.5;
  const ctx = { vb: isl.vb, c, top, vs, g, id, x, y, z, w: (vx, vy, vz) => ({ x: x + (vx - c) * vs, y: y + (vy - top) * vs, z: z + (vz - c) * vs }), agent: (fn, robot, cols) => addAgent(t => { const r = fn(t), o = isletOff(id, t); r[0] += o[0]; r[1] += o[1]; r[2] += o[2]; return r; }, robot, cols) };
  def.prop(ctx);
  const mesh = build(isl.vb, { s: vs, px: c, py: top, pz: c, mat: MAT.vox, jit: 0.05 }); g.add(mesh);
  ISLETS.push({ g, x, y, z, ph0: id * 0.37 });
  return ctx;
}
const J = hex => V(hex);
function buildIslets() {
  const defs = [
    { id: 1, x: -222, y: 0, z: 70, R: 17, depth: 22, seed: 11, prop: c => {  // robot pruning a bonsai
      const { vb, c: ce, top, g } = c;
      vb.box(ce - 3, top, ce - 3, ce + 3, top + 3, ce + 3, J(0xc4623a)); vb.box(ce - 3, top + 2, ce - 3, ce + 3, top + 3, ce + 3, J(0x8a4a2c));
      const tr = [[0, 3], [1, 6], [-1, 9], [0, 12], [2, 14]]; for (let i = 0; i < tr.length - 1; i++) vb.line(ce + tr[i][0], top + tr[i][1], ce, ce + tr[i + 1][0], top + tr[i + 1][1], ce, J(0x6b4a2e), 0.9);
      [[2, 9, 6, 2.4], [-3, 12, 5, 2.2], [1, 15, 5.5, 2.2], [4, 13, 3.5, 1.8]].forEach(([dx, y, rr, ry]) => vb.ell(ce + dx, top + y, ce, rr, ry, rr * 0.9, 0, (a, b, d) => J(mixHex(0x2f8e3c, 0x7bd84c, hash3(a, b, d, 2)))));
      vb.box(ce + 9, top, ce - 2, ce + 12, top + 4, ce + 1, J(0xa8a8b0)); vb.box(ce + 8, top + 4, ce - 3, ce + 13, top + 5, ce + 2, J(0x8a8a92)); vb.set(ce + 10, top + 5, ce - 1, J(0xffd890, 3));
      const w = c.w(ce - 7, top, ce + 2);
      c.agent(t => [w.x, w.y, w.z, 0.5 * Math.PI + 0.3 * sinT(t, 2), Math.floor(t * 3) % 2 ? 2 : 0, 1.5], true);
    } },
    { id: 2, x: -190, y: 74, z: -26, R: 15, depth: 20, seed: 22, prop: c => {   // mammoth calf + keeper
      const { vb, c: ce, top, g } = c;
      vb.box(ce + 4, top, ce - 8, ce + 9, top + 3, ce - 5, J(0xd8b050)); vb.box(ce - 9, top, ce + 3, ce - 5, top + 3, ce + 5, J(0x8a5c38)); vb.box(ce - 8, top + 3, ce + 3, ce - 6, top + 4, ce + 5, J(0x5ec6ff));
      vb.cylY(ce + 8, ce + 5, top, top + 11, 1, J(0x6b4a2e)); vb.sphere(ce + 8, top + 13, ce + 5, 4, J(0x3fae44), (a, b, d) => J(mixHex(0x2f8e3c, 0x86e058, hash3(a, b, d, 2))));
      const calf = makeMammoth(0.42), w = c.w(ce - 1, top, ce); g.add(calf); const wy = w.y - c.y; calf.position.set(w.x - c.x, wy, w.z - c.z); calf.rotation.y = 0.6;
      onTime(t => { calf.position.y = wy + 0.12 * Math.abs(sinT(t, 4)); calf.userData.legs.forEach(l => l.l.rotation.z = 0.12 * Math.sin(TAU * (2 * t / LOOP + l.p))); });
      const k = c.w(ce + 3.5, top, ce + 3); c.agent(t => [k.x, k.y, k.z, -2.3, Math.floor(t * 1.5) % 2 ? 2 : 0, 1.0]);
    } },
    { id: 3, x: 220, y: 8, z: 56, R: 16, depth: 21, seed: 33, prop: c => {   // painter + drone palette
      const { vb, c: ce, top, g } = c;
      for (const dz of [-3, 0, 3]) vb.line(ce + dz * 0.4, top, ce + dz, ce, top + 12, ce, J(0x8a5c38));
      vb.box(ce - 5, top + 5, ce - 1, ce + 5, top + 12, ce, J(0xf6f1e4)); vb.fill((x, y, z) => { const h = hash3(x, y, 4, 4); return h < 0.5 ? J([0xff7a5a, 0xffd34a, 0x4fa8e8, 0x55d36b, 0xb06bff][Math.floor(hash3(x, 9, y, 3) * 5)]) : 0; }, ce - 4, top + 6, ce - 1, ce + 4, top + 11, ce);
      vb.box(ce - 6, top, ce + 6, ce - 3, top + 3, ce + 9, J(0xc4623a)); vb.cylY(ce + 7, ce - 6, top, top + 5, 1.2, J(0xe8d8b8));
      for (let k = 0; k < 4; k++) vb.cylY(ce + 5 + k, ce + 7, top, top + 1, 0.9, J([0xff5a5a, 0x4fa8e8, 0xffd34a, 0x55d36b][k]));
      const w = c.w(ce + 0, top, ce + 4); c.agent(t => [w.x, w.y, w.z, Math.PI, Math.floor(t * 2) % 2 ? 2 : 0, 1.0]);
      const dm = new THREE.Mesh(droneGeo, MAT.ceramic); g.add(dm);
      const pal = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 0.14, 12), new THREE.MeshStandardMaterial({ color: 0xf4efe4, roughness: 0.6 })); g.add(pal);
      const dots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.22, 6, 5), new THREE.MeshBasicMaterial({ color: 0xffffff }), 5); dots.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(15), 3); g.add(dots);
      const dc = new THREE.Color(); [0xff5a5a, 0x4fa8e8, 0xffd34a, 0x55d36b, 0xb06bff].forEach((h, i) => { dc.setHex(h); dots.setColorAt(i, dc); });
      const lx = w.x - c.x, ly = w.y - c.y, lz = w.z - c.z;
      onTime(t => { const px = lx - 3.2, py = ly + 4.4 + 0.5 * sinT(t, 2), pz = lz + 1.2; dm.position.set(px, py + 1.1, pz); dm.rotation.y = 0.8 * sinT(t, 1); pal.position.set(px, py + 0.1, pz); pal.rotation.z = 0.2; for (let i = 0; i < 5; i++) { TMP.m.makeTranslation(px + Math.cos(i * 1.3) * 0.6, py + 0.25, pz + Math.sin(i * 1.3) * 0.6); dots.setMatrixAt(i, TMP.m); } dots.instanceMatrix.needsUpdate = true; });
    } },
    { id: 4, x: 196, y: -42, z: 14, R: 15, depth: 20, seed: 44, prop: c => {   // quantum chandelier under a bell
      const { vb, c: ce, top, g, vs } = c;
      vb.cylY(ce, ce, top, top + 3, 8, J(0xf4f1ea)); vb.ringY(ce, ce, top + 2, top + 3, 8, 1.2, J(0xe8b84a)); vb.cylY(ce, ce, top + 3, top + 5, 3, J(0xe8b84a));
      for (let z = 0; z < vb.sz; z++) for (let y = top + 3; y < top + 30; y++) for (let x = 0; x < vb.sx; x++) { const d = Math.hypot(x + 0.5 - ce, y - top - 3 + 0.5, z + 0.5 - ce); if (d <= 11 && d > 9.9) vb.set(x, y, z, GL(0xdff1ff)); }
      vb.cylY(ce, ce, top + 14, top + 16, 1, J(0xe8b84a));
      const cg = new THREE.Group(); cg.position.copy(c.w(ce, top + 8, ce)); cg.position.sub(new THREE.Vector3(c.x, c.y, c.z)); g.add(cg);
      const tiers = [[7, 0, 1], [5, 0, -1], [3, 0, 2]], goldM = MAT.gold; const nodes = [];
      tiers.forEach(([rr, yy, sp], ti) => {
        const v = new VB(40, 8, 40); v.ringY(20, 20, 3, 5, rr * 2, 1.4, J(0xf0b840)); for (let k = 0; k < 6 + ti * 0; k++) { const a = k / 6 * TAU; const px = 20 + Math.cos(a) * rr * 2, pz = 20 + Math.sin(a) * rr * 2; v.line(px, 3, pz, px, 0, pz, J(0xf0b840), 0.4); v.box(Math.round(px) - 1, 3, Math.round(pz) - 1, Math.round(px) + 1, 5, Math.round(pz) + 1, J(0xe8b84a)); }
        const gm = build(v, { s: 0.25, px: 20, py: 3, pz: 20, mat: goldM, jit: 0.02 }); const h = new THREE.Group(); h.position.y = 3.6 - ti * 1.5 + 0.0; h.add(gm); cg.add(h);
        for (let k = 0; k < 6; k++) { const a = k / 6 * TAU, nd = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 3, 5) })); nd.position.set(Math.cos(a) * rr * 0.5 * 0.99 * 1.0, -1.1, Math.sin(a) * rr * 0.5); h.add(nd); nodes.push({ nd, k, ti }); }
        h.userData = { sp, ti }; nodes.hold = (nodes.hold || []); nodes.hold.push(h);
      });
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 6, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(2, 3, 4) })); rod.position.y = 2; cg.add(rod);
      const core = new THREE.Mesh(new THREE.SphereGeometry(0.5, 10, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 4, 3) })); core.position.y = 0.4; cg.add(core);
      const mist = new Soft(16, { add: true, order: 7 }); const w0 = c.w(ce, top + 1, ce);
      onTime(t => { nodes.hold.forEach(h => h.rotation.y = TAU * h.userData.sp * ph(t) * (h.userData.ti % 2 ? -1 : 1) * 1); nodes.forEach(({ nd, k, ti }) => { const v = 0.5 + 0.5 * Math.sin(TAU * (3 * t / LOOP + k * 0.17 + ti * 0.3)); nd.material.color.setRGB(1 + 3 * v, 2 + 3 * v, 3 + 4 * v); }); core.scale.setScalar(1 + 0.25 * sinT(t, 3));
        for (let i = 0; i < 16; i++) { const a = TAU * (i / 16 + t / LOOP), rr = 5 + 1.5 * Math.sin(i * 2.7); mist.set(i, w0.x + Math.cos(a) * rr, w0.y + 0.4 + 0.2 * Math.sin(i), w0.z + Math.sin(a) * rr, 4.5, 0.12, 0.6, 0.85, 1); } mist.upload(); });
    } },
    { id: 5, x: -88, y: -44, z: 140, R: 15, depth: 20, seed: 55, prop: c => {   // bubble house + hammock
      const { vb, c: ce, top, g } = c; const Rb = 13;
      for (let z = 0; z < vb.sz; z++) for (let y = top; y < top + 22; y++) for (let x = 0; x < vb.sx; x++) { const d = Math.hypot(x + 0.5 - ce, y - top + 0.5, z + 0.5 - ce); if (d <= Rb && d > Rb - 1.2) vb.set(x, y, z, GL(0xe6f6ff)); }
      vb.cylY(ce, ce, top, top + 1, 11, J(0xe8d2a8)); vb.ringY(ce, ce, top, top + 2, Rb - 0.4, 1.6, J(0xe8b84a));
      vb.box(ce - 9, top + 1, ce - 3, ce - 8, top + 10, ce - 2, J(0x8a5c38)); vb.box(ce + 7, top + 1, ce - 3, ce + 8, top + 10, ce - 2, J(0x8a5c38));
      for (let x = 0; x < 15; x++) { const u = x / 14, y = top + 9 - Math.round(4 * Math.sin(Math.PI * u)); vb.box(ce - 8 + x, y - 1, ce - 4, ce - 7 + x, y, ce - 1, J(x % 4 < 2 ? 0xff7a5a : 0xfff0d8)); }
      vb.box(ce + 2, top + 1, ce + 3, ce + 8, top + 4, ce + 8, J(0x35c9b4)); vb.cylY(ce - 5, ce + 5, top + 1, top + 3, 1.5, J(0xc4623a)); vb.sphere(ce - 5, top + 5, ce + 5, 2.2, J(0x3fae44));
      vb.set(ce + 4, top + 8, ce + 4, J(0xffd890, 3)); vb.cylY(ce + 14, ce - 2, top, top + 10, 0.8, J(0x9a7a4a)); for (let a = 0; a < 6; a++) vb.line(ce + 14, top + 10, ce - 2, ce + 14 + Math.cos(a) * 5, top + 8, ce - 2 + Math.sin(a) * 5, J(0x4fc050));
      const w = c.w(ce - 1, top + 5, ce - 2); c.agent(t => [w.x, w.y + 0.15 * sinT(t, 1), w.z, Math.PI / 2, 3, 1.0, 0, 0.12 * sinT(t, 1)]);
    } },
    { id: 6, x: 168, y: 124, z: -66, R: 16, depth: 21, seed: 66, prop: c => {   // library tree
      const { vb, c: ce, top, g } = c;
      vb.cylY(ce, ce, top, top + 16, 3.2, J(0x8a5c38), (x, y, z) => J(hash3(x, y, z, 4) < 0.25 ? 0x6e4a2c : 0x8a5c38));
      [[0, 1], [2, 1], [4, -1], [1, 1]].forEach(([k, s], i) => { const a = i * 1.6 + 0.4, y0 = top + 6 + k * 3; vb.line(ce, y0, ce, ce + Math.cos(a) * 10, y0 + 2, ce + Math.sin(a) * 10, J(0x7a5230), 1.3); for (let j = 0; j < 8; j++) { const px = Math.round(ce + Math.cos(a) * (3 + j)), pz = Math.round(ce + Math.sin(a) * (3 + j)); const yy = y0 + 1 + Math.round(j * 0.2); vb.box(px - 1, yy + 1, pz - 1, px + 2, yy + 2, pz + 2, J(0xb07a48)); vb.box(px - 1, yy + 2, pz, px + 1, yy + 4 + (j % 2), pz + 1, J([0xd8402e, 0x2e6fd8, 0xe8c030, 0x35a050, 0x8a4ad8, 0xe87a2e][(i * 3 + j) % 6])); } });
      vb.sphere(ce, top + 21, ce, 8, J(0x3fae44), (a, b, d) => (hash3(a, b, d, 7) < 0.22 ? J(0xfff0a0) : J(mixHex(0x2f8e3c, 0x86e058, hash3(a, b, d, 2)))));
      vb.box(ce + 7, top, ce - 8, ce + 10, top + 5, ce - 4, J(0x8a5c38)); vb.box(ce + 7, top + 5, ce - 8, ce + 10, top + 6, ce - 4, J(0xd8402e));
      const bk = new THREE.InstancedMesh(new THREE.BoxGeometry(0.9, 0.12, 0.7), new THREE.MeshBasicMaterial({ color: 0xffffff }), 6); bk.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(18), 3); g.add(bk);
      const bc = new THREE.Color(); [0xd8402e, 0x2e6fd8, 0xe8c030, 0x35a050, 0x8a4ad8, 0xe87a2e].forEach((h, i) => { bc.setHex(h); bk.setColorAt(i, bc); });
      const cen = c.w(ce, top + 14, ce);
      onTime(t => { for (let i = 0; i < 6; i++) { const a = TAU * (t / LOOP + i / 6), rr = 6.5 + 0.6 * Math.sin(i * 2); TMP.e.set(0.3 * Math.sin(a * 2), -a, 0.4); TMP.q.setFromEuler(TMP.e); TMP.v.set(Math.cos(a) * rr, 3 + 1.4 * Math.sin(TAU * (2 * t / LOOP + i * 0.2)), Math.sin(a) * rr); TMP.s.set(1, 1, 1); TMP.m.compose(TMP.v, TMP.q, TMP.s); bk.setMatrixAt(i, TMP.m); } bk.instanceMatrix.needsUpdate = true; });
      bk.position.set(cen.x - c.x, cen.y - c.y, cen.z - c.z);
      const w = c.w(ce + 8, top, ce + 3); c.agent(still(w.x, w.z, -1.8, 3, w.y, 0, 0.2), true);
    } },
    { id: 7, x: -236, y: -42, z: 8, R: 17, depth: 22, seed: 77, prop: c => {   // meditation pavilion + koi pond
      const { vb, c: ce, top, g } = c;
      vb.cylY(ce - 4, ce - 2, top, top + 2, 6, J(0xe8d2a8)); for (const [dx, dz] of [[-9, -6], [1, -6], [-9, 4], [1, 4]]) vb.box(ce + dx, top + 2, ce + dz, ce + dx + 2, top + 12, ce + dz + 2, J(0xc4302a));
      for (let k = 0; k < 4; k++) { const hw = 8 - k * 1.6, y = top + 12 + k; vb.box(ce - 4 - hw, y, ce - 1 - hw, ce - 4 + hw + 2, y + 1, ce - 1 + hw + 2, J(k === 3 ? 0xe8b84a : 0x3a3f4a)); }
      vb.box(ce - 8, top + 17, ce - 5, ce - 2, top + 20, ce + 1, J(0x3a3f4a)); vb.set(ce - 5, top + 21, ce - 2, J(0xe8b84a));
      vb.cylY(ce + 7, ce + 3, top, top + 7, 1.1, J(0xa8a8b0)); vb.box(ce + 5, top + 7, ce + 1, ce + 10, top + 10, ce + 6, J(0xb8b8c0)); vb.set(ce + 7, top + 8, ce + 3, J(0xffd890, 4));
      const px = c.w(ce + 6, top, ce - 4), PR = 5.2;
      vb.cylY(ce + 5, ce - 6, top - 2, top, 9.5, J(0x6aa0b0));
      const pond = new THREE.Mesh(new THREE.CircleGeometry(4.6, 28).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.1, 0.55, 0.7) })); pond.position.set(px.x - c.x, px.y - c.y - 0.15, px.z - c.z); g.add(pond);
      const kg = new THREE.CapsuleGeometry(0.16, 0.5, 3, 6).rotateZ(Math.PI / 2), kois = new THREE.InstancedMesh(kg, new THREE.MeshBasicMaterial({ color: 0xffffff }), 7); kois.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(21), 3); g.add(kois);
      const kc = new THREE.Color(); [0xff7a2a, 0xffffff, 0xff4a2a, 0xffc040, 0xffffff, 0xff7a2a, 0xf0f0f0].forEach((h, i) => { kc.setHex(h); kc.multiplyScalar(1.5); kois.setColorAt(i, kc); });
      for (let i = 0; i < 4; i++) { const pad = new THREE.Mesh(new THREE.CircleGeometry(0.5, 8).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: i % 2 ? 0x55c050 : 0x3fae44 })); pad.position.set(px.x - c.x + Math.cos(i * 2) * 2.4, px.y - c.y - 0.1, px.z - c.z + Math.sin(i * 2) * 2.4); g.add(pad); }
      onTime(t => { for (let i = 0; i < 7; i++) { const a = TAU * ((i % 2 ? -1 : 1) * (1 + (i % 3)) * t / LOOP + i * 0.9), rr = 1.2 + (i % 4) * 0.7; TMP.e.set(0, -a * ((i % 2) ? -1 : 1) + Math.PI / 2 * ((i % 2) ? -1 : 1) * 0 + (i % 2 ? Math.PI : 0), 0); TMP.q.setFromEuler(TMP.e); TMP.v.set(px.x - c.x + Math.cos(a) * rr, px.y - c.y - 0.1, px.z - c.z + Math.sin(a) * rr); TMP.s.set(1, 1, 1); TMP.m.compose(TMP.v, TMP.q, TMP.s); kois.setMatrixAt(i, TMP.m); } kois.instanceMatrix.needsUpdate = true; });
      const w = c.w(ce - 4, top + 2, ce - 2); c.agent(still(w.x, w.z, 1.0, 3, w.y, 0.03, 0.1));
    } },
    { id: 8, x: 140, y: -50, z: 140, R: 17, depth: 22, seed: 88, prop: c => {   // mini waterfall + rainbow
      const { vb, c: ce, top, g, vs } = c;
      for (let z = 0; z < vb.sz; z++) for (let x = 0; x < vb.sx; x++) { const d = Math.hypot(x + 0.5 - ce + 4, z + 0.5 - ce - 4); if (d < 7) { const h = Math.round(6 * (1 - d / 7)); for (let y = top; y < top + h; y++) vb.set(x, y, z, J(y > top + 4 ? 0xf4f8ff : pickp([0x8a8f98, 0x7b808a], x, y, z))); } }
      vb.cylY(ce + 4, ce - 6, top, top + 2, 3, J(0x4fc8e8)); for (let k = 0; k < 8; k++) vb.cylY(ce + 4 - k * 0.2, ce - 2 - k * 0.2 + 0 * k, top, top + 1, 1.6, J(0x4fc8e8));
      vb.cylY(ce - 6, ce + 6, top, top + 8, 1, J(0x7a5636)); vb.sphere(ce - 6, top + 11, ce + 6, 3.6, J(0x3fae44), (a, b, d) => J(mixHex(0x2f8e3c, 0x86e058, hash3(a, b, d, 2))));
      const lipW = c.w(ce + 4, top, ce - 12.5), fx = { x: lipW.x, y: lipW.y + 0.1, z: lipW.z, dx: 0, dz: -1, w: 2.6, len: 34, small: true, out: 1.8 };
      fx.mesh = makeFall(fx); g.add(fx.mesh); fx.mesh.position.set(-c.x, -c.y, -c.z); FALLS.push(fx); fx.mist = new Soft(18, { order: 7 });
      const colors = [0xff3a3a, 0xff9a2a, 0xffe040, 0x4fdc50, 0x40b0ff, 0x4a50e8, 0xa050e0];
      const rb = new THREE.Group(); colors.forEach((cl, i) => { const a = new THREE.Mesh(new THREE.TorusGeometry(12 - i * 0.5, 0.24, 6, 48, Math.PI), new THREE.MeshBasicMaterial({ color: new THREE.Color(cl).multiplyScalar(1.8), transparent: true, opacity: 0.5, depthWrite: false })); rb.add(a); });
      rb.position.set(lipW.x - c.x + 2, lipW.y - c.y - 6, lipW.z - c.z - 3); rb.rotation.y = 0.0; g.add(rb); rb.children.forEach(m => m.renderOrder = 8);
      onTime(t => { rb.children.forEach((m, i) => m.material.opacity = 0.42 + 0.14 * Math.sin(TAU * (2 * t / LOOP + i * 0.1))); });
      const w = c.w(ce - 9, top, ce + 2); c.agent(still(w.x, w.z, 1.4, 2, w.y, 0, 0.3));
    } },
  ];
  defs.forEach(addIslet);
  onTime(t => { for (const it of ISLETS) { const a = TAU * (t / LOOP + it.ph0); it.g.position.set(it.x + 0.7 * Math.sin(a), it.y + 1.4 * Math.sin(a * 2 + 1), it.z + 0.7 * Math.cos(a)); it.g.rotation.y = 0.06 * Math.sin(a); } });
}
