// ───────────────────────── maglev loop ─────────────────────────
function maglevCurve() {
  const N = 40;
  const pts = [];
  for (let k = 0; k < N; k++) {
    const u = k / N;
    const c = COAST.at(u);
    // outward normal averaged along the coast so the line stays smooth
    let nx = 0, nz = 0, ax = 0, az = 0;
    for (let q = -3; q <= 3; q++) { const o = COAST.at(u + q * 0.007); nx -= o.nx; nz -= o.nz; ax += o.x; az += o.z; }
    const l = Math.hypot(nx, nz) || 1; nx /= l; nz /= l; ax /= 7; az /= 7;
    let y = c.z > 30 ? 3.5 : c.z > -40 ? lerp(20, 3.5, (c.z + 40) / 70) : 20;
    if (c.x < -165 && c.z > -10) y = -7;
    if (Math.hypot(c.x - UPFALL.x, c.z - UPFALL.z) < 40) y = -9;
    const off = c.z > 30 ? 11 : 9;
    pts.push(v3(ax + nx * off, y, az + nz * off));
  }
  // smooth the profile
  for (let it = 0; it < 3; it++) {
    const ys = pts.map((p, i) => (pts[(i + N - 1) % N].y + 2 * p.y + pts[(i + 1) % N].y) / 4);
    pts.forEach((p, i) => (p.y = ys[i]));
  }
  const curve = new THREE.CatmullRomCurve3(pts, true, 'centripetal');
  curve.arcLengthDivisions = 3000;
  return curve;
}

function sweptBox(curve, n, offX, offY, w, h) {
  const pos = [], idx = [];
  const p = v3(), tg = v3(), sd = v3();
  for (let i = 0; i <= n; i++) {
    const u = (i / n) % 1;
    curve.getPointAt(u, p); curve.getTangentAt(u, tg);
    sd.set(-tg.z, 0, tg.x).normalize();
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) pos.push(p.x + sd.x * (offX + (a * w) / 2), p.y + offY + (b * h) / 2, p.z + sd.z * (offX + (a * w) / 2));
  }
  for (let i = 0; i < n; i++) {
    const o = i * 4;
    for (let k = 0; k < 4; k++) {
      const a = o + k, b = o + ((k + 1) % 4), c = a + 4, d = b + 4;
      idx.push(a, b, d, a, d, c);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  const flat = g.toNonIndexed();
  flat.computeVertexNormals();
  return flat;
}

function buildMaglev() {
  const curve = maglevCurve();
  const len = curve.getLength();
  const trackMat = new THREE.MeshStandardMaterial({ color: 0xf2f4fa, roughness: 0.3, metalness: 0.1, side: THREE.DoubleSide, emissive: 0x333a48 });
  const beam = new THREE.Mesh(sweptBox(curve, 900, 0, 0, 2.5, 0.6), trackMat);
  beam.castShadow = true; beam.receiveShadow = true;
  SCENE.add(beam);
  const lineMat = new THREE.MeshBasicMaterial({ color: hdr('#58e4ff', 2.0), side: THREE.DoubleSide });
  for (const [ox, oy] of [[-1.3, 0], [1.3, 0], [0, -0.38]]) SCENE.add(new THREE.Mesh(sweptBox(curve, 900, ox, oy, 0.22, 0.18), lineMat));

  // glowing levitation nodes under the track (no pylons)
  const NN = Math.round(len / 19);
  const node = new THREE.OctahedronGeometry(1.0, 0); node.scale(1, 1.25, 1);
  const nodes = new THREE.InstancedMesh(node, new THREE.MeshBasicMaterial(), NN);
  nodes.frustumCulled = false;
  const ringG = new THREE.TorusGeometry(1.75, 0.16, 6, 24); ringG.rotateX(Math.PI / 2);
  const rings = new THREE.InstancedMesh(ringG, new THREE.MeshBasicMaterial(), NN);
  rings.frustumCulled = false;
  SCENE.add(nodes, rings);
  const nodePos = [];
  for (let i = 0; i < NN; i++) {
    const p = curve.getPointAt(i / NN);
    nodePos.push(p);
    nodes.setMatrixAt(i, composeM(p.x, p.y - 2.7, p.z));
    rings.setMatrixAt(i, composeM(p.x, p.y - 1.6, p.z));
    nodes.setColorAt(i, hdr('#6fe8ff', 2.4));
    rings.setColorAt(i, hdr('#6fe8ff', 1.2));
  }

  // trains
  const white = gloss('#fbfaf6', 0.015), gold = metal('#f4bd52'), glassC = gloss('#3f8fc4', 0.04), warm = glow('#ffd98a', 2.0), cyan = glow('#74f0ff', 3), dk = col('#59627a');
  const car = (kind) => {
    const m = new VModel();
    const HL = 11;
    for (let z = -HL; z < HL; z++) {
      const zz = z + 0.5;
      let taper = 1;
      if (kind === 'head' && zz > 1) taper = Math.sqrt(Math.max(0, 1 - ((zz - 1) / (HL - 0.6)) ** 2));
      if (kind === 'tail' && zz < -1) taper = Math.sqrt(Math.max(0, 1 - ((-zz - 1) / (HL - 0.6)) ** 2));
      for (let x = -4; x < 4; x++) for (let y = 0; y < 8; y++) {
        const dx = (x + 0.5) / (4.1 * (0.45 + 0.55 * taper)), dy = (y + 0.5 - 3.2) / (4.4 * (0.4 + 0.6 * taper));
        if (dx ** 4 + dy ** 4 > 1) continue;
        let c = white;
        if (y >= 3 && y <= 5) c = (z + 40) % 5 === 0 && taper === 1 ? white : (hash3(z, y, 2) < 0.28 && taper > 0.9 ? warm : glassC);
        if (y === 7) c = Math.abs(x + 0.5) < 1 ? gold : white;
        if (y === 1) c = gold;
        if (y === 0) c = (z + 40) % 4 < 2 ? cyan : dk;
        m.set(x, y, z, c);
      }
    }
    if (kind === 'head') { m.set(-2, 2, HL - 2, cyan); m.set(1, 2, HL - 2, cyan); }
    return m;
  };
  const NT = 3, NC = 7, S = 0.56;
  const mids = new Inst(car('mid'), S, NT * (NC - 2), { origin: [0, 0, 0] });
  const heads = new Inst(car('head'), S, NT);
  const tails = new Inst(car('tail'), S, NT);
  const spacing = 12.8 / len;
  const dm = new THREE.Object3D();
  const p0 = v3(), p1 = v3();
  const trainLights = Array.from({ length: NT }, () => halo('#9ff3ff', 1.2, 13, 0.7));
  animate((t, p) => {
    const headU = [];
    for (let k = 0; k < NT; k++) {
      const u0 = fract(p / NT + k / NT + 0.04);
      headU.push(u0);
      for (let i = 0; i < NC; i++) {
        const u = fract(u0 - i * spacing);
        curve.getPointAt(u, p0); curve.getPointAt(fract(u + 4 / len), p1);
        dm.position.set(p0.x, p0.y + 0.9, p0.z);
        dm.lookAt(p1.x, p1.y + 0.9, p1.z);
        dm.updateMatrix();
        if (i === 0) { heads.set(k, dm.matrix); trainLights[k].position.copy(dm.position).addScaledVector(v3().subVectors(p1, p0).normalize(), 7); }
        else if (i === NC - 1) tails.set(k, dm.matrix);
        else mids.set(k * (NC - 2) + i - 1, dm.matrix);
      }
    }
    mids.commit(); heads.commit(); tails.commit();
    for (let i = 0; i < NN; i++) {
      let near = 0;
      for (const hu of headU) {
        const behind = mod(hu - i / NN, 1) * len;
        near = Math.max(near, behind < 75 ? 1 - behind / 75 : 0);
      }
      const k = 1.5 + 0.5 * Math.sin(TAU * (p * 8 - i * 0.21)) + near * 3.2;
      nodes.setColorAt(i, _c.set('#6fe8ff').multiplyScalar(k));
      rings.setColorAt(i, _c.set('#6fe8ff').multiplyScalar(k * 0.5));
      nodes.setMatrixAt(i, composeM(nodePos[i].x, nodePos[i].y - 2.7, nodePos[i].z, p * TAU * 2 + i));
    }
    nodes.instanceColor.needsUpdate = rings.instanceColor.needsUpdate = true;
    nodes.instanceMatrix.needsUpdate = true;
  });
}

// ───────────────────────── delivery drone streams ─────────────────────────
function droneModel(cargo) {
  const m = new VModel();
  const body = gloss('#f6f7fb'), arm = col('#566078'), rotor = col('#dfe6f2');
  m.box(-2, 0, -2, 2, 2, 2, body);
  for (const [a, c] of [[-4, -4], [3, -4], [-4, 3], [3, 3]]) {
    m.line([0, 1.2, 0], [a + 0.5, 1.2, c + 0.5], 0.4, arm);
    m.box(a - 1, 2, c, a + 2, 3, c + 1, rotor); m.box(a, 2, c - 1, a + 1, 3, c + 2, rotor);
  }
  m.box(-2, -3, -2, 2, 0, 2, col(cargo));
  m.box(-2, -2, -2, 2, -1, 2, col('#fff4dc'));
  m.set(-1, 0, 2, glow('#8df6ff', 4)); m.set(0, 0, 2, glow('#8df6ff', 4));
  return m;
}
function buildDroneStreams() {
  const hubs = {
    fab: [130, 18, 22], lib: [84, 14, 61], amphi: [72, 17, 12], arcA: [90, 62, -50], arcB: [144, 50, -8], farm: [48, 38, -62],
    mus: [-106, 34, 57], valley: [-104, 42, -54], fusion: [-82, 32, 2], garden: [2, 30, -20], mass: [-74, 12, 78], elev: [150, 30, 50], beach: [-22, 9, 48], solar: [-148, 14, 33],
  };
  const routes = [
    ['fab', 'arcB', '#ff8a3c', 11], ['lib', 'arcA', '#4fc3ff', 12], ['farm', 'garden', '#7bd64a', 12], ['garden', 'fusion', '#ffcf3f', 13],
    ['valley', 'farm', '#ff6f91', 18], ['mus', 'beach', '#b58cff', 8], ['solar', 'fusion', '#4fe0c0', 9], ['amphi', 'elev', '#ff5f5f', 12],
    ['beach', 'garden', '#ffffff', 11], ['arcA', 'arcB', '#ffd24a', 9], ['mass', 'beach', '#6aa8ff', 14],
  ];
  const r = mulberry32(99);
  for (let [a, b, color, n] of routes) {
    const A = v3(...hubs[a]), B = v3(...hubs[b]);
    const mid = A.clone().lerp(B, 0.5); mid.y = Math.max(A.y, B.y) + 12 + r.range(0, 8); mid.z += r.range(-8, 12);
    const curve = new THREE.QuadraticBezierCurve3(A, mid, B);
    const side = v3().subVectors(B, A).cross(v3(0, 1, 0)).normalize();
    n = Math.max(6, Math.round(n * 0.7));
    const total = n * 2;
    const inst = new Inst(droneModel(color), 0.25, total);
    const moves = Math.max(3, Math.round((16 * 11) / curve.getLength() * n));
    const pt = v3(), tg = v3();
    animate((t, p) => {
      for (let i = 0; i < total; i++) {
        const lane = i < n ? 1 : -1;
        const j = i % n;
        let u = fract(j / n + (p * moves) / n);
        if (lane < 0) u = 1 - fract(j / n + (p * moves) / n + 0.5 / n);
        curve.getPoint(u, pt); curve.getTangent(u, tg).multiplyScalar(lane);
        const s = smooth(0, 0.06, u) * (1 - smooth(0.94, 1, u));
        pt.addScaledVector(side, lane * 1.7);
        pt.y += lane * 0.8 + Math.sin(TAU * u * 7) * 0.35; // depends on position only: seamless
        inst.put(i, pt.x, pt.y, pt.z, Math.atan2(tg.x, tg.z), 0.1, 0, s);
      }
      inst.commit();
    });
  }
}

// ───────────────────────── boats ─────────────────────────
function buildBoats() {
  const hullW = gloss('#fbf8f2'), wood = col('#b87846'), red = col('#e24b3b'), mast = col('#efe6d6'), cyan = glow('#66ecff', 2.2), glassC = gloss('#4aa4d8'), warm = glow('#ffd890', 1.7), gold = metal('#f1ba52');
  const sail = (c1, c2) => {
    const m = new VModel();
    for (let z = -8; z < 9; z++) {
      const w = z > 3 ? Math.max(0, 3 - Math.round((z - 3) * 0.6)) : 3;
      for (let x = -w; x < w; x++) { m.set(x, 0, z, w > 1 && (x === -w || x === w - 1) ? hullW : wood); m.set(x, 1, z, x === -w || x === w - 1 ? hullW : wood); }
      if (w === 0) m.set(-1, 1, z, hullW);
      if (w > 1) { m.set(-w, -1, z, red); m.set(w - 1, -1, z, red); m.box(-w + 1, -1, z, w - 1, 0, z + 1, red); }
    }
    m.box(-1, 2, 0, 0, 23, 1, mast);
    for (let y = 4; y < 22; y++) {
      const reach = Math.round((22 - y) * 0.52);
      for (let z = 1; z <= reach; z++) m.set(-1, y, -z, (y >> 2) & 1 ? col(c1) : col(c2));
      const jib = Math.round((20 - y) * 0.4);
      for (let z = 1; z <= jib; z++) m.set(-1, y, z, col(c2));
    }
    m.set(-1, 23, 0, col(c1)); m.set(-1, 23, -1, col(c1));
    return m;
  };
  const ferry = () => {
    const m = new VModel();
    for (let z = -11; z < 12; z++) {
      const w = z > 6 ? Math.max(1, 4 - Math.round((z - 6) * 0.6)) : z < -9 ? 3 : 4;
      for (let x = -w; x < w; x++) { m.set(x, 0, z, hullW); m.set(x, 1, z, x === -w || x === w - 1 ? cyan : hullW); m.set(x, 2, z, gold); }
    }
    m.box(-3, 3, -8, 3, 6, 5, (x, y, z) => (y === 4 ? ((z + 20) % 4 === 0 ? hullW : (hash3(x, z, 4) < 0.35 ? warm : glassC)) : hullW));
    m.box(-4, 6, -9, 4, 7, 6, hullW); m.box(-2, 7, -4, 2, 8, 0, glassC); m.box(-1, 8, -2, 1, 11, -1, mast); m.set(-1, 11, -2, glow('#ff7a5a', 3.5));
    return m;
  };
  const boats = [];
  const addBoat = (model, scale, pathFn, bob) => {
    const g = new THREE.Group(); SCENE.add(g);
    modelMesh(model, scale, { parent: g });
    boats.push({ g, pathFn, bob, scale });
  };
  const ell = (cx, cz, rx, rz, ph, dir) => (p, out) => out.set(cx + Math.cos(TAU * (dir * p + ph)) * rx, 0.72, cz + Math.sin(TAU * (dir * p + ph)) * rz);
  addBoat(sail('#ff5d4d', '#fff6e4'), 0.34, ell(-40, 50, 14, 5, 0.1, 1), 1);
  addBoat(sail('#2fb4e8', '#ffffff'), 0.3, ell(-20, 52, 10, 5, 0.55, -1), 1);
  addBoat(sail('#ffc12e', '#fff3d0'), 0.27, ell(-57, 63, 5, 3, 0.78, 1), 1);
  addBoat(sail('#8e6cf0', '#ffe9f4'), 0.25, ell(-10, 63, 5, 3, 0.3, 1), 1);
  // ferries circulate on the lower river and delta
  const lane = [[-3, 29.6], [8, 30.8], [22, 37], [33, 45], [47, 53], [57, 63], [68, 74]];
  const lc = crPoints(lane, 10);
  const loopPts = [];
  const offsetAt = (i, s) => {
    const a = lc[Math.max(0, i - 1)], b = lc[Math.min(lc.length - 1, i + 1)];
    const tx = b.x - a.x, tz = b.z - a.z, l = Math.hypot(tx, tz) || 1;
    return v3(lc[i].x - (tz / l) * s, 0.72, lc[i].z + (tx / l) * s);
  };
  for (let i = 0; i < lc.length; i += 3) loopPts.push(offsetAt(i, 1.5));
  for (let i = lc.length - 1; i >= 0; i -= 3) loopPts.push(offsetAt(i, -1.5));
  const fcurve = new THREE.CatmullRomCurve3(loopPts, true, 'centripetal');
  for (const ph of [0.08, 0.58]) addBoat(ferry(), 0.25, (p, out) => fcurve.getPointAt(fract(p + ph), out), 0.4);

  const wake = instancedCubes(boats.length * 16, 1, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.75, depthWrite: false }), { color: false });
  wake.material.color.setRGB(0.92, 1.0, 1.0);
  const a = v3(), b = v3(), c = v3();
  animate((t, p) => {
    boats.forEach((bt, i) => {
      bt.pathFn(p, a); bt.pathFn(p + 0.004, b);
      bt.g.position.set(a.x, a.y + Math.sin(TAU * (p * 7 + i * 0.3)) * 0.12 * bt.bob, a.z);
      bt.g.rotation.set(0.04 * Math.sin(TAU * (p * 6 + i)), Math.atan2(b.x - a.x, b.z - a.z), 0.09 * Math.sin(TAU * (p * 5 + i * 0.4)) * bt.bob, 'YXZ');
      for (let k = 0; k < 16; k++) {
        const back = (k + 1) * 0.0085 + 0.006;
        bt.pathFn(p - back, c); bt.pathFn(p - back + 0.004, b);
        const tx = b.x - c.x, tz = b.z - c.z, l = Math.hypot(tx, tz) || 1;
        const sd = (k & 1 ? 1 : -1) * (0.3 + k * 0.11);
        const s = 0.55 * (1 - k / 16);
        wake.setMatrixAt(i * 16 + k, composeM(c.x - (tz / l) * sd, 0.76, c.z + (tx / l) * sd, Math.atan2(tx, tz), 0, 0, s, 0.12, s * 2.1));
      }
    });
    wake.instanceMatrix.needsUpdate = true;
  });
}

// ───────────────────────── airship, aircraft ─────────────────────────
function buildAircraft() {
  const white = gloss('#f9f7f2', 0.02), white2 = gloss('#e8e8ee', 0.02), gold = metal('#f4bd55'), warm = glow('#ffd488', 2.2), glassC = gloss('#4a9ccc'), cyan = glow('#6ff0ff', 2.8), dk = col('#5b6378');
  const m = new VModel();
  const HL = 22, R = 7.6;
  for (let x = -HL; x < HL; x++) {
    const u = (x + 0.5) / HL;
    const rr = R * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(u), 2.3)), 0.62);
    for (let y = -9; y < 9; y++) for (let z = -9; z < 9; z++) {
      const d = Math.hypot((y + 0.5) * 1.06, z + 0.5);
      if (d > rr || d < rr - 2.2) continue;
      const ang = Math.atan2(y + 0.5, z + 0.5);
      let c = white;
      if (Math.abs(Math.sin(ang * 4)) < 0.14) c = white2;
      if (Math.abs(y + 0.5) < 1 && Math.abs(u) < 0.86) c = gold;
      if (Math.abs(x + 12) < 1 || Math.abs(x - 11) < 1) c = gold;
      m.set(x, y, z, c);
    }
  }
  for (let a = 0; a < 9; a++) {
    const h = 9 - a;
    m.box(-HL - 1 + a, 2, -1, -HL + a, 4 + h, 1, a < 2 ? gold : white);
    m.box(-HL - 1 + a, -3 - h, -1, -HL + a, -2, 1, a < 2 ? gold : white);
    m.box(-HL - 1 + a, -1, 2, -HL + a, 1, 4 + h, a < 2 ? gold : white);
    m.box(-HL - 1 + a, -1, -4 - h, -HL + a, 1, -2, a < 2 ? gold : white);
  }
  m.box(-8, -11, -3, 9, -7, 3, (x, y, z) => (y === -9 ? ((x + 30) % 3 === 0 ? white : warm) : white));
  m.box(-8, -12, -2, 9, -11, 2, gold);
  const cargo = ['#ff7a45', '#37b7e0', '#8ccf45', '#ffcb3d'];
  cargo.forEach((c, i) => {
    const x = -13 + i * 7.4;
    m.box(x, -17, -3, x + 6, -13, 3, (a) => (a % 2 ? col(c) : col(c, { j: 0.15 })));
    m.box(x + 2, -13, -1, x + 3, -9, 0, dk);
  });
  m.set(HL - 1, 0, 0, cyan);
  const ship = new THREE.Group(); SCENE.add(ship);
  const S = 0.9;
  modelMesh(m, S, { parent: ship });
  const props = [];
  for (const z of [-6.5, 6.5]) {
    const g = new THREE.Group(); g.position.set(-9 * S, -10 * S, z * S); ship.add(g);
    const b = new VModel(); b.box(0, -5, -1, 1, 5, 1, dk); b.box(0, -1, -5, 1, 1, 5, dk);
    modelMesh(b, 0.5, { parent: g });
    props.push(g);
    const nac = new VModel(); nac.box(0, -2, -2, 6, 2, 2, white); modelMesh(nac, 0.6, { parent: ship, origin: [-8.8 * S, -10 * S, z * S] });
  }
  animate((t, p) => {
    ship.position.set(-116 + 20 * Math.sin(TAU * p + 0.4), 99 + 1.6 * Math.sin(TAU * p * 2), -52 + 8 * Math.cos(TAU * p + 0.4));
    ship.rotation.set(0.025 * Math.sin(TAU * p * 2), 0.14 * Math.cos(TAU * p + 0.4) - 0.12, 0.012 * Math.sin(TAU * p * 3));
    for (const pr of props) pr.rotation.x = p * TAU * 40;
  });

  // personal aircraft
  const flyer = (accent) => {
    const f = new VModel();
    f.ellipsoid(0, 0, 0, 2.8, 2.4, 7, white);
    f.ellipsoid(0, 1.2, 2.6, 2.0, 1.8, 2.8, glassC);
    f.box(-11, 0, -1, 11, 1, 1, white); f.box(-12, 0, -2, -9, 2, 2, col(accent)); f.box(9, 0, -2, 12, 2, 2, col(accent));
    f.box(-4, 0, -8, 4, 1, -6, col(accent)); f.box(0, 0, -8, 1, 4, -6, col(accent));
    f.set(-11, -1, 0, cyan); f.set(10, -1, 0, cyan); f.set(0, 0, -8, glow('#ffb060', 4));
    return f;
  };
  const flights = [
    [30, 62, 30, 92, 34, 0.1, 1, '#ff6b4a'], [-70, 78, -10, 60, 40, 0.6, -1, '#37b9e8'],
    [120, 92, -30, 44, 30, 0.35, 1, '#ffc62e'], [-150, 36, 60, 34, 22, 0.8, -1, '#9d6cf0'],
  ];
  for (const [cx, cy, cz, rx, rz, ph, dir, ac] of flights) {
    const g = new THREE.Group(); SCENE.add(g);
    modelMesh(flyer(ac), 0.36, { parent: g });
    const trail = new Ribbon(24, '#dff6ff', 0.55);
    const pts = Array.from({ length: 24 }, () => v3());
    const at = (p, out) => { const a = TAU * (dir * p + ph); return out.set(cx + Math.cos(a) * rx, cy + 4 * Math.sin(a * 2), cz + Math.sin(a) * rz); };
    const q = v3();
    animate((t, p) => {
      at(p, g.position); at(p + 0.004, q);
      g.lookAt(q);
      g.rotateZ(-0.35 * dir);
      for (let k = 0; k < 24; k++) at(p - 0.003 - k * 0.0028, pts[k]);
      trail.update(pts, (u) => 0.7 - u * 0.45, (u) => (1 - u) * 0.7);
    });
  }
}

// ───────────────────────── morphing drone swarm ─────────────────────────
function buildSwarm() {
  const N = 420;
  const heart = [], spiral = [], ring = [];
  for (let i = 0; i < N; i++) {
    if (i < N * 0.68) {
      const a = (i / (N * 0.68)) * TAU;
      heart.push([16 * Math.sin(a) ** 3, 13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a) + 2, 0]);
    } else {
      const a = ((i - N * 0.68) / (N * 0.32)) * TAU;
      heart.push([16 * Math.sin(a) ** 3 * 0.62, (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) * 0.62 + 1.4, 0]);
    }
    const arm = i % 3, k = Math.floor(i / 3) / (N / 3);
    const sa = arm * (TAU / 3) + k * 6.6, sr = 1.2 + k * 17.5;
    spiral.push([Math.cos(sa) * sr, Math.sin(sa) * sr, 0]);
    const outer = i < N * 0.62;
    const ra = outer ? (i / (N * 0.62)) * TAU : ((i - N * 0.62) / (N * 0.38)) * TAU;
    ring.push([Math.cos(ra) * (outer ? 17 : 11), Math.sin(ra) * (outer ? 17 : 11), 0]);
  }
  const shapes = [heart, spiral, ring];
  const colors = [new THREE.Color('#ff4f9a'), new THREE.Color('#46e4ff'), new THREE.Color('#ffc23a')];
  const im = instancedCubes(N, 0.72, GLOWMAT_I, {});
  const center = v3(100, 104, -34);
  const seg = LOOP / 3;
  const tmp = new THREE.Color();
  animate((t, p) => {
    const s = mod(t + 1.4, LOOP) / seg;
    const k = Math.floor(s) % 3, f = s - Math.floor(s);
    const mix = smooth(0.62, 1.0, f);
    const yaw = CAM.az * 0.9 + 0.12 * Math.sin(TAU * p);
    const cy = Math.cos(yaw), sy = Math.sin(yaw);
    for (let i = 0; i < N; i++) {
      const stagger = sat(mix * 1.45 - hash2(i, 4) * 0.45);
      const e = ease(stagger);
      const a = shapes[k][i], b = shapes[(k + 1) % 3][i];
      let x = lerp(a[0], b[0], e), y = lerp(a[1], b[1], e), z = lerp(a[2], b[2], e);
      const burst = Math.sin(e * Math.PI);
      x += (hash2(i, 11) - 0.5) * burst * 9; y += (hash2(i, 12) - 0.5) * burst * 9; z += (hash2(i, 13) - 0.5) * burst * 16;
      y += Math.sin(TAU * (p * 6 + i * 0.013)) * 0.25;
      im.setMatrixAt(i, composeM(center.x + x * cy + z * sy, center.y + y, center.z - x * sy + z * cy, yaw));
      tmp.copy(colors[k]).lerp(colors[(k + 1) % 3], e).multiplyScalar(2.0 + 0.8 * Math.sin(TAU * (p * 12 + hash2(i, 9))));
      im.setColorAt(i, tmp);
    }
    im.instanceMatrix.needsUpdate = true;
    im.instanceColor.needsUpdate = true;
  });
}

// ───────────────────────── cloud gardens and small voxel clouds ─────────────────────────
function buildCloudGardens() {
  const r = mulberry32(42);
  const spots = [[-80, 118, -62, 1.0], [196, 56, -30, 0.95], [150, -50, 100, 0.8]];
  const balloon = gloss('#ffffff', 0.015), balloon2 = gloss('#fff2e6', 0.015), gold = metal('#f1bb52'), rope = col('#cfc2ac');
  const soil = col('#8a5a3c'), rock = col('#b98a62'), grass = col('#66c444'), wood = col('#8a5a38');
  spots.forEach(([x, y, z, s], idx) => {
    const g = new THREE.Group(); g.position.set(x, y, z); g.scale.setScalar(s); SCENE.add(g);
    const disc = new VModel();
    for (let a = -12; a < 12; a++) for (let c = -12; c < 12; c++) {
      const d = Math.hypot(a + 0.5, c + 0.5);
      if (d > 11) continue;
      const depth = Math.round(1 + (1 - d / 11) * 6 + hash2(a, c) * 1.4);
      disc.set(a, 0, c, grass);
      for (let k = 1; k <= depth; k++) disc.set(a, -k, c, k < 2 ? soil : rock);
      if (d > 9.5 && hash2(c, a) < 0.35) for (let k = 1; k < 2 + hash2(a, c) * 7; k++) disc.set(a, -k - depth + 1, c, col('#4fae45'));
    }
    const leaves = LEAFC[[3, 1, 5][idx]];
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU + idx, d = i % 2 ? 6.5 : 4;
      const tx = Math.round(Math.cos(a) * d), tz = Math.round(Math.sin(a) * d), th = 2 + (i % 3);
      disc.box(tx, 1, tz, tx + 1, 1 + th, tz + 1, wood);
      disc.ellipsoid(tx + 0.5, 1.8 + th, tz + 0.5, 2.4, 2.1, 2.4, (a2, b2, c2) => pickC(leaves, a2, b2, c2));
    }
    for (let i = 0; i < 40; i++) { const a = r.range(0, TAU), d = r.range(0, 9.5); disc.set(Math.cos(a) * d, 1, Math.sin(a) * d, col(r.pick(['#ffffff', '#ffd23a', '#ff6f9f', '#b98cff']))); }
    modelMesh(disc, 0.75, { parent: g });
    const bal = new VModel();
    const puffs = [[0, 17, 0, 6.5], [-7.5, 14.5, 1, 4.6], [7.5, 14.5, -1, 4.8], [-2, 15, 6, 3.8], [3, 15.5, -6, 3.8]];
    for (const [px, py, pz, pr] of puffs) bal.ellipsoid(px, py, pz, pr, pr * 1.06, pr, (a, b, c) => (Math.abs(b + 0.5 - py) < 0.8 ? gold : ((Math.floor((Math.atan2(c - pz, a - px) + Math.PI) * 1.9) & 1) ? balloon : balloon2)));
    modelMesh(bal, 1.0, { parent: g });
    for (const [px, py, pz, pr] of puffs) for (const [ax, az] of [[-3, -3], [3, 3]]) {
      const a = v3((px + ax * 2) * 0.35, 0.6, (pz + az * 2) * 0.35), b = v3(px, py - pr, pz);
      const d = v3().subVectors(b, a);
      const cyl = new THREE.Mesh(new THREE.BoxGeometry(0.18, d.length(), 0.18), new THREE.MeshLambertMaterial({ color: 0xd8ccb4 }));
      cyl.position.copy(a).addScaledVector(d, 0.5);
      cyl.quaternion.setFromUnitVectors(v3(0, 1, 0), d.normalize());
      g.add(cyl);
    }
    animate((t, p) => {
      g.position.set(x + 5 * Math.sin(TAU * (p + idx * 0.33)), y + 1.8 * Math.sin(TAU * (p * 2 + idx * 0.2)), z + 3 * Math.cos(TAU * (p + idx * 0.33)));
      g.rotation.y = 0.25 * Math.sin(TAU * (p + idx * 0.5));
    });
  });
}

function buildClouds() {
  const r = mulberry32(1717);
  const spots = [
    // [x, y, z, spread, size]
    [-150, -72, 20, 16, 5.5], [-70, -86, -10, 20, 6.5], [30, -92, 20, 22, 6], [120, -80, -20, 18, 6], [180, -66, 30, 12, 4.5],
    [-236, -44, -60, 18, 6.5], [238, -36, -80, 18, 6.5], [-10, -104, 66, 14, 4.2], [-190, -78, 60, 12, 4], [84, -90, 70, 12, 4],
    [-112, -64, 112, 11, 4.4], [34, -72, 118, 14, 5], [150, -54, 86, 10, 4.2],
    [-260, 18, -150, 24, 8], [262, 10, -170, 26, 9], [-130, 40, -230, 28, 9], [140, 52, -240, 28, 9], [118, -4, -285, 34, 10],
    [-228, 104, -120, 14, 5], [234, 118, -130, 16, 5.5], [-40, -62, -140, 24, 8], [90, -52, -170, 24, 8], [-170, -30, -190, 26, 9],
  ];
  spots.forEach(([x, y, z, spread, size], i) => {
    const c = makeCloud(r, spread, size, 5 + (i % 3), size > 7 ? 2.4 : 1.7);
    c.position.set(x, y, z);
    SCENE.add(c);
    animate((t, p) => {
      c.position.x = x + (5 + (i % 4)) * Math.sin(TAU * (p + i * 0.19));
      c.position.y = y + 1.1 * Math.sin(TAU * (p * 2 + i * 0.31));
    });
  });
}
