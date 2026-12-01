// ---------------------------------------------------------------- shared statue placement
function preparedStatue(name, layer) {
  return lib(`pst:${name}:${layer}`, () => {
    const src = statueGeo(name);
    const g = new THREE.BufferGeometry();
    for (const k of Object.keys(src.attributes)) g.setAttribute(k, src.attributes[k]);
    g.setIndex(src.index);
    prepareGeometry(g, { layer });
    g.computeBoundingSphere();
    return g;
  });
}
// a statue with a near and a far mesh; wings are added for gargoyles
function placeStatue(W, name, matrix, o = {}) {
  const layer = o.layer ?? L.STATUE;
  const tint = o.tint || null;
  const mk = (n) => {
    let g = preparedStatue(n, layer);
    if (tint) {
      const t = new THREE.BufferGeometry();
      for (const k of Object.keys(g.attributes)) t.setAttribute(k, g.attributes[k]);
      t.setIndex(g.index);
      const c = new Float32Array(g.attributes.position.count * 3);
      for (let i = 0; i < c.length; i += 3) { c[i] = tint[0]; c[i + 1] = tint[1]; c[i + 2] = tint[2]; }
      t.setAttribute('color', new THREE.BufferAttribute(c, 3));
      g = t;
    }
    const mesh = new THREE.Mesh(g, sharedSurface());
    matrix.decompose(mesh.position, mesh.quaternion, mesh.scale);
    mesh.updateMatrix(); mesh.updateMatrixWorld(true);
    mesh.matrixAutoUpdate = false;
    W.scene.add(mesh);
    W.register(mesh, { maxCascade: n.endsWith('lo') ? 3 : 2 });
    const sph = g.boundingSphere || (g.computeBoundingSphere(), g.boundingSphere);
    mesh.userData.worldSphere = sph.clone().applyMatrix4(mesh.matrixWorld);
    return mesh;
  };
  const near = mk(name);
  const farName = o.far === false ? null : name + 'lo';
  const far = farName ? mk(farName) : null;
  const at = V3().setFromMatrixPosition(matrix);
  if (far) W.addLOD(at, near, far, o.lodDist ?? 34);
  if (name.startsWith('gargoyle')) {
    const v = +name.slice(-1);
    W.add(lib('wings' + v, () => mergeParts(gargoyleWings(v === 0 ? 0.75 : 0.2))), matrix, { keepMat: true, detail: 1 });
  }
  return near;
}
function pedestal(W, f, o = {}) {
  const s = o.s ?? 1, h = o.h ?? 1.5;
  W.add(chamferBox(1.9 * s, 0.34, 1.5 * s, 0.1), f.mat(0, 0.17, 0), { layer: L.DRESSED });
  W.add(chamferBox(1.66 * s, 0.2, 1.28 * s, 0.07), f.mat(0, 0.43, 0), { layer: L.DRESSED });
  W.add(chamferBox(1.44 * s, h - 0.75, 1.08 * s, 0.06), f.mat(0, 0.52 + (h - 0.75) / 2, 0), { layer: L.BLOCKS });
  for (let k = 0; k < 4; k++) {
    const g = f.at(0, 0, 0, (k * PI) / 2);
    const depth = (k % 2 ? 1.44 * s : 1.08 * s) / 2;
    W.add(box((k % 2 ? 0.7 : 1.0) * s, (h - 0.75) * 0.62, 0.05, 0.015), g.mat(0, 0.52 + (h - 0.75) * 0.5, depth + 0.005), { layer: L.DRESSED, tint: [0.62, 0.6, 0.58], detail: 2 });
  }
  W.add(chamferBox(1.78 * s, 0.17, 1.38 * s, 0.07), f.mat(0, h - 0.14, 0), { layer: L.DRESSED });
  W.add(chamferBox(1.6 * s, 0.1, 1.22 * s, 0.035), f.mat(0, h - 0.02, 0), { layer: L.DRESSED });
  W.fbox(f, 0, h / 2, 0, 0.92 * s, h / 2, 0.74 * s, 'stone');
}

function taperBlock(wt, dt, wb, db, h) {
  const T = new Tris();
  const t = [V3(-wt / 2, h, -dt / 2), V3(wt / 2, h, -dt / 2), V3(wt / 2, h, dt / 2), V3(-wt / 2, h, dt / 2)];
  const b = [V3(-wb / 2, 0, -db / 2), V3(wb / 2, 0, -db / 2), V3(wb / 2, 0, db / 2), V3(-wb / 2, 0, db / 2)];
  T.quad(t[0], t[1], t[2], t[3], V3(0, 1, 0));
  T.quad(b[0], b[1], b[2], b[3], V3(0, -1, 0));
  for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; T.quad(b[i], b[j], t[j], t[i], V3().addVectors(t[i], t[j]).setY(0)); }
  return T.geo();
}

const BRIDGE_PIERS = Array.from({ length: 12 }, (_, i) => 130 + i * (391 / 11));

function buildBridge(W) {
  const rng = new RNG(2024);
  const piers = BRIDGE_PIERS;
  const SPRING = -28, CROWN = -4.4;
  // ----- piers
  for (let i = 0; i < piers.length; i++) {
    const z = piers[i];
    const end = i === 0 || i === piers.length - 1;
    const zc = i === 0 ? z + 1.7 : i === piers.length - 1 ? z - 1.7 : z;
    const dz = end ? 3.5 : 7;
    W.add(taperBlock(13.2, dz, 20, dz + (end ? 3 : 8), 214), M(0, -215.2, zc), { layer: L.BLOCKS, group: 'bridge' + i });
    for (const y of [-27.4, -62, -104]) {
      const k = (-1.2 - y) / 214;
      W.add(chamferBox(13.9 + k * 6.8, 0.8, dz + 0.7 + k * (end ? 3 : 8), 0.25), M(0, y, zc), { layer: L.DRESSED, group: 'bridge' + i });
    }
    for (let k = 0; k < 90; k++) {
      const y = -rng.range(2.5, 80), side = rng.sign(), t = (-1.2 - y) / 214;
      const hw = (13.2 + t * 6.8) / 2, hd = (dz + t * (end ? 3 : 8)) / 2;
      const onX = rng.chance(0.4);
      W.inst('block' + (k % 3), blockGeo(k % 3), M(onX ? side * hw : rng.jitter(hw - 0.8), y, zc + (onX ? rng.jitter(hd - 0.6) : side * hd), onX ? PI / 2 : 0, 0, 0, rng.range(0.8, 1.9), rng.range(0.55, 0.8), 0.36), { layer: L.BLOCKS, detail: 2, cast: false, color: tintRand(rng, 1, 0.22) });
    }
    if (end) continue;
    // cutwaters rising into refuges at deck level
    for (const s of [-1, 1]) {
      const T = new Tris();
      const topY = -3.4;
      const A = V3(s * 6.4, topY, z - 3.5), B = V3(s * 11.0, topY, z), C = V3(s * 6.4, topY, z + 3.5);
      const A2 = V3(s * 8.4, -214, z - 7), B2 = V3(s * 18.5, -214, z), C2 = V3(s * 8.4, -214, z + 7);
      T.quad(A, B, B2, A2, V3(s, 0, -1)); T.quad(B, C, C2, B2, V3(s, 0, 1)); T.tri(A, B, C, V3(0, 1, 0));
      W.add(T.geo(), IDENT, { layer: L.BLOCKS, group: 'bridge' + i });
      // corbelled courses swell out to carry the refuge
      for (let k = 0; k < 4; k++) {
        const y = -3.4 + k * 0.72, gx = 1.4 + k * 0.52;
        W.add(extrudeXY([[0, -3.1 - k * 0.12], [gx * 1.6, -2.4 - k * 0.1], [gx * 2.15, 0], [gx * 1.6, 2.4 + k * 0.1], [0, 3.1 + k * 0.12]].map(([a, b]) => [a * s, b]), 0.74, 0.07), M(s * 6.4, y + 0.36, z, 0, PI / 2), { layer: L.DRESSED, group: 'bridge' + i });
      }
      const f = new Frame(s * 8.55, 0, z, s > 0 ? -PI / 2 : PI / 2); // +Z faces the roadway
      // refuge floor and parapet
      W.add(extrudeXY([[0, -3.4], [2.9, -2.7], [3.85, 0], [2.9, 2.7], [0, 3.4]].map(([a, b]) => [a * s, b]), 0.5, 0.06), M(s * 6.5, -0.25, z, 0, PI / 2), { layer: L.FLAG, group: 'bridge' + i });
      W.box(s * 8.3, -0.6, z, 2.1, 0.6, 3.0, 0, 'stone');
      const rim = [[6.7, -3.3], [9.3, -2.65], [10.35, 0], [9.3, 2.65], [6.7, 3.3]].map(([a, b]) => V3(s * a, 0, z + b));
      for (let k = 0; k < rim.length - 1; k++) {
        const a = rim[k], b = rim[k + 1];
        const fr = frameAlong(a.x, a.z, b.x, b.z, 0);
        W.add(chamferBox(fr.len + 0.2, 1.02, 0.46, 0.07), fr.f.mat(0, 0.51, 0), { layer: L.ASHLAR, group: 'bridge' + i });
        W.add(chamferBox(fr.len + 0.3, 0.17, 0.66, 0.07), fr.f.mat(0, 1.08, 0), { layer: L.DRESSED, group: 'bridge' + i, detail: 1 });
        W.fbox(fr.f, 0, 0.6, 0, fr.len / 2 + 0.1, 0.6, 0.26, 'stone');
      }
      for (const p of rim.slice(1, -1)) pinnacle(W, new Frame(p.x, 1.1, p.z, 0), { s: 0.38, h: 1.7, detail: 1, rng });
      // gargoyle beneath, vomiting into the void
      const gv = (i + (s > 0 ? 1 : 0)) % 2;
      placeStatue(W, 'gargoyle' + gv, M(s * 12.55, -1.62 + rng.jitter(0.1), z, s * PI / 2 + rng.jitter(0.08), 0, 0, 1.75), { lodDist: 44, tint: [1.12, 1.1, 1.06] });
      W.add(chamferBox(1.3, 0.55, 1.1, 0.14), M(s * 12.3, -2.12, z), { layer: L.DRESSED, group: 'bridge' + i });
      // statue on its pedestal, facing the road
      const toppled = i === 4 && s < 0;
      const fp = new Frame(s * 8.5, 0, z, s > 0 ? -PI / 2 : PI / 2);
      pedestal(W, fp, { h: 1.45 });
      const kind = i === 2 && s > 0 ? 'headless' : i === 8 && s < 0 ? 'headless' : (i + (s > 0 ? 0 : 2)) % 3 === 0 ? 'knight1' : 'knight0';
      if (!toppled) placeStatue(W, kind, fp.mat(rng.jitter(0.05), 1.45, 0, rng.jitter(0.06), 0, 0, rng.range(0.98, 1.06)), { lodDist: 36, tint: tintRand(rng, 0.94, 0.1) });
      else {
        // one warden has been thrown down across the road
        placeStatue(W, 'headless', M(-4.6, 0.42, z + 1.2, 1.15, PI / 2 - 0.08, 0.12), { lodDist: 36 });
        W.box(-3.4, 0.3, z + 1.7, 1.35, 0.32, 0.5, -0.42 + PI / 2, 'stone');
        rubblePile(W, -5.4, 0, z + 0.4, 1.6, 26, { rng, size: 0.5 });
      }
      if ((i + (s > 0 ? 0 : 1)) % 2 === 0) bannerPole(W, s * 9.9, 0, z + 1.6, { h: 8.2, yaw: s > 0 ? -0.35 : PI + 0.35, design: (i + (s > 0 ? 1 : 0)) % 4, w: 2.1, bh: 4.6, amp: 0.75, lean: rng.jitter(0.06), collide: false });
    }
  }
  // ----- spans
  const broken = { 3: 'east', 7: 'hole' };
  for (let i = 0; i < piers.length - 1; i++) {
    const za = piers[i] + 3.45, zb = piers[i + 1] - 3.45;
    const mid = (za + zb) / 2, span = zb - za;
    const arch = archPts(span, CROWN - SPRING, 22);
    const pts = arch.map((p) => V2(mid + p.x, SPRING + p.y));
    const yArch = (z) => { let k = 0; while (k < pts.length - 2 && pts[k + 1].x < z) k++; const a = pts[k], b = pts[k + 1]; return lerp(a.y, b.y, invLerp(a.x, b.x, z)); };
    const spandrel = (outline, xc, width) => {
      const g = extrudeXY(outline, width, 0);
      g.rotateY(-PI / 2);
      W.add(g, M(xc, 0, 0), { layer: L.BLOCKS, group: 'span' + i });
    };
    const full = [[za, SPRING - 0.2], [za, -1.2], [zb, -1.2], [zb, SPRING - 0.2], ...pts.slice(1, -1).reverse().map((p) => [p.x, p.y])];
    const voussoirs = (x, face, from = za, to = zb) => {
      const path = pts.filter((p) => p.x >= from - 0.01 && p.x <= to + 0.01).map((p) => V3(p.x, p.y, 0));
      if (path.length < 2) return;
      const g = sweep([[-0.05, -0.1], [-0.05, 0.28], [0.42, 0.28], [0.42, 0.14], [0.95, 0.14], [0.95, -0.1]], path, { up: V3(0, 0, 1) });
      g.rotateY(-PI / 2);
      if (face > 0) W.add(g, M(x + 0.02, 0, 0, 0, 0, 0, -1, 1, 1), { layer: L.DRESSED, group: 'span' + i });
      else W.add(g, M(x - 0.02, 0, 0), { layer: L.DRESSED, group: 'span' + i });
      // individual arch stones standing proud
      for (let k = 0; k < path.length - 1; k++) {
        const a = path[k], b = path[k + 1];
        const cz = (a.x + b.x) / 2, cy = (a.y + b.y) / 2, ang = Math.atan2(b.y - a.y, b.x - a.x);
        const nx = -Math.sin(ang), ny = Math.cos(ang);
        if (rng.chance(0.5)) W.inst('block' + (k % 3), blockGeo(k % 3), M(x + face * 0.2, cy + ny * 0.55, cz + nx * 0.55, 0, -ang, 0, 0.3, 1.15, Math.hypot(b.x - a.x, b.y - a.y) * 0.82), { layer: L.DRESSED, detail: 1, color: tintRand(rng, 1.04, 0.16) });
      }
    };
    const deck = (x0, x1, z0, z1) => {
      W.add(chamferBox(x1 - x0, 1.2, z1 - z0, 0.06), M((x0 + x1) / 2, -0.62, (z0 + z1) / 2), { layer: L.BLOCKS, group: 'span' + i });
      W.box((x0 + x1) / 2, -0.6, (z0 + z1) / 2, (x1 - x0) / 2, 0.6, (z1 - z0) / 2, 0, 'stone');
    };
    const jagged = (x0, x1, zEdge, dir) => {
      // torn masonry and stones caught mid-fall along a broken edge
      for (let k = 0; k < 46; k++) {
        const x = rng.range(x0, x1), s = rng.range(0.28, 1.15);
        const reach = Math.pow(rng.next(), 2) * 2.4;
        const y = -rng.range(0.1, 1.2) - reach * rng.range(0.7, 3.2);
        W.inst('block' + (k % 3), blockGeo(k % 3), M(x, y, zEdge + dir * (reach + rng.range(-0.2, 0.4)), rng.range(0, 3), rng.jitter(0.9), rng.jitter(0.9), s * 1.4, s * 0.7, s), { layer: L.BLOCKS, color: tintRand(rng, 0.95, 0.22), detail: 0 });
      }
      for (let k = 0; k < 7; k++) {
        const a = V3(rng.range(x0, x1), -rng.range(0.2, 0.9), zEdge - dir * 0.4);
        const b = a.clone().add(V3(rng.jitter(0.7), -rng.range(0.4, 2.6), dir * rng.range(1.2, 3.2)));
        W.add(box(0.22, 1, 0.26, 0.04), MAlong(a, b), { layer: L.WOOD, tint: [0.5, 0.42, 0.36], group: 'span' + i });
      }
      for (let k = 0; k < 4; k++) {
        const top = V3(rng.range(x0, x1), -0.9, zEdge + dir * rng.range(0.3, 1.4));
        const len = rng.range(3, 9);
        chainRun(W, top, top.clone().add(V3(rng.jitter(0.4), -len, 0)), { size: 0.34, detail: 1 });
        W.inst('block0', blockGeo(0), M(top.x, top.y - len - 0.5, top.z, rng.range(0, 3), rng.jitter(0.7), rng.jitter(0.7), 1.3, 0.9, 1.0), { layer: L.BLOCKS, color: [0.9, 0.9, 0.9], detail: 0 });
      }
    };
    if (broken[i] === 'east') {
      spandrel(full, -2.95, 6.7);
      voussoirs(-6.3, -1);
      const stubA = za + 9.0, stubB = zb - 7.2;
      const lipA = [[za, SPRING - 0.2], [za, -1.2], [stubA - 1.8, -1.2], [stubA - 0.6, -3.4], [stubA - 1.2, -5.2], [stubA + 0.4, -7.4], [stubA - 0.3, yArch(stubA - 0.3)], ...pts.filter((p) => p.x < stubA - 0.6 && p.x > za).reverse().map((p) => [p.x, p.y])];
      const lipB = [[zb, SPRING - 0.2], ...pts.filter((p) => p.x > stubB + 0.6 && p.x < zb).reverse().map((p) => [p.x, p.y]), [stubB + 0.3, yArch(stubB + 0.3)], [stubB - 0.5, -8.2], [stubB + 1.1, -6.0], [stubB + 0.2, -3.2], [stubB + 1.9, -1.2], [zb, -1.2]];
      spandrel(lipA, 3.35, 5.9); spandrel(lipB, 3.35, 5.9);
      voussoirs(6.3, 1, za, stubA - 0.8); voussoirs(6.3, 1, stubB + 0.8, zb);
      deck(-7, 0.4, za - 0.05, zb + 0.05);
      deck(0.4, 7, za - 0.05, za + 6.6); deck(0.4, 7, zb - 5.4, zb + 0.05);
      jagged(0.6, 6.4, za + 6.6, 1); jagged(0.6, 6.4, zb - 5.4, -1);
      for (let k = 0; k < 60; k++) W.inst('block' + (k % 3), blockGeo(k % 3), M(rng.range(0.0, 0.9), -rng.range(0.15, 2.6), rng.range(za + 6, zb - 5), rng.range(0, 3), rng.jitter(0.6), rng.jitter(0.6), rng.range(0.4, 1.2), rng.range(0.3, 0.7), rng.range(0.4, 1.1)), { layer: L.BLOCKS, color: tintRand(rng, 0.9, 0.2), detail: 1 });
      // rope and stake barrier left by whoever came after
      for (let z = za + 6.4; z < zb - 5.2; z += 3.1) {
        W.add(box(0.14, 1.3, 0.14, 0.03), M(0.05, 0.6, z, rng.jitter(0.3), rng.jitter(0.09), rng.jitter(0.09)), { layer: L.WOOD, detail: 1 });
        if (z + 3.1 < zb - 5.2) W.add(tube([V3(0.05, 1.12, z), V3(0.07, 0.82, z + 1.55), V3(0.05, 1.12, z + 3.1)], 0.03, 5), IDENT, { layer: L.PLASTER, tint: [0.3, 0.24, 0.15], detail: 2 });
      }
    } else {
      spandrel(full, 0, 12.6);
      voussoirs(-6.3, -1); voussoirs(6.3, 1);
      if (broken[i] === 'hole') {
        const h0 = za + 9.5, h1 = h0 + 9.5;
        deck(-7, 7, za - 0.05, h0); deck(-7, 7, h1, zb + 0.05);
        deck(-7, -2.4, h0, h1); deck(3.2, 7, h0, h1);
        jagged(-2.2, 3.0, h0, 1); jagged(-2.2, 3.0, h1, -1);
        for (let k = 0; k < 50; k++) {
          const side = rng.chance(0.5) ? -2.4 : 3.2;
          W.inst('block' + (k % 3), blockGeo(k % 3), M(side + rng.jitter(0.5), -rng.range(0.1, 1.6), rng.range(h0, h1), rng.range(0, 3), rng.jitter(0.7), rng.jitter(0.7), rng.range(0.4, 1.1), rng.range(0.3, 0.6), rng.range(0.4, 1.0)), { layer: L.BLOCKS, color: tintRand(rng, 0.9, 0.2), detail: 1 });
        }
        // planks thrown across one corner
        for (let k = 0; k < 4; k++) W.add(box(0.34, 0.09, 11.4, 0.025), M(-1.9 + k * 0.38, 0.06 + rng.next() * 0.04, (h0 + h1) / 2 + rng.jitter(0.3), rng.jitter(0.025)), { layer: L.WOOD });
        W.box(-1.33, -0.02, (h0 + h1) / 2, 0.82, 0.1, 5.8, 0, 'wood');
      } else deck(-7, 7, za - 0.05, zb + 0.05);
    }
  }
  // deck over the piers
  for (let i = 0; i < piers.length; i++) {
    const z = piers[i];
    const z0 = i === 0 ? z - 0.05 : z - 3.55, z1 = i === piers.length - 1 ? z + 1.1 : z + 3.55; // the last one meets the waystation
    W.add(chamferBox(14, 1.2, z1 - z0, 0.06), M(0, -0.625, (z0 + z1) / 2), { layer: L.BLOCKS, group: 'bridge' + i });
    W.box(0, -0.6, (z0 + z1) / 2, 7, 0.6, (z1 - z0) / 2, 0, 'stone');
  }
  // roadway surface, parapets, corbel tables
  const gaps = (s, z) => (s > 0 && z > piers[3] + 9.8 && z < piers[4] - 8.6) || (s < 0 && z > piers[7] + 7 && z < piers[7] + 16.5);
  paving(W, [[0, 130.1], [0, piers[3] + 8]], 12.2, { ragged: 0.15, y: 0.004 });
  paving(W, [[-3.1, piers[3] + 8], [-3.1, piers[4] - 7]], 6.0, { ragged: 0.15, y: 0.004 });
  paving(W, [[0, piers[4] - 8], [0, piers[7] + 12.6]], 12.2, { ragged: 0.15, y: 0.004 });
  paving(W, [[0, piers[8] - 13], [0, 522]], 12.2, { ragged: 0.15, y: 0.004 });
  for (const s of [-1, 1]) {
    const segs = [];
    let from = 130.2;
    for (let i = 1; i < piers.length - 1; i++) { segs.push([from, piers[i] - 3.3]); from = piers[i] + 3.3; }
    segs.push([from, 521.6]);
    for (const [a, b] of segs) {
      for (let z = a; z < b - 0.01; z += 3.5) {
        const e = Math.min(z + 3.5, b), m = (z + e) / 2, len = e - z;
        if (gaps(s, m)) continue;
        const ruined = rng.chance(0.07);
        const h = ruined ? rng.range(0.25, 0.6) : 1.02;
        W.add(chamferBox(0.52, h, len + 0.02, 0.06, ruined ? 0.08 : 0, rng), M(s * 6.65, h / 2, m), { layer: L.ASHLAR, group: 'parapet' });
        if (!ruined) W.add(chamferBox(0.76, 0.18, len - 0.03, 0.08, 0.012, rng), M(s * 6.65, 1.1, m, rng.jitter(0.012)), { layer: L.DRESSED, group: 'parapet', tint: tintRand(rng, 1, 0.1) });
        else rubblePile(W, s * 5.6, 0, m, 0.9, 10, { rng, size: 0.42 });
        W.box(s * 6.65, 0.6, m, 0.28, 0.6, len / 2, 0, 'stone');
        if (!ruined && rng.chance(0.35)) {
          W.add(chamferBox(0.62, 0.34, 0.62, 0.1), M(s * 6.65, 1.34, z + 0.35), { layer: L.DRESSED, detail: 1, group: 'parapet' });
          W.add(prism(4, 0.34, 0.02, 0.36), M(s * 6.65, 1.5, z + 0.35), { layer: L.DRESSED, detail: 1, group: 'parapet' });
        }
      }
      corbelRow(W, V3(s * 6.98, -0.42, a), V3(s * 6.98, -0.42, b), V3(s, 0, 0), { spacing: 1.15, proj: 0.42, height: 0.62, width: 0.34, rng, detail: 1 });
      stringCourse(W, V3(s * 6.98, -1.28, a), V3(s * 6.98, -1.28, b), V3(s, 0, 0), { size: 0.36 });
      // mid-span grotesques
      const m = (a + b) / 2;
      if (b - a > 14 && !gaps(s, m)) placeStatue(W, 'gargoyle' + ((s > 0 ? 1 : 0) + Math.floor(m)) % 2, M(s * 6.85, -0.95, m + rng.jitter(1), s * PI / 2, 0, 0, 1.05), { lodDist: 30 });
    }
  }
  // ----- lanterns on iron posts
  for (let i = 0; i < piers.length - 1; i++) {
    const z = (piers[i] + piers[i + 1]) / 2 + (i % 2 ? 6 : -6);
    const s = i % 2 ? 1 : -1;
    if (gaps(s, z)) continue;
    lanternPost(W, s * 5.95, 0, z, s > 0 ? -PI / 2 : PI / 2, { intensity: 14, radius: 13, lit: i % 5 !== 3 });
  }
  buildSiege(W, rng);
  buildWaystation(W, rng);
}

// ----- the abandoned siege
function buildSiege(W, rng) {
  const beam = (a, b, t = 0.3, tint) => W.add(box(t, 1, t, t * 0.16), MAlong(a, b), { layer: L.WOOD, tint: tint || tintRand(rng, 0.72, 0.18), group: 'siege' });
  const iron = (g, m) => W.add(g, m, { layer: L.IRON, group: 'siege', detail: 1 });
  // trebuchet, its arm fallen with the sling still trailing
  {
    const cx = -2.7, cz = 214;
    const V = (x, y, z) => V3(cx + x, y, cz + z);
    for (const x of [-1.55, 1.55]) {
      beam(V(x, 0.75, -4.6), V(x, 0.75, 4.6), 0.46);
      beam(V(x, 0.8, -2.8), V(x, 6.3, -0.1), 0.38);
      beam(V(x, 0.8, 2.8), V(x, 6.3, 0.1), 0.38);
      beam(V(x, 0.8, 0.1), V(x, 6.0, 0), 0.3);
      beam(V(x, 3.0, -1.7), V(x, 3.0, 1.7), 0.24);
      beam(V(x, 0.9, -4.2), V(x, 3.4, -1.4), 0.2);
      beam(V(x, 0.9, 4.2), V(x, 3.4, 1.4), 0.2);
      for (const z of [-3.5, 3.5]) wheel(W, M(cx + x * 1.22, 0.8, cz + z, PI / 2, 0, 0, 1.02), { color: [0.65, 0.58, 0.5] });
      iron(box(0.52, 0.5, 0.7, 0.08), M(cx + x, 6.3, cz));
    }
    for (const z of [-4.3, -1.4, 1.4, 4.3]) beam(V(-1.7, 0.75, z), V(1.7, 0.75, z), 0.3);
    iron(cylinder(0.17, 3.7, 10), M(cx - 1.85, 6.3, cz, 0, 0, -PI / 2));
    const pivot = V(0, 6.3, 0), tip = V(0.15, 0.55, 8.9), butt = V(-0.05, 7.9, -2.4);
    beam(butt, tip, 0.42, [0.62, 0.5, 0.4]);
    beam(V(0, 6.7, -0.55), V(0.1, 2.6, 4.6), 0.2);
    for (let k = 1; k < 6; k++) iron(box(0.54, 0.08, 0.54, 0.02), MAlong(V3().lerpVectors(pivot, tip, k / 6), V3().lerpVectors(pivot, tip, k / 6 + 0.012), 1, 1, 8));
    // the counterweight box, half spilled
    const wc = V(0, 5.2, -2.55);
    for (const x of [-0.95, 0.95]) beam(V(x * 0.4, 7.85, -2.4), V(x, 5.9, -2.55), 0.16);
    for (let k = 0; k < 5; k++) { for (const z of [-0.85, 0.85]) W.add(box(2.0, 0.24, 0.1, 0.02), M(wc.x, wc.y - 0.55 + k * 0.27, wc.z + z, 0, 0, 0.05), { layer: L.WOOD, group: 'siege', tint: [0.55, 0.47, 0.4] }); for (const x of [-0.98, 0.98]) W.add(box(0.1, 0.24, 1.7, 0.02), M(wc.x + x, wc.y - 0.55 + k * 0.27, wc.z), { layer: L.WOOD, group: 'siege', tint: [0.55, 0.47, 0.4] }); }
    W.add(box(2.05, 0.14, 1.82, 0.03), M(wc.x, wc.y - 0.72, wc.z, 0, 0, 0.05), { layer: L.WOOD, group: 'siege' });
    for (let k = 0; k < 26; k++) W.inst('rubble' + (k % 4), rubbleGeo(k % 4), M(wc.x + rng.jitter(0.75), wc.y + 0.55 + rng.next() * 0.35, wc.z + rng.jitter(0.65), rng.range(0, 6), rng.next(), 0, rng.range(0.22, 0.42)), { layer: L.BLOCKS, detail: 1, color: tintRand(rng, 1, 0.2) });
    rubblePile(W, cx + 2.4, 0, cz - 3.2, 1.5, 22, { rng, size: 0.45 });
    W.add(tube([tip, V(0.5, 0.35, 9.9), V(1.4, 0.12, 9.4), V(2.2, 0.1, 8.2)], 0.035, 5), IDENT, { layer: L.PLASTER, tint: [0.26, 0.2, 0.12], group: 'siege', detail: 2 });
    for (const x of [-0.9, 0.9]) W.add(tube([V(x * 0.1, 6.3, 0.2), V(x, 3.0, 2.2), V(x * 1.6, 0.9, 4.1)], 0.04, 5), IDENT, { layer: L.PLASTER, tint: [0.26, 0.2, 0.12], group: 'siege', detail: 2 });
    for (const x of [-1.55, 1.55]) W.box(cx + x, 0.8, cz, 0.34, 0.8, 4.7, 0, 'wood');
    W.box(cx, 0.6, cz - 4.3, 1.7, 0.6, 0.22, 0, 'wood');
    for (let k = 0; k < 7; k++) W.inst('boulder0', boulderGeo(0), M(cx + 3.3 + rng.jitter(0.7), 0.38, cz + 3.4 + rng.jitter(1.1), rng.range(0, 6), 0, 0, 0.42), { layer: L.BLOCKS, detail: 1, color: [1.1, 1.1, 1.1] });
  }
  // battering ram abandoned short of the gate
  {
    const cx = 2.0, cz = 150.5;
    const V = (x, y, z) => V3(cx + x, y, cz + z);
    for (const x of [-1.55, 1.55]) {
      beam(V(x, 0.8, -4.2), V(x, 0.8, 4.2), 0.34);
      beam(V(x * 0.94, 2.9, -3.9), V(x * 0.94, 2.9, 3.9), 0.26);
      for (const z of [-3.9, -1.3, 1.3, 3.9]) beam(V(x, 0.8, z), V(x * 0.94, 2.9, z), 0.22);
      beam(V(x, 0.9, -3.8), V(x * 0.94, 2.8, -1.4), 0.15);
      for (const z of [-2.9, 2.9]) wheel(W, M(cx + x * 1.2, 0.8, cz + z, PI / 2, 0, 0, 1.0), { color: [0.55, 0.48, 0.42] });
    }
    for (const z of [-3.9, -1.3, 1.3, 3.9]) {
      beam(V(-1.45, 2.9, z), V(0, 4.45, z), 0.2); beam(V(1.45, 2.9, z), V(0, 4.45, z), 0.2); beam(V(-1.45, 2.9, z), V(1.45, 2.9, z), 0.16);
    }
    beam(V(0, 4.45, -4.2), V(0, 4.45, 4.2), 0.24);
    for (const s of [-1, 1]) for (let k = 0; k < 26; k++) {
      if ((k > 15 && k < 20 && s > 0) || rng.chance(0.1)) continue;
      const z = -4.1 + k * 0.325;
      const a = V(s * 1.78, 2.62, z), b = V(s * 0.04, 4.55, z + rng.jitter(0.06));
      W.add(box(0.29, 1, 0.07, 0.015), MAlong(a, b).multiply(M(0, 0, 0, PI / 2)), { layer: L.WOOD, group: 'siege', tint: rng.chance(0.3) ? [0.22, 0.15, 0.12] : tintRand(rng, 0.65, 0.2) });
    }
    // the ram itself: an iron-shod trunk slung on chains
    const logY = 1.85;
    W.add(lathe([[0, 0], [0.44, 0], [0.47, 3], [0.43, 6], [0.45, 8.6], [0, 8.6]], 14, { smooth: true }), M(cx, logY, cz + 3.8, 0, -PI / 2), { layer: L.BARK, group: 'siege' });
    iron(lathe([[0.001, 0], [0.18, 0.05], [0.5, 0.45], [0.52, 1.1], [0.46, 1.15]], 12), M(cx, logY, cz - 5.9, 0, PI / 2));
    for (const s of [-1, 1]) iron(tube([V(s * 0.36, logY + 0.2, -5.1), V(s * 0.72, logY + 0.5, -5.0), V(s * 0.8, logY + 0.1, -5.45), V(s * 0.55, logY - 0.1, -5.7)], [0.16, 0.13, 0.09, 0.02], 7), IDENT);
    for (const z of [-4.6, -2.8, -1, 1, 2.8]) iron(new THREE.TorusGeometry(0.47, 0.04, 6, 20), M(cx, logY, cz + z));
    for (const z of [-2.6, 2.4]) { chainRun(W, V(0, 4.35, z), V(0, logY + 0.46, z - 0.35), { size: 0.24, detail: 1 }); chainRun(W, V(0, 4.35, z), V(0, logY + 0.46, z + 0.35), { size: 0.24, detail: 1 }); }
    for (const x of [-1.55, 1.55]) W.box(cx + x, 1.5, cz, 0.28, 1.5, 4.3, 0, 'wood');
  }
  cart(W, -3.4, 0, 171, 0.7, { tipped: true, broken: true });
  cart(W, 3.5, 0, 196, -0.35, { broken: true });
  for (const [x, z] of [[-4.6, 168], [4.4, 193.5], [-4.9, 292], [4.8, 357], [-4.4, 224], [4.6, 436]]) {
    barrel(W, x, 0, z, { tip: rng.chance(0.4) });
    if (rng.chance(0.6)) crate(W, x + rng.jitter(1.0), 0, z + 1.1);
  }
  // wreckage thickens toward the gate
  const zones = [[0, 138, 4.8, 5.5, 14, 14, 8, 60], [-0.5, 163, 5, 8, 12, 11, 6, 50], [1.0, 189, 4.8, 9, 7, 8, 4, 30], [2.6, 215, 2.6, 8, 6, 6, 3, 20], [-3.0, 251, 2.6, 9, 3, 4, 2, 10], [0, 300, 5, 14, 5, 5, 2, 16], [0, 356, 5, 14, 3, 4, 2, 12], [0, 431, 5, 20, 3, 3, 1, 8], [0, 470, 4.5, 14, 2, 2, 1, 5]];
  for (const [x, z, rx, rz, spears, shields, swords, arrows] of zones) weaponsScatter(W, x, 0, z, rx, rz, { spears, shields, swords, arrows, helmets: Math.ceil(swords * 0.7), arrowYaw: PI, rng });
  for (const [x, z, yaw, pose] of [[2.8, 135, 0.4, 0], [-3.6, 137.5, 2.6, 1], [0.8, 141, 5.1, 0], [-1.8, 156, 1.2, 1], [4.9, 160, 3.3, 0], [-5.2, 181, 0.2, 1], [3.8, 207, 1.9, 0], [-4.2, 233, 4.4, 1], [1.7, 296, 0.9, 0], [-3.0, 352, 3.9, 1], [4.4, 405, 2.2, 0]]) skeleton(W, x, 0.02, z, yaw, pose, true);
  skeleton(W, -5.6, 0.0, 146.2, 1.65, 2, true);
  // stones flung from the walls, lying where they struck
  for (const [x, z] of [[3.9, 143], [-2.2, 179], [5.0, 229], [-4.5, 318], [1.5, 366]]) {
    W.inst('boulder1', boulderGeo(1), M(x, 0.42, z, rng.range(0, 6), rng.next(), 0, 0.75), { layer: L.BLOCKS, detail: 1, color: [0.95, 0.93, 0.9] });
    rubblePile(W, x, 0, z, 1.7, 16, { rng, size: 0.3 });
    W.cyl(x, z, 0.62, 0, 1.0, 'stone');
  }
  brazier(W, 4.9, 0, 220.5, { intensity: 26 });
}

// the pilgrims' waystation on its own needle of rock, where the road begins
function buildWaystation(W, rng) {
  W.add(cragGeo(19.5, 21, -0.9, -236, { seg: 48, rows: 34, flare: 0.75 }), M(0, 0, 536), { layer: L.ROCK, group: 'waycrag' });
  W.add(chamferBox(24, 1.2, 27, 0.2), M(0, -0.65, 535.5), { layer: L.BLOCKS, group: 'way' });
  paving(W, [[0, 521.9], [0, 546]], 11, { layer: L.FLAG, y: 0.006 });
  W.box(0, -0.6, 535.5, 12, 0.6, 13.5, 0, 'stone');
  for (let a = 0; a < TAU; a += 0.19) {
    const x = Math.cos(a) * 11.6, z = 535.5 + Math.sin(a) * 13.1;
    if (z < 523.5 && Math.abs(x) < 7.5) continue;
    const broken = rng.chance(0.2);
    const h = broken ? rng.range(0.25, 0.7) : rng.range(0.95, 1.2);
    W.add(chamferBox(2.4, h, 0.65, 0.1, 0.05, rng), M(x, h / 2, z, -Math.atan2(Math.cos(a) * 13.1, -Math.sin(a) * 11.6)), { layer: L.ASHLAR, group: 'way' });
    W.box(x, 0.8, z, 1.25, 0.8, 0.36, -Math.atan2(Math.cos(a) * 13.1, -Math.sin(a) * 11.6), 'stone');
  }
  for (const s of [-1, 1]) { W.box(s * 9.5, 0.8, 522.2, 2.8, 0.8, 0.4, 0, 'stone'); W.add(chamferBox(5.2, 1.1, 0.6, 0.09), M(s * 9.4, 0.55, 522.2), { layer: L.ASHLAR, group: 'way' }); }
  // the broken arch pilgrims walked under
  const f = new Frame(0, 0, 526.5, 0);
  for (const s of [-1, 1]) {
    column(W, f.at(s * 5.2, 0, 0), { h: 6.6, r: 0.55, shafts: 6 });
    pinnacle(W, f.at(s * 5.2, 6.6, 0), { s: 0.7, h: s < 0 ? 4.4 : 2.2, rng });
  }
  const arch = archPts(10.4, 7.2, 16).map((p) => V3(p.x, 6.6 + p.y, 0));
  W.add(sweep(mouldProfile(0.65, 0.55), arch.slice(0, 20), { up: V3(0, 0, 1) }), f.m, { layer: L.DRESSED });
  W.add(sweep(mouldProfile(0.65, 0.55), arch.slice(28), { up: V3(0, 0, 1) }), f.m, { layer: L.DRESSED });
  rubblePile(W, 2.6, 0, 527.5, 2.2, 36, { rng, size: 0.6, layer: L.DRESSED });
  brazier(W, -4.2, 0, 530.5, { intensity: 30 });
  brazier(W, 4.2, 0, 530.5, { lit: false, intensity: 30, tag: 'way-brazier' });
  pedestal(W, new Frame(-8.2, 0, 536, PI / 2), { h: 1.2 });
  placeStatue(W, 'mourner', M(-8.2, 1.2, 536, PI / 2, 0, 0, 1.15), { lodDist: 40 });
  deadTree(W, 8.2, 0, 541, { variant: 2, scale: 1.15 });
  for (let i = 0; i < 7; i++) headstone(W, rng.range(6, 9.4), 0, rng.range(531, 539), -PI / 2, rng);
  grassTufts(W, 0, 0, 536, 10.5, 12, 150, { rng });
  W.add(prism(8, 0.62, 0.34, 2.6), M(6.6, 0, 524.8), { layer: L.STATUE, group: 'way' });
  W.add(prism(8, 0.42, 0.01, 0.8), M(6.6, 2.6, 524.8), { layer: L.GOLD, group: 'way' });
  W.cyl(6.6, 524.8, 0.62, 0, 3.2, 'stone');
  candleCluster(W, 6.6 - 0.9, 0.02, 524.8, { count: 9, radius: 0.3, intensity: 3.2, lightRadius: 5 });
}
