
// ------------------------------------------------------------------------------------------
// The hidden city + the orrery heart
// ------------------------------------------------------------------------------------------
const DECK_Y = -20;
const ORRERY_U = 0.43;
const ORRERY_C = V3(HEAD_X - ORRERY_U * BODY_L, DECK_Y, 0);
function halfWidthAtY(u, y) {
  // lateral half-width of the hull at height y (search phi on the side)
  let best = 0;
  for (let i = 0; i <= 90; i++) { const ph = i / 90 * Math.PI; const p = surfPoint(u, ph); if (Math.abs(p.y - y) < bodyR(u) * 0.05) best = Math.max(best, p.z); }
  return best;
}
function ceilingAt(u, z) {
  // y of the closed dorsal hull above lateral position z, minus clearance for frames
  let lo = 0, hi = Math.PI / 2;
  for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2; if (surfPoint(u, m).z < Math.abs(z)) lo = m; else hi = m; }
  return surfPoint(u, lo).y - 10.5;
}
const CITY_POINTS = []; // launch spots for lantern drones (rest space)
function buildCity() {
  const pos = [], nor = [], dat = [], idx = [];
  const rng = new RNG(31337);
  let bid = 0;
  const quad = (a, b, c, d, n, fa, fb, fc, fd, id, kind) => {
    const base = pos.length / 3;
    for (const [p, f] of [[a, fa], [b, fb], [c, fc], [d, fd]]) { pos.push(p.x, p.y, p.z); nor.push(n.x, n.y, n.z); dat.push(f[0], f[1], id, kind); }
    idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  };
  const box = (cx, y0, cz, sx, h, sz, id, roofKind = 1) => {
    const x0 = cx - sx / 2, x1 = cx + sx / 2, z0 = cz - sz / 2, z1 = cz + sz / 2, y1 = y0 + h;
    // walls (CCW from outside)
    quad(V3(x0, y0, z1), V3(x1, y0, z1), V3(x1, y1, z1), V3(x0, y1, z1), V3(0, 0, 1), [0, y0], [sx, y0], [sx, y1], [0, y1], id, 0);
    quad(V3(x1, y0, z0), V3(x0, y0, z0), V3(x0, y1, z0), V3(x1, y1, z0), V3(0, 0, -1), [0, y0], [sx, y0], [sx, y1], [0, y1], id, 0);
    quad(V3(x1, y0, z1), V3(x1, y0, z0), V3(x1, y1, z0), V3(x1, y1, z1), V3(1, 0, 0), [0, y0], [sz, y0], [sz, y1], [0, y1], id, 0);
    quad(V3(x0, y0, z0), V3(x0, y0, z1), V3(x0, y1, z1), V3(x0, y1, z0), V3(-1, 0, 0), [0, y0], [sz, y0], [sz, y1], [0, y1], id, 0);
    quad(V3(x0, y1, z1), V3(x1, y1, z1), V3(x1, y1, z0), V3(x0, y1, z0), V3(0, 1, 0), [0, 0], [sx, 0], [sx, sz], [0, sz], id, roofKind);
  };
  const extra = [];
  const x0 = HEAD_X - (U_OPEN1 + 0.002) * BODY_L, x1 = HEAD_X - (U_OPEN0 - 0.002) * BODY_L;
  const BX = 30, BZ = 26, ST = 7;
  for (let x = x0; x < x1 - BX * 0.5; x += BX) {
    const u = (HEAD_X - (x + BX / 2)) / BODY_L;
    const hw = halfWidthAtY(u, DECK_Y + 30) * 0.86;
    for (let z = -hw; z < hw - BZ * 0.5; z += BZ) {
      const cx = x + BX / 2, cz = z + BZ / 2;
      const dO = Math.hypot(cx - ORRERY_C.x, cz * 1.3);
      if (dO < 82) continue;                     // central plaza
      if (Math.abs(cz) < 6) continue;            // grand avenue
      // subdivide block into lots
      const nx = rng.int(1, 3), nz = rng.int(1, 2);
      const lx = (BX - ST) / nx, lz = (BZ - ST) / nz;
      for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
        const bx = x + ST / 2 + lx * (i + 0.5), bz = z + ST / 2 + lz * (j + 0.5);
        const uu = (HEAD_X - bx) / BODY_L;
        const ceil = Math.min(ceilingAt(uu, bz - lz / 2), ceilingAt(uu, bz + lz / 2));
        const proximity = 1 - clamp(dO / 300, 0, 1);
        let h = (14 + 70 * Math.pow(rng.next(), 2.2) + 60 * proximity * rng.next()) ;
        h = Math.min(h, ceil - DECK_Y - 4);
        if (h < 8) continue;
        const sx = lx * rng.range(0.72, 0.95), sz = lz * rng.range(0.72, 0.95);
        const id = bid++ + rng.next() * 0.5;
        // tiers
        let yb = DECK_Y, w = sx, d = sz, rem = h;
        const tiers = rng.int(1, 3);
        for (let tq = 0; tq < tiers && rem > 4; tq++) {
          const th = tq === tiers - 1 ? rem : rem * rng.range(0.45, 0.7);
          box(bx, yb, bz, w, th, d, id, tq === tiers - 1 ? 1 : 1);
          yb += th; rem -= th; w *= rng.range(0.6, 0.85); d *= rng.range(0.6, 0.85);
        }
        // spires & beacons
        const spireH = Math.min(ceil - yb - 1, rng.range(4, 26) * (0.5 + proximity));
        if (spireH > 3 && rng.next() < 0.7) {
          const sp = new THREE.ConeGeometry(Math.min(w, d) * 0.22, spireH, 6); sp.translate(bx, yb + spireH / 2, bz);
          extra.push(tagged(sp, rng.next() < 0.5 ? 0 : 1, 0.5));
          const bc = new THREE.SphereGeometry(0.9, 6, 4); bc.translate(bx, yb + spireH + 0.4, bz); extra.push({ beacon: bc });
        } else if (rng.next() < 0.5) {
          const dm = new THREE.SphereGeometry(Math.min(w, d) * 0.4, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2); dm.translate(bx, yb, bz);
          extra.push(tagged(dm, 1, 0.8));
        }
        CITY_POINTS.push(V3(bx, yb + 2, bz));
        // chimneys
        for (let c = 0; c < rng.int(0, 3); c++) {
          const ch = new THREE.CylinderGeometry(0.6, 0.8, 5, 6); ch.translate(bx + rng.range(-w, w) * 0.35, yb + 2.5, bz + rng.range(-d, d) * 0.35);
          extra.push(tagged(ch, 4, 0.5));
        }
      }
    }
  }
  // deck
  const deck = [];
  {
    const NU = 60, NZ = 24;
    const dpos = [], didx = [];
    for (let i = 0; i <= NU; i++) {
      const u = lerp(U_OPEN0 - 0.012, U_OPEN1 + 0.012, i / NU);
      const hw = halfWidthAtY(u, DECK_Y) * 0.99;
      for (let j = 0; j <= NZ; j++) dpos.push(HEAD_X - u * BODY_L, DECK_Y, lerp(-hw, hw, j / NZ));
    }
    for (let i = 0; i < NU; i++) for (let j = 0; j < NZ; j++) { const a = i * (NZ + 1) + j, b = a + 1, c = a + NZ + 1, d = c + 1; didx.push(a, c, b, c, d, b); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(dpos, 3)); g.setIndex(didx); g.computeVertexNormals();
    deck.push(tagged(g, 4, 0.3));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('aData', new THREE.Float32BufferAttribute(dat, 4));
  g.setIndex(idx);
  const cityMesh = deformedMesh(g, { key: 'city', vtxHead: 'attribute vec4 aData; varying vec4 vData;', fragHead: 'varying vec4 vData;', vary: 'vData = aData;', surf: SURF_CITY });
  const structs = extra.filter(e => !e.beacon);
  const spires = deformedMesh(BGU.mergeGeometries(structs.concat(deck), false), Object.assign({ key: 'cityx' }, STRUCT_STATIC));
  const beacons = BGU.mergeGeometries(extra.filter(e => e.beacon).map(e => strip(e.beacon)), false);
  const beaconMesh = deformedMesh(beacons, { key: 'beacon', surf: 'sAlb = vec3(0.1); sMetal = 0.0; sRough = 0.5; sEm = vec3(1.0, 0.35, 0.08) * 28.0 * uCityGlow * (0.6 + 0.4*sin(uTime*3.0 + vRest.x*0.37 + vRest.z*0.21));', castShadow: false });
  return { cityMesh, spires, beaconMesh, count: bid };
}

// ---- orrery heart ----------------------------------------------------------------------------
const SURF_HEART = /* glsl */`
  vec3 p = normalize(vLocal);
  vec2 vb = voronoi2(vec2(atan(p.z, p.x)*3.0, p.y*6.0) + uTime*0.05);
  float cracks = smoothstep(0.08, 0.0, abs(vb.x - 0.35));
  float pulse = 0.75 + 0.25*sin(uTime*5.2) * sin(uTime*1.3+1.0);
  sAlb = vec3(0.06, 0.04, 0.02); sMetal = 0.0; sRough = 0.4;
  sEm = mix(vec3(1.0, 0.45, 0.10), vec3(1.0, 0.85, 0.55), cracks) * (14.0 + 40.0*cracks) * pulse * uCityGlow;
`;
function buildOrrery() {
  const grp = new THREE.Group();
  const C = ORRERY_C;
  const parts = [];
  // pedestal
  const prof = [[0, 0], [40, 0], [40, 3], [34, 5], [30, 12], [22, 16], [16, 26], [9, 30], [7, 44], [0, 44]].map(([r, y]) => new THREE.Vector2(r, y));
  const ped = new THREE.LatheGeometry(prof, 64); ped.translate(C.x, C.y, C.z);
  parts.push(tagged(ped, 0, 0.5, 35 * DEG));
  for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2; const col = new THREE.CylinderGeometry(0.9, 1.1, 12, 8); col.translate(C.x + 36 * Math.cos(a), C.y + 9, C.z + 36 * Math.sin(a)); parts.push(tagged(col, 1, 0.6)); }
  const ped0 = deformedMesh(BGU.mergeGeometries(parts, false), Object.assign({ key: 'orped' }, STRUCT_STATIC));
  grp.add(ped0);
  const centre = V3(C.x, C.y + 62, C.z);
  // glowing heart
  const heart = deformedMesh(new THREE.IcosahedronGeometry(11, 6), { key: 'heart', surf: SURF_HEART, castShadow: false });
  heart.position.copy(centre); grp.add(heart);
  // cage around the heart
  const cage = new THREE.IcosahedronGeometry(13.5, 1);
  const edges = new THREE.EdgesGeometry(cage);
  const ep = edges.attributes.position;
  const cparts = [];
  for (let i = 0; i < ep.count; i += 2) {
    const a = V3(ep.getX(i), ep.getY(i), ep.getZ(i)), b = V3(ep.getX(i + 1), ep.getY(i + 1), ep.getZ(i + 1));
    const len = a.distanceTo(b); const cy = new THREE.CylinderGeometry(0.45, 0.45, len, 6);
    cy.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), b.clone().sub(a).normalize())); cy.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
    cparts.push(tagged(cy, 0, 0.3));
  }
  const cageMesh = deformedMesh(BGU.mergeGeometries(cparts, false), Object.assign({ key: 'cage' }, STRUCT_STATIC));
  cageMesh.position.copy(centre); grp.add(cageMesh);
  // armillary rings
  const rings = [];
  const defs = [[24, 1.3, 0, 0.35, 0.2], [31, 1.5, 1, -0.22, 1.0], [38, 1.2, 0, 0.16, 2.1], [46, 1.8, 4, -0.11, 0.6], [54, 1.0, 1, 0.08, 1.6]];
  for (const [R, tube, mt, speed, tilt] of defs) {
    const tg = new THREE.TorusGeometry(R, tube, 10, 160);
    const marks = [tagged(tg, mt, 0.3)];
    for (let i = 0; i < 36; i++) { const a = i / 36 * Math.PI * 2; const k = new THREE.BoxGeometry(tube * 1.1, tube * 3.2, tube * 1.1); k.translate(R * Math.cos(a), R * Math.sin(a), 0); marks.push(tagged(k, 5, 0.1)); }
    const mesh = deformedMesh(BGU.mergeGeometries(marks, false), Object.assign({ key: 'oring' }, STRUCT_STATIC));
    const holder = new THREE.Group(); holder.position.copy(centre); holder.rotation.set(tilt, tilt * 0.7, 0);
    holder.add(mesh); grp.add(holder);
    rings.push({ mesh, speed });
  }
  // planets on arms
  const planets = [];
  const pdefs = [[34, 3.2, 0, 0.55], [42, 4.6, 1, 0.31], [50, 3.8, 3, 0.21], [60, 6.5, 0, 0.13], [68, 5.2, 1, 0.09], [76, 3.6, 4, 0.06]];
  for (let i = 0; i < pdefs.length; i++) {
    const [R, r, mt, w] = pdefs[i];
    const arm = new THREE.CylinderGeometry(0.4, 0.4, R, 6); arm.rotateZ(Math.PI / 2); arm.translate(R / 2, -0.0, 0);
    const ball = new THREE.SphereGeometry(r, 32, 16); ball.translate(R, 0, 0);
    const pp = [tagged(arm, 3, 0.1), tagged(ball, mt, 0.6)];
    if (i === 3) { const rr = new THREE.TorusGeometry(r * 1.8, 0.5, 6, 64); rr.rotateX(1.2); rr.translate(R, 0, 0); pp.push(tagged(rr, 5, 0.1)); }
    const mesh = deformedMesh(BGU.mergeGeometries(pp, false), Object.assign({ key: 'planet' }, STRUCT_STATIC));
    const holder = new THREE.Group(); holder.position.copy(centre); holder.position.y += (i - 2.5) * 2.0; holder.add(mesh); grp.add(holder);
    planets.push({ holder, w, ph: i * 1.7 });
  }
  // meshing drive gears around the pedestal (horizontal plane)
  const gs = new GearSet('orr');
  const F = new THREE.Matrix4().makeRotationX(-Math.PI / 2).setPosition(C.x, C.y + 31.5, C.z);
  const big = { N: 96, m: 0.42, x: 0, y: 0, omega: 0.12, theta0: 0 };
  gs.add(Object.assign({ frame: F, metal: 0, dirt: 0.4, q: 'mid', z: 0 }, big));
  for (let i = 0; i < 4; i++) {
    const phi = i / 4 * Math.PI * 2 + 0.3, Nc = 18;
    const dist = big.m * (big.N + Nc) / 2;
    const om = -big.omega * big.N / Nc;
    const th0 = phi + Math.PI - Math.PI / Nc + (phi - big.theta0) * big.N / Nc;
    gs.add({ N: Nc, m: big.m, x: dist * Math.cos(phi), y: dist * Math.sin(phi), z: 0, theta0: th0, omega: om, frame: F, metal: 1, dirt: 0.5, q: 'mid' });
  }
  gs.build(); grp.add(gs.group);
  return { grp, rings, planets, gs, centre, heart };
}
function updateOrrery(o, t) {
  for (const r of o.rings) r.mesh.rotation.z = r.speed * t;
  for (const p of o.planets) p.holder.rotation.y = p.w * t + p.ph;
  o.gs.update(t);
}
