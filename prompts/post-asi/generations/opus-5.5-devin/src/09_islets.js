// ===================== LEVITATION CRYSTALS under the main island =====================
{
  const crystalGeo = (() => {
    const g = new GB();
    g.geo(new THREE.CylinderGeometry(1, 1, 1, 6, 1), M4(0, -0.5, 0), 0xffffff);
    g.geo(new THREE.ConeGeometry(1, 0.55, 6, 1), M4(0, -1.27, 0, 0, Math.PI), 0xffffff);
    g.geo(new THREE.ConeGeometry(1, 0.3, 6, 1), M4(0, 0.15, 0), 0xffffff);
    return g.build();
  })();
  const cMat = new THREE.MeshStandardMaterial({ vertexColors: true, color: 0xe6fbff, emissive: 0x8fe6ff, emissiveIntensity: 2.0, roughness: 0.06, metalness: 0.0, transparent: true, opacity: 0.94, flatShading: true });
  const SPOTS = [[-40, -26, 5.2, 34, 0.0], [32, -30, 4.8, 32, 0.37], [-102, -22, 4.4, 28, 0.71], [90, -30, 4.6, 30, 0.19], [-4, -16, 4.0, 24, 0.44]];
  const CRY = [];
  for (const [x, z, r, len, ph0] of SPOTS) {
    const bot = BOT[cidx(x, z)];
    const grp = new THREE.Group();
    grp.position.set(x + 0.5, bot + 7, z + 0.5);
    const tilt = Math.atan2(z + 40, 120) * 0.35;
    grp.rotation.set(tilt, ph0 * 3, (x / 200) * 0.3);
    const main = new THREE.Mesh(crystalGeo, cMat); main.scale.set(r, len, r);
    grp.add(main);
    for (let k = 0; k < 3; k++) {
      const s = new THREE.Mesh(crystalGeo, cMat);
      const a = k / 3 * TAU + ph0 * 5;
      s.position.set(Math.cos(a) * r * 1.2, -3, Math.sin(a) * r * 1.2);
      s.rotation.set(Math.sin(a) * 0.35, 0, -Math.cos(a) * 0.35);
      s.scale.set(r * 0.45, len * 0.45, r * 0.45);
      grp.add(s);
    }
    scene.add(grp);
    const glow = glowSprite(x + 0.5, bot - len * 0.4, z + 0.5, len * 2.4, 0x9fe6ff, 0.5);
    CRY.push({ glow, ph0, len });
  }
  onFrame(t => {
    const p = 0.5 + 0.5 * Math.sin(TAU * t / LOOP * 2);
    cMat.emissiveIntensity = 1.4 + 0.8 * p;
    CRY.forEach(c => { c.glow.material.color.setRGB(0.6, 0.9, 1).multiplyScalar(0.2 + 0.14 * p); c.glow.scale.setScalar(c.len * (1.9 + 0.25 * p)); });
  });
}

// ===================== mini voxel mesher for islets =====================
function meshLocal(vox, size, colorOf) {
  // vox: Uint8Array(size^3) of palette indices (0 = air); colorOf(idx, x, y, z) -> THREE.Color
  const S = size, at = (x, y, z) => (x < 0 || y < 0 || z < 0 || x >= S || y >= S || z >= S) ? 0 : vox[(y * S + z) * S + x];
  const pos = [], nor = [], col = [], idx = [];
  const AOF = [0.45, 0.64, 0.82, 1.0];
  for (let y = 0; y < S; y++) for (let z = 0; z < S; z++) for (let x = 0; x < S; x++) {
    const id = at(x, y, z); if (!id) continue;
    const c = colorOf(id, x, y, z);
    for (const D of VDIRS) {
      const nx = x + D.n[0], ny = y + D.n[1], nz = z + D.n[2];
      if (at(nx, ny, nz)) continue;
      const v0 = pos.length / 3, ao = [];
      for (let k = 0; k < 4; k++) {
        const a = CA[k], b = CB[k];
        pos.push(x + D.p[0] + a * D.u[0] + b * D.v[0], y + D.p[1] + a * D.u[1] + b * D.v[1], z + D.p[2] + a * D.u[2] + b * D.v[2]);
        nor.push(...D.n);
        const su = a ? 1 : -1, sv = b ? 1 : -1;
        const s1 = at(nx + su * D.u[0], ny + su * D.u[1], nz + su * D.u[2]) ? 1 : 0;
        const s2 = at(nx + sv * D.v[0], ny + sv * D.v[1], nz + sv * D.v[2]) ? 1 : 0;
        const cc = at(nx + su * D.u[0] + sv * D.v[0], ny + su * D.u[1] + sv * D.v[1], nz + su * D.u[2] + sv * D.v[2]) ? 1 : 0;
        const o = (s1 && s2) ? 0 : 3 - (s1 + s2 + cc); ao.push(o);
        const f = AOF[o];
        col.push(c.r * f, c.g * f, c.b * f);
      }
      if (ao[0] + ao[2] >= ao[1] + ao[3]) idx.push(v0, v0 + 1, v0 + 2, v0, v0 + 2, v0 + 3); else idx.push(v0 + 1, v0 + 2, v0 + 3, v0 + 1, v0 + 3, v0);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeBoundingSphere();
  return g;
}

// ===================== THE EIGHT ISLETS =====================
const ISLETS = [];
function makeIslet(cx, cy, cz, R0, seed, opts = {}) {
  const r = mulberry32(seed);
  const S = Math.ceil(R0 * 2 + 6), H = Math.ceil(R0 * 1.9 + 6), half = S / 2;
  const SZ = Math.max(S, H + 6);
  const vox = new Uint8Array(SZ * SZ * SZ);
  const topY = Math.round(R0 * 1.5) + 2;
  const tops = {};
  for (let z = 0; z < SZ; z++) for (let x = 0; x < SZ; x++) {
    const dx = x - half, dz = z - half, d = Math.hypot(dx, dz);
    const rr = R0 * (0.85 + 0.2 * vnoise(x * 0.3 + seed, z * 0.3)) ;
    if (d > rr) continue;
    const depth = Math.round((1 - Math.pow(d / rr, 1.6)) * R0 * 1.45 + 2 + 2 * vnoise(x * 0.5, z * 0.5 + seed));
    const top = topY + (d < rr * 0.6 ? Math.round(vnoise(x * 0.2, z * 0.2 + seed) * 0.8) : 0) - (opts.pond && Math.hypot(dx - opts.pond[0], dz - opts.pond[1]) < opts.pond[2] ? 1 : 0);
    tops[x + ',' + z] = top;
    for (let y = Math.max(0, top - depth); y <= top; y++) {
      let id = y === top ? 1 : y > top - 2 ? 2 : 3;
      if (y === top && r() < 0.07) id = 4 + Math.floor(r() * 3);
      if (y < top - 1 && Math.abs(fbm3(x * 0.2 + seed, y * 0.3, z * 0.2, 1)) < 0.05) id = 8;
      vox[(y * SZ + z) * SZ + x] = id;
    }
    if (d > rr - 1.3 && r() < 0.35) { const L = 1 + Math.floor(r() * 5); for (let k = 1; k <= L; k++) { const yy = top - k, ox = Math.sign(dx), oz = Math.sign(dz); const xx = x + (Math.abs(dx) > Math.abs(dz) ? ox : 0), zz = z + (Math.abs(dx) > Math.abs(dz) ? 0 : oz); if (xx >= 0 && zz >= 0 && xx < SZ && zz < SZ && yy >= 0 && !vox[(yy * SZ + zz) * SZ + xx]) vox[(yy * SZ + zz) * SZ + xx] = k === L && r() < 0.5 ? 9 : 7; } }
  }
  const pal = [null, C(0x63b43c), C(0x8b5b36), C(0x9a6b45), C(0xfdfcf6), C(0xffc53a), C(0xa66cf2), C(0x3d8f35), C(0x46f2ff), C(0xf5a5c8)];
  const strata = [C(0x6c6f79), C(0xa4552f), C(0xcda577), C(0x5c3a27), C(0xb97c45)];
  const geo = meshLocal(vox, SZ, (id, x, y, z) => {
    let c = id === 3 ? strata[Math.floor(hash2(Math.floor(y / 2.5 + vnoise(x * 0.2, z * 0.2) * 1.2), seed) * strata.length)] : pal[id];
    if (id === 8) c = new THREE.Color(1.6, 4.4, 5.0);
    const j = 1 + 0.07 * (hash3(x, y, z + seed) * 2 - 1);
    return new THREE.Color(c.r * j, c.g * j, c.b * j);
  });
  const grp = new THREE.Group();
  const mesh = new THREE.Mesh(geo, MATS.vox);
  mesh.position.set(-half, -topY - 1, -half);
  mesh.castShadow = mesh.receiveShadow = true;
  grp.add(mesh);
  const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(1.6, 0), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xd0f6ff, emissiveIntensity: 2.2, flatShading: true }));
  crystal.position.set(0, -R0 * 1.45 - 2, 0); crystal.scale.set(1, 2.2, 1);
  grp.add(crystal);
  grp.position.set(cx, cy, cz);
  scene.add(grp);
  const I = { grp, base: vec(cx, cy, cz), ph: r(), k: 1 + (seed % 2), R0, topAt: (x, z) => (tops[Math.round(x + half) + ',' + Math.round(z + half)] ?? topY) - topY };
  ISLETS.push(I);
  return I;
}
onFrame(t => ISLETS.forEach(I => {
  I.grp.position.set(I.base.x, I.base.y + 2.2 * osc(t, I.k, I.ph), I.base.z);
  I.grp.rotation.set(0.025 * osc(t, 1, I.ph + 0.25), 0.06 * osc(t, 1, I.ph), 0.025 * osc(t, 1, I.ph + 0.5));
}));
const propMesh = (g, mat = MATS.matte) => { const m = new THREE.Mesh(g.build(), mat); m.castShadow = true; m.receiveShadow = true; return m; };
const goldMat = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 1, roughness: 0.25 });
const glossMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3 });

// 1. humanoid robot pruning a bonsai
{
  const I = makeIslet(-228, 28, -40, 11, 101);
  const g = new GB();
  g.box(1.5, 0.5, 0, 2.4, 1.0, 1.6, 0x7a4b2e); g.box(1.5, 1.05, 0, 2.6, 0.12, 1.8, 0x5a3520);
  for (const [x, y, z] of [[1.5, 1.4, 0], [1.3, 1.9, 0.1], [1.0, 2.3, 0.1], [1.2, 2.8, -0.1], [1.7, 3.0, 0]]) g.box(x, y, z, 0.35, 0.55, 0.35, 0x6e4a2f);
  for (const [x, y, z, s] of [[0.4, 2.6, 0.2, 1.2], [1.4, 3.4, -0.1, 1.5], [2.4, 2.9, 0.3, 1.1], [2.0, 2.2, -0.4, 0.8]]) g.box(x, y, z, s * 1.4, s * 0.45, s * 1.2, 0x3f8f36);
  const bonsai = propMesh(g); bonsai.position.set(0, I.topAt(0, 0) + 0.02, 0); I.grp.add(bonsai);
  const robot = new THREE.Mesh(robotBody, RB.material); robot.position.set(-1.6, I.topAt(-1.6, 0), 0.2); robot.rotation.y = Math.PI / 2; robot.scale.setScalar(1.35); robot.castShadow = true; I.grp.add(robot);
  const visor = new THREE.Mesh(robotVisor, RV.material); visor.position.copy(robot.position); visor.rotation.copy(robot.rotation); visor.scale.copy(robot.scale); I.grp.add(visor);
  const arm = new THREE.Group(); arm.position.set(-1.6, I.topAt(-1.6, 0) + 1.85, 0.75); I.grp.add(arm);
  const ag = new GB(); ag.box(0.55, 0, 0, 1.1, 0.16, 0.16, 0xe9eaec); ag.box(1.15, 0, 0, 0.25, 0.25, 0.08, 0xd0d4d8); ag.box(1.3, 0.06, 0, 0.3, 0.05, 0.04, 0x9aa0a8); ag.box(1.3, -0.06, 0, 0.3, 0.05, 0.04, 0x9aa0a8);
  arm.add(propMesh(ag, glossMat));
  onFrame(t => { arm.rotation.set(0, -0.25 + 0.25 * osc(t, 4), -0.25 + 0.2 * osc(t, 8)); });
}
// 2. woolly mammoth calf with its keeper
{
  const I = makeIslet(-212, -30, -10, 12.5, 202);
  const calf = new THREE.Mesh(mammothGeo(true), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 })); calf.castShadow = true;
  calf.scale.setScalar(0.62); I.grp.add(calf);
  const keeper = new THREE.Group();
  const kb = new THREE.Mesh(humanBody, new THREE.MeshStandardMaterial({ vertexColors: true, color: 0x5d9a3a, roughness: 0.7 })), kh = new THREE.Mesh(humanHead, new THREE.MeshStandardMaterial({ vertexColors: true, color: 0xc68642 }));
  keeper.add(kb, kh); keeper.scale.setScalar(1.15); I.grp.add(keeper);
  const hay = new GB(); hay.box(0, 0.45, 0, 1.4, 0.9, 1.0, 0xe3c45a); hay.box(0, 0.95, 0, 1.2, 0.1, 0.8, 0xd1ad3e);
  const hm = propMesh(hay); hm.position.set(4.5, I.topAt(4.5, 2), 2); I.grp.add(hm);
  onFrame(t => {
    const w = TAU * t / LOOP;
    const x = Math.cos(w) * 3.2, z = Math.sin(w) * 2.4;
    calf.position.set(x, I.topAt(x, z), z); calf.rotation.y = Math.atan2(-Math.sin(w) * 3.2, Math.cos(w) * 2.4);
    const x2 = Math.cos(w - 0.75) * 4.8, z2 = Math.sin(w - 0.75) * 3.8;
    keeper.position.set(x2, I.topAt(x2, z2) + 0.04 * Math.abs(Math.sin(w * 14)), z2); keeper.rotation.y = Math.atan2(-Math.sin(w - 0.75) * 4.8, Math.cos(w - 0.75) * 3.8);
  });
}
// 3. a person painting at an easel while a small drone holds the palette
{
  const I = makeIslet(236, 36, -50, 11, 303);
  const g = new GB();
  g.box(0, 1.15, 0, 0.08, 2.3, 0.08, 0x8a5a36, 0, 0.15); g.box(-0.55, 1.1, -0.25, 0.08, 2.2, 0.08, 0x8a5a36, 0, -0.1, 0.2); g.box(0.55, 1.1, -0.25, 0.08, 2.2, 0.08, 0x8a5a36, 0, -0.1, -0.2);
  g.box(0, 1.75, 0.05, 1.7, 1.3, 0.08, 0xffffff);
  const stripes = [0x6ec6ff, 0xffb46e, 0xff7ab8, 0x9be37b, 0xffe066];
  stripes.forEach((c, i) => g.box(0, 1.25 + i * 0.22, 0.1, 1.5, 0.2, 0.04, c));
  g.box(0.25, 1.9, 0.12, 0.55, 0.55, 0.03, 0xfff2a8);
  const easel = propMesh(g); easel.position.set(0.5, I.topAt(0.5, 0), 0); easel.rotation.y = -0.4; I.grp.add(easel);
  const painter = new THREE.Group();
  painter.add(new THREE.Mesh(humanBody, new THREE.MeshStandardMaterial({ vertexColors: true, color: 0xff6fa8, roughness: 0.7 })), new THREE.Mesh(humanHead, new THREE.MeshStandardMaterial({ vertexColors: true, color: 0xe0ac69 })));
  painter.scale.setScalar(1.2); painter.position.set(-0.4, I.topAt(-0.4, 1.8), 1.9); I.grp.add(painter);
  const drone = new THREE.Group();
  const dg = new GB(); dg.box(0, 0, 0, 0.7, 0.2, 0.7, 0x30343c); for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) dg.box(a * 0.45, 0.1, b * 0.45, 0.5, 0.05, 0.5, 0xe6eaee);
  dg.geo(new THREE.CylinderGeometry(0.55, 0.55, 0.06, 16), M4(0, -0.35, 0), 0xc89060);
  for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; dg.box(Math.cos(a) * 0.32, -0.3, Math.sin(a) * 0.32, 0.16, 0.06, 0.16, stripes[i]); }
  drone.add(propMesh(dg)); I.grp.add(drone);
  onFrame(t => {
    painter.rotation.y = Math.PI * 0.85 + 0.15 * osc(t, 2);
    drone.position.set(-1.5 + 0.25 * osc(t, 2, 0.1), I.topAt(-1.5, 1.2) + 2.3 + 0.18 * osc(t, 4), 1.2 + 0.2 * osc(t, 3));
    drone.rotation.y = 0.3 * osc(t, 1);
  });
}
// 4. golden chandelier-like quantum computer under a glass bell
{
  const I = makeIslet(200, -34, -30, 11.5, 404);
  const g = new GB(), y0 = I.topAt(0, 0);
  g.geo(new THREE.CylinderGeometry(3.2, 3.4, 0.6, 24), M4(0, y0 + 0.3, 0), 0xefeae0);
  for (const [a, b] of [[1.8, 0], [-1.8, 0], [0, 1.8], [0, -1.8]]) g.box(a, y0 + 4.2, b, 0.18, 7.6, 0.18, 0xd8dbe0);
  g.box(0, y0 + 8.0, 0, 4.2, 0.3, 4.2, 0xe5e2da);
  const q = new GB();
  const tiers = [[2.0, 7.4], [1.65, 6.2], [1.3, 5.0], [1.0, 3.9], [0.7, 2.9]];
  for (const [r, y] of tiers) { q.geo(new THREE.CylinderGeometry(r, r, 0.22, 28), M4(0, y0 + y, 0), 0xe2b04a); q.geo(new THREE.TorusGeometry(r, 0.06, 4, 28), M4(0, y0 + y - 0.12, 0, 0, Math.PI / 2), 0xf7d27a); }
  for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; for (let k = 0; k < 4; k++) { const r1 = tiers[k][0] * 0.82, r2 = tiers[k + 1][0] * 0.82; const ya = y0 + tiers[k][1], yb = y0 + tiers[k + 1][1]; const mx = Math.cos(a) * (r1 + r2) / 2, mz = Math.sin(a) * (r1 + r2) / 2; q.box(mx, (ya + yb) / 2, mz, 0.08, ya - yb, 0.08, 0xd9a441); } }
  for (let i = 0; i < 18; i++) { const a = i / 18 * TAU, rr = 0.5 + (i % 3) * 0.5; q.geo(new THREE.CylinderGeometry(0.04, 0.04, 1.2, 4), M4(Math.cos(a) * rr, y0 + 2.2, Math.sin(a) * rr, 0, 0.2 * Math.sin(a), 0.2 * Math.cos(a)), 0xf2c15e); }
  q.geo(new THREE.ConeGeometry(0.45, 0.7, 12), M4(0, y0 + 2.4, 0, 0, Math.PI), 0xf0c050);
  I.grp.add(propMesh(g, glossMat));
  const qc = propMesh(q, goldMat); I.grp.add(qc);
  const bell = new THREE.Mesh(new THREE.CylinderGeometry(3.0, 3.0, 6.0, 40, 1, true), GLASS); bell.position.set(0, y0 + 3.6, 0); bell.userData.noAO = true; bell.renderOrder = 10;
  const cap = new THREE.Mesh(new THREE.SphereGeometry(3.0, 40, 14, 0, TAU, 0, Math.PI / 2), GLASS); cap.position.set(0, y0 + 6.6, 0); cap.userData.noAO = true; cap.renderOrder = 10;
  I.grp.add(bell, cap);
  const qglow = new THREE.Mesh(new THREE.SphereGeometry(0.35, 12, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 4, 5) })); qglow.position.set(0, y0 + 2.0, 0); I.grp.add(qglow);
  const spr = glowSprite(0, y0 + 4.5, 0, 9, 0xffd890, 0.35, I.grp);
  onFrame(t => { const p = 0.5 + 0.5 * osc(t, 4); qglow.material.color.setRGB(1.5 + 2 * p, 2.5 + 2 * p, 4 + 1.5 * p); spr.material.color.setRGB(1, 0.85, 0.55).multiplyScalar(0.25 + 0.2 * p); qc.rotation.y = TAU * t / LOOP; });
}
// 5. transparent bubble house with a hammock
{
  const I = makeIslet(-236, 84, -150, 11, 505);
  const y0 = I.topAt(0, 0);
  const g = new GB();
  g.geo(new THREE.CylinderGeometry(3.9, 3.9, 0.3, 32), M4(-1.5, y0 + 0.15, -1), 0xf2ede2);
  g.box(-1.5, y0 + 0.6, -1.8, 2.2, 0.6, 1.4, 0xffffff); g.box(-1.5, y0 + 0.95, -1.8, 2.0, 0.15, 1.2, 0x9ad0ff);
  g.box(-2.8, y0 + 0.9, 0.3, 0.9, 1.2, 0.9, 0xe0b07a); g.geo(new THREE.CylinderGeometry(0.6, 0.6, 0.9, 12), M4(-0.3, y0 + 0.75, 0.6), 0x5fb13a);
  for (const x of [2.6, 7.0]) { g.box(x, y0 + 1.4, 3, 0.25, 2.8, 0.25, 0x8a5a36); g.box(x, y0 + 2.9, 3, 1.4, 1.0, 1.4, 0x4fa83a); }
  I.grp.add(propMesh(g));
  const bubble = new THREE.Mesh(new THREE.SphereGeometry(4.3, 40, 24, 0, TAU, 0, Math.PI * 0.62), GLASS); bubble.position.set(-1.5, y0, -1); bubble.userData.noAO = true; bubble.renderOrder = 10; I.grp.add(bubble);
  const ham = new THREE.Group(); ham.position.set(4.8, y0 + 2.25, 3); I.grp.add(ham);
  const hg = new GB(); hg.box(0, -0.75, 0, 3.6, 0.1, 0.9, 0xff8a5b); hg.box(-1.95, -0.35, 0, 0.5, 0.8, 0.06, 0xffb48a, 0, 0, 0.6); hg.box(1.95, -0.35, 0, 0.5, 0.8, 0.06, 0xffb48a, 0, 0, -0.6);
  ham.add(propMesh(hg));
  const lazy = new THREE.Group(); lazy.add(new THREE.Mesh(humanBody, new THREE.MeshStandardMaterial({ vertexColors: true, color: 0x22a6f2 })), new THREE.Mesh(humanHead, new THREE.MeshStandardMaterial({ vertexColors: true, color: 0xf1c27d })));
  lazy.rotation.set(0, 0, Math.PI / 2); lazy.position.set(0.9, -0.55, 0); ham.add(lazy);
  onFrame(t => { ham.rotation.x = 0.22 * osc(t, 2); });
}
// 6. library tree with books on its branches
{
  const I = makeIslet(-142, 96, -196, 13, 606);
  const y0 = I.topAt(0, 0), g = new GB(), books = [0xc0392b, 0x2e86de, 0xf1c40f, 0x27ae60, 0x8e44ad, 0xe67e22, 0x16a085, 0xecf0f1, 0xff6fa8];
  for (let y = 0; y < 9; y++) g.box(0, y0 + y + 0.5, 0, 1.4 - y * 0.06, 1, 1.4 - y * 0.06, 0x6e4a2f);
  const r = mulberry32(66);
  for (let b = 0; b < 7; b++) {
    const a = b / 7 * TAU, by = y0 + 4 + (b % 3) * 1.6, L = 3.5 + (b % 2) * 1.5;
    for (let s = 0; s <= L; s += 0.5) g.box(Math.cos(a) * s, by + s * 0.35, Math.sin(a) * s, 0.45, 0.45, 0.45, 0x6e4a2f);
    for (let k = 0; k < 9; k++) { const s = 0.8 + r() * L, hgt = 0.7 + r() * 0.5; g.box(Math.cos(a) * s + (r() - 0.5) * 0.6, by + s * 0.35 + 0.6 + hgt / 2, Math.sin(a) * s + (r() - 0.5) * 0.6, 0.22, hgt, 0.55, pick(books), a); }
    for (let k = 0; k < 6; k++) { const s = r() * L; g.box(Math.cos(a) * s + (r() - 0.5), by + s * 0.35 - 0.4, Math.sin(a) * s + (r() - 0.5), 0.9, 0.9, 0.9, r() < 0.5 ? 0x58b043 : 0x3f9a3a); }
  }
  for (let i = 0; i < 40; i++) { const a = r() * TAU, d = r() * 4; g.box(Math.cos(a) * d, y0 + 9.5 + r() * 2.5, Math.sin(a) * d, 1.3, 1.1, 1.3, r() < 0.2 ? 0xf5a5c8 : r() < 0.6 ? 0x58b043 : 0x7cc44c); }
  g.box(2.2, y0 + 2.5, 1.2, 0.12, 5, 0.12, 0xc8955a, 0, 0, -0.25); g.box(2.9, y0 + 2.5, 1.2, 0.12, 5, 0.12, 0xc8955a, 0, 0, -0.25);
  for (let k = 0; k < 8; k++) g.box(2.55 + k * 0.15, y0 + 0.4 + k * 0.6, 1.2, 0.8, 0.08, 0.08, 0xc8955a);
  I.grp.add(propMesh(g));
  const reader = new THREE.Group(); reader.add(new THREE.Mesh(humanBody, new THREE.MeshStandardMaterial({ vertexColors: true, color: 0xf7d038 })), new THREE.Mesh(humanHead, new THREE.MeshStandardMaterial({ vertexColors: true, color: 0x8d5524 })));
  reader.position.set(-2.4, y0, 2.2); reader.scale.set(1.2, 0.8, 1.2); reader.rotation.y = 2.4; I.grp.add(reader);
  onFrame(t => { reader.rotation.y = 2.4 + 0.1 * osc(t, 1); });
}
// 7. meditation pavilion beside a koi pond
{
  const I = makeIslet(152, 90, -206, 13, 707, { pond: [3.5, 2.5, 3.6] });
  const y0 = I.topAt(-3, -2), g = new GB();
  g.box(-3, y0 + 0.25, -2, 6, 0.5, 6, 0xe9e1d0);
  for (const [a, b] of [[-5.5, -4.5], [-0.5, -4.5], [-5.5, 0.5], [-0.5, 0.5]]) g.box(a, y0 + 2.2, b, 0.4, 3.6, 0.4, 0xb33a2e);
  g.box(-3, y0 + 4.2, -2, 7.4, 0.4, 7.4, 0xd6a04a); g.box(-3, y0 + 4.8, -2, 5.4, 0.6, 5.4, 0xd6a04a); g.box(-3, y0 + 5.4, -2, 3.2, 0.5, 3.2, 0xd6a04a); g.box(-3, y0 + 6.0, -2, 0.6, 0.9, 0.6, 0xf3cf7a);
  for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) g.box(-3 + a * 3.6, y0 + 4.5, -2 + b * 3.6, 0.6, 0.3, 0.6, 0xf3cf7a);
  const py = I.topAt(3.5, 2.5);
  for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; g.box(3.5 + Math.cos(a) * 3.9, py + 0.5, 2.5 + Math.sin(a) * 3.9, 1, 0.6, 1, 0xa9a49a); }
  I.grp.add(propMesh(g));
  const pond = new THREE.Mesh(new THREE.CircleGeometry(3.6, 32).rotateX(-Math.PI / 2), waterMat); pond.position.set(3.5, py + 0.75, 2.5); I.grp.add(pond);
  const monk = new THREE.Group(); monk.add(new THREE.Mesh(humanBody, new THREE.MeshStandardMaterial({ vertexColors: true, color: 0xff9f43 })), new THREE.Mesh(humanHead, new THREE.MeshStandardMaterial({ vertexColors: true, color: 0xe0ac69 })));
  monk.position.set(-3, y0 + 0.5, -2); monk.scale.set(1.2, 0.62, 1.2); monk.rotation.y = 0.8; I.grp.add(monk);
  const aura = glowSprite(-3, y0 + 1.6, -2, 4, 0xffe4a0, 0.25, I.grp);
  const koi = []; const kg = new THREE.BoxGeometry(0.28, 0.12, 0.7);
  for (let i = 0; i < 6; i++) { const m = new THREE.Mesh(kg, new THREE.MeshStandardMaterial({ color: [0xff7b2e, 0xffffff, 0xff9a3c, 0xf2f2f2, 0xff5a2a, 0xffc24a][i], emissive: 0x401800, emissiveIntensity: 0.3 })); I.grp.add(m); koi.push(m); }
  onFrame(t => { koi.forEach((m, i) => { const a = TAU * (t / LOOP * (i % 2 ? -2 : 2) + i / 6); const r = 1.2 + (i % 3) * 0.8; m.position.set(3.5 + Math.cos(a) * r, py + 0.7, 2.5 + Math.sin(a) * r); m.rotation.y = -a + (i % 2 ? 0 : Math.PI); }); aura.material.color.setRGB(1, 0.9, 0.6).multiplyScalar(0.18 + 0.12 * osc(t, 2)); });
}
// 8. its own mini waterfall and a rainbow
{
  const I = makeIslet(232, 70, -150, 11, 808, { pond: [0, 0, 3.2] });
  const y0 = I.topAt(0, 0);
  const pool = new THREE.Mesh(new THREE.CircleGeometry(3.2, 32).rotateX(-Math.PI / 2), waterMat); pool.position.set(0, y0 + 0.8, 0); I.grp.add(pool);
  const g = new GB();
  for (const [x, z, h] of [[-3.6, -1.5, 3], [-2.6, -3.0, 4], [-1.0, -3.6, 2.5], [-3.9, 0.6, 2]]) for (let y = 0; y < h; y++) g.box(x, y0 + 1 + y, z, 1, 1, 1, y === h - 1 ? 0x63b43c : 0x8c93a2);
  I.grp.add(propMesh(g));
  const fall = waterfall(0, 0, 0, 1, 0, 2.2, 22, { k: 12, arc: 1.4, mist: false, alpha: 0.85, foam: false });
  scene.remove(fall); fall.position.set(3.4, y0 + 0.8, 0); I.grp.add(fall);
  const rb = new THREE.Mesh(new THREE.TorusGeometry(11, 1.6, 8, 64, Math.PI), new THREE.ShaderMaterial({
    vertexShader: `varying vec2 vUv; varying vec3 vP; void main(){ vUv = uv; vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `varying vec2 vUv; varying vec3 vP;
      vec3 hue(float h){ return clamp(abs(mod(h * 6.0 + vec3(0.0, 4.0, 2.0), 6.0) - 3.0) - 1.0, 0.0, 1.0); }
      void main(){ float r = length(vP.xy); float k = clamp((r - 9.4) / 3.2, 0.0, 1.0);
        vec3 c = hue(0.8 * (1.0 - k)); float a = smoothstep(0.0, 0.15, k) * smoothstep(1.0, 0.85, k) * 0.45 * smoothstep(0.0, 0.25, vUv.x) * smoothstep(1.0, 0.75, vUv.x);
        gl_FragColor = vec4(c * 1.4, a); }`,
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
  }));
  rb.position.set(9, y0 - 14, 2); rb.rotation.y = -0.5; rb.scale.set(1, 1, 0.2); rb.userData.noAO = true; I.grp.add(rb);
  const sp = []; for (let i = 0; i < 5; i++) { const s = new THREE.Sprite(mistMat.clone()); s.material.opacity = 0.18; s.userData.noAO = true; I.grp.add(s); sp.push(s); }
  onFrame(t => sp.forEach((s, i) => { const a = TAU * (t / LOOP * 2 + i / 5); s.position.set(7 + Math.cos(a) * 1.5, y0 - 16 + Math.sin(a), Math.sin(a) * 1.5); s.scale.setScalar(6 + 2 * Math.sin(a * 2)); }));
}
