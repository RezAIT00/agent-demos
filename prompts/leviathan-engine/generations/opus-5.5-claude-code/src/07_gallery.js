
// ------------------------------------------------------------------------------------------
// The gear gallery behind the hero porthole (macro + pull-back set)
// G frame: origin at porthole centre on the hull, x toward head, y up(ish), z outward normal
// ------------------------------------------------------------------------------------------
const GM = surfaceMatrix(PORT, 0);
const GM_INV = GM.clone().invert();
const G2R = (x, y, z) => V3(x, y, z).applyMatrix4(GM);           // gallery -> rest space
const CH_R = 17, CH_Z0 = -2.6, CH_Z1 = -55;                       // chamber
const LAYERS = []; for (let k = 0; k < 11; k++) LAYERS.push(-6.6 - 4.2 * k);
const HERO_Z = -51.2;
const APERT = 2.7;
const HERO_A = { N: 40, m: 0.06, x: -1.2, y: 0, omega: -0.045 };
const HERO_B = { N: 18, m: 0.06 };

function buildGallery(interiorEnv) {
  const grp = new THREE.Group();
  const set = new GearSet('gal', { envMap: interiorEnv, envI: 1.0 });
  const hero = new GearSet('hero', { envMap: interiorEnv, envI: 1.0 });
  const rng = new RNG(4242);
  const statics = [];
  const shafts = [];
  // --- escapement reservation (layer 4)
  const ESC = { layer: 4, x: 6.8, y: 5.6, s: 0.26 };
  const escBlock = (x, y, r, layer) => layer === ESC.layer && Math.hypot(x - ESC.x, y - ESC.y + 1.5) < r + 5.2;
  const PIST = [];
  // --- ordinary layers
  for (let k = 0; k < LAYERS.length; k++) {
    const z = LAYERS[k];
    const gears = [];
    const mods = [rng.pick([0.05, 0.07]), rng.pick([0.1, 0.12]), rng.pick([0.14, 0.18, 0.22])];
    const roots = [];
    for (let q = 0; q < 5; q++) {
      const a = rng.range(0, 6.28), r = rng.range(APERT + 2.5, CH_R - 4);
      roots.push({ x: r * Math.cos(a), y: r * Math.sin(a), N: rng.pick([32, 40, 48, 56, 64]), m: mods[q % 3], sub: q % 2, omega: rng.range(0.25, 0.8) * rng.sign(), theta0: rng.range(0, 6.28) });
    }
    growGearTrain({ rng, gears, roots, max: 70, attempts: 16, maxKids: 3, teeth: [12, 14, 16, 18, 20, 24, 28, 32, 36, 40, 48], modules: mods, subs: 2, compound: 0.35, clear: 0.06, maxOmega: 3.2,
      inRegion: (x, y, r) => { const d = Math.hypot(x, y); return d - r > APERT && d + r < CH_R - 0.8 && !escBlock(x, y, r, k); } });
    for (const g of gears) {
      const gz = z + g.sub * 0.78;
      set.add({ N: g.N, m: g.m, x: g.x, y: g.y, z: gz, theta0: g.theta0, omega: g.omega, frame: GM, metal: rng.next() < 0.78 ? 0 : (rng.next() < 0.5 ? 1 : 4), dirt: rng.range(0.2, 0.85), seed: rng.next() * 90 });
      shafts.push({ x: g.x, y: g.y, z0: z - 1.3, z1: gz + gearDims(g.N).thick * g.m * 0.5 + 0.12, r: g.m * gearDims(g.N).shaftR * 0.98 });
    }
    // pick crank gears for pistons on layers 2, 5, 8
    if (k === 2 || k === 5 || k === 8) {
      const cands = gears.filter(g => g.N >= 32 && g.sub === 1 && Math.hypot(g.x, g.y) > 6 && Math.hypot(g.x, g.y) < 12);
      for (let q = 0; q < Math.min(2, cands.length); q++) { const g = cands[q * Math.floor(cands.length / 2)]; PIST.push({ g, z: z + 0.78 + gearDims(g.N).thick * g.m * 0.5 }); }
    }
    // mounting plate (clock-movement plate) with lightening holes
    const sh = new THREE.Shape(); const segs = 120;
    for (let i = 0; i < segs; i++) { const a = i / segs * Math.PI * 2; const v = [(CH_R - 0.3) * Math.cos(a), (CH_R - 0.3) * Math.sin(a)]; i ? sh.lineTo(...v) : sh.moveTo(...v); }
    sh.holes.push(circlePath(APERT + 0.5, 48, true));
    const nh = 9;
    for (let i = 0; i < nh; i++) { const a = (i + 0.5 + k * 0.3) / nh * Math.PI * 2; const rr = rng.range(1.2, 2.2); const rc = rng.range(APERT + 2.5, CH_R - 3.0); sh.holes.push(circlePath(rr, 24, true, rc * Math.cos(a), rc * Math.sin(a))); }
    const pg = new THREE.ExtrudeGeometry(sh, { depth: 0.32, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.05, bevelOffset: -0.05, bevelSegments: 1, curveSegments: 24 });
    pg.translate(0, 0, z - 1.5); pg.applyMatrix4(GM);
    statics.push(tagged(pg, k % 3 === 0 ? 0 : 2, 0.4, 30 * DEG));
    // pillars between plates
    for (let i = 0; i < 6; i++) {
      const a = (i + 0.5) / 6 * Math.PI * 2 + k * 0.2;
      const p = new THREE.CylinderGeometry(0.22, 0.22, 4.2, 10); p.rotateX(Math.PI / 2); p.translate((CH_R - 1.2) * Math.cos(a), (CH_R - 1.2) * Math.sin(a), z - 1.5 - 2.1); p.applyMatrix4(GM);
      statics.push(tagged(p, 3, 0.2));
    }
  }
  // --- hero layer (back wall) with the hero gears
  {
    const gears = [];
    const A = { x: HERO_A.x, y: HERO_A.y, N: HERO_A.N, m: HERO_A.m, sub: 0, omega: HERO_A.omega, theta0: 0.0 };
    const phiB = 0;
    const B = { x: A.x + A.m * (A.N + HERO_B.N) / 2, y: 0, N: HERO_B.N, m: A.m, sub: 0, parent: A };
    B.omega = -A.omega * A.N / B.N;
    B.theta0 = phiB + Math.PI - Math.PI / B.N + (phiB - A.theta0) * A.N / B.N;
    gears.push(A, B);
    const roots = [];
    for (let q = 0; q < 6; q++) { const a = q / 6 * 6.28 + 0.4, r = rng.range(5, 12); roots.push({ x: r * Math.cos(a), y: r * Math.sin(a), N: rng.pick([40, 48, 64]), m: rng.pick([0.1, 0.14, 0.2]), sub: q % 2, omega: rng.range(0.15, 0.5) * rng.sign(), theta0: rng.range(0, 6.28) }); }
    growGearTrain({ rng, gears, roots, queue: [B, A], forceRoots: false, max: 80, attempts: 14, maxKids: 3, teeth: [12, 16, 20, 24, 28, 32, 40, 48], modules: [0.06, 0.1, 0.14], subs: 2, compound: 0.3, clear: 0.05, maxOmega: 2.5,
      inRegion: (x, y, r) => Math.hypot(x, y) + r < CH_R - 0.8 });
    // hero pair gets high-res geometry
    hero.add({ N: A.N, m: A.m, x: A.x, y: A.y, z: HERO_Z, theta0: A.theta0, omega: A.omega, frame: GM, q: 'hero', metal: 0, dirt: 0.55, seed: 3.0 });
    hero.add({ N: B.N, m: B.m, x: B.x, y: B.y, z: HERO_Z, theta0: B.theta0, omega: B.omega, frame: GM, q: 'hero', metal: 1, dirt: 0.45, seed: 7.0 });
    for (const g of gears) {
      if (g === A || g === B) continue;
      const gz = HERO_Z + g.sub * 0.62 * (g.m > 0.07 ? 1 : 0);
      set.add({ N: g.N, m: g.m, x: g.x, y: g.y, z: gz, theta0: g.theta0, omega: g.omega, frame: GM, metal: rng.next() < 0.7 ? 0 : 1, dirt: rng.range(0.3, 0.8), seed: rng.next() * 90 });
      shafts.push({ x: g.x, y: g.y, z0: HERO_Z - 1.6, z1: gz + gearDims(g.N).thick * g.m * 0.5 + 0.1, r: g.m * gearDims(g.N).shaftR * 0.98 });
    }
    for (const g of [A, B]) shafts.push({ x: g.x, y: g.y, z0: HERO_Z - 1.6, z1: HERO_Z + 0.16, r: g.m * gearDims(g.N).shaftR * 0.98 });
  }
  set.build(); hero.build();
  grp.add(set.group, hero.group);
  // --- shafts (instanced steel arbors)
  {
    const geo = finishGeo([new THREE.CylinderGeometry(1, 1, 1, 12, 1)], 50 * DEG);
    const mesh = deformedMesh(geo, Object.assign({ key: 'shaft' }, STRUCT_INST), shafts.length);
    const ai = new Float32Array(shafts.length * 4);
    const m = new THREE.Matrix4(), r = new THREE.Matrix4().makeRotationX(Math.PI / 2);
    shafts.forEach((s, i) => {
      const len = Math.max(0.05, s.z1 - s.z0);
      m.copy(GM).multiply(new THREE.Matrix4().makeTranslation(s.x, s.y, (s.z0 + s.z1) / 2)).multiply(r).multiply(new THREE.Matrix4().makeScale(s.r, len, s.r));
      mesh.setMatrixAt(i, m); ai.set([0, i, 3, 0.2], i * 4);
    });
    mesh.geometry.setAttribute('aInst', new THREE.InstancedBufferAttribute(ai, 4));
    mesh.material.envMap = interiorEnv;
    grp.add(mesh);
  }
  // --- chamber shell: walls, back wall, front ring, rib rings, lamps
  {
    const wall = new THREE.CylinderGeometry(CH_R, CH_R, CH_Z0 - CH_Z1, 96, 24, true); wall.rotateX(Math.PI / 2); wall.translate(0, 0, (CH_Z0 + CH_Z1) / 2); wall.applyMatrix4(GM);
    statics.push(tagged(wall, 2, 0.5));
    const back = new THREE.CircleGeometry(CH_R, 96); back.translate(0, 0, CH_Z1); back.applyMatrix4(GM); statics.push(tagged(back, 2, 0.6));
    const front = new THREE.RingGeometry(8.0, CH_R, 96, 1); front.rotateY(Math.PI); front.translate(0, 0, CH_Z0); front.applyMatrix4(GM); statics.push(tagged(front, 4, 0.5));
    for (let i = 0; i < 13; i++) {
      const tz = CH_Z0 - 1.5 - i * 4.2;
      const tor = new THREE.TorusGeometry(CH_R - 0.25, 0.32, 8, 96); tor.translate(0, 0, tz); tor.applyMatrix4(GM); statics.push(tagged(tor, 0, 0.6));
    }
    for (let i = 0; i < 48; i++) {
      const a = i / 48 * Math.PI * 2;
      const st = new THREE.BoxGeometry(0.4, 0.5, CH_Z0 - CH_Z1); st.translate((CH_R - 0.25) * Math.cos(a), (CH_R - 0.25) * Math.sin(a), (CH_Z0 + CH_Z1) / 2);
      st.applyMatrix4(new THREE.Matrix4().copy(GM)); statics.push(tagged(st, 4, 0.5));
    }
  }
  // --- hero porthole: frame, flange, mullions (glass separately)
  {
    const prof = [[3.2, -1.2], [3.35, 0.9], [3.9, 1.25], [6.1, 1.1], [7.5, 1.25], [8.2, 0.7], [11.6, 0.1], [11.9, -0.7]].map(([r, z]) => new THREE.Vector2(r, z));
    const fl = new THREE.LatheGeometry(prof, 128); fl.rotateX(Math.PI / 2); fl.applyMatrix4(GM);
    statics.push(tagged(fl, 0, 0.55, 35 * DEG));
    for (let i = 0; i < 32; i++) { const a = i / 32 * Math.PI * 2; const b = hexBolt(0.22, 0.4); b.translate(7.0 * Math.cos(a), 7.0 * Math.sin(a), 1.35); b.applyMatrix4(GM); statics.push(tagged(b, 4, 0.5)); }
    for (let i = 0; i < 40; i++) { const a = (i + 0.5) / 40 * Math.PI * 2; const b = new THREE.SphereGeometry(0.2, 8, 4, 0, 6.29, 0, Math.PI / 2); b.rotateX(Math.PI / 2); b.translate(10.2 * Math.cos(a), 10.2 * Math.sin(a), 0.42); b.applyMatrix4(GM); statics.push(tagged(b, 1, 0.6)); }
    for (let i = 0; i < 12; i++) {
      const a = i / 12 * Math.PI * 2;
      const mu = new THREE.BoxGeometry(2.9, 0.2, 0.35); mu.translate(4.7, 0, 0.6); mu.rotateZ(a); mu.applyMatrix4(GM); statics.push(tagged(mu, 0, 0.4));
    }
    const ring2 = new THREE.TorusGeometry(4.6, 0.12, 6, 96); ring2.translate(0, 0, 0.62); ring2.applyMatrix4(GM); statics.push(tagged(ring2, 0, 0.3));
  }
  // --- escapement
  const esc = {};
  {
    const L = LAYERS[ESC.layer];
    const ew = escapeWheelGeometry(30), an = anchorGeometry();
    addAttr(ew, 'aM', 2, [0, 0.4]); addAttr(an, 'aM', 2, [3, 0.2]);
    esc.wheel = deformedMesh(ew, Object.assign({ key: 'escw' }, STRUCT_STATIC));
    esc.anchor = deformedMesh(an, Object.assign({ key: 'esca' }, STRUCT_STATIC));
    esc.wheel.material.envMap = interiorEnv; esc.anchor.material.envMap = interiorEnv;
    esc.wheel.matrixAutoUpdate = false; esc.anchor.matrixAutoUpdate = false;
    esc.wc = new THREE.Matrix4().copy(GM).multiply(new THREE.Matrix4().makeTranslation(ESC.x, ESC.y - 9.16 * ESC.s, L + 0.3)).multiply(new THREE.Matrix4().makeScale(ESC.s, ESC.s, ESC.s));
    esc.ac = new THREE.Matrix4().copy(GM).multiply(new THREE.Matrix4().makeTranslation(ESC.x, ESC.y, L + 0.65)).multiply(new THREE.Matrix4().makeScale(ESC.s, ESC.s, ESC.s));
    grp.add(esc.wheel, esc.anchor);
  }
  // --- pistons (slider-crank)
  const pist = [];
  {
    const cyl = finishGeo([new THREE.LatheGeometry([[0.0, -1], [1.0, -1], [1.0, -0.86], [0.86, -0.82], [0.86, 0.82], [1.0, 0.86], [1.0, 1.0], [0.0, 1.0]].map(([r, y]) => new THREE.Vector2(r, y)), 20)], 40 * DEG);
    const rod = finishGeo([new THREE.CylinderGeometry(1, 1, 1, 10)], 50 * DEG);
    const n = PIST.length;
    const mk = (g, k) => { const m = deformedMesh(g.clone(), Object.assign({ key: k }, STRUCT_INST), n * 2); const ai = new Float32Array(n * 2 * 4); for (let i = 0; i < n * 2; i++) ai.set([0, i, i % 2 ? 3 : 1, 0.5], i * 4); m.geometry.setAttribute('aInst', new THREE.InstancedBufferAttribute(ai, 4)); m.material.envMap = interiorEnv; grp.add(m); return m; };
    pist.cyl = mk(cyl, 'pcyl'); pist.rod = mk(rod, 'prod');
    pist.list = PIST;
  }
  grp.add(deformedMesh(BGU.mergeGeometries(statics, false), Object.assign({ key: 'galstatic', props: { side: THREE.DoubleSide } }, STRUCT_STATIC)));
  grp.children[grp.children.length - 1].material.envMap = interiorEnv;
  // stained-glass rose window of the hero porthole (transmission + coloured emission)
  const rg = new THREE.RingGeometry(3.35, 6.1, 96, 4); rg.translate(0, 0, 0.55);
  const rose = deformedMesh(rg, { key: 'rose', vtxHead: '', vary: 'vInst = vec4(2.2, 0.37, 0.0, 0.0);', fragHead: 'uniform float uGlassScale;', uniforms: { uGlassScale: { value: 1.15 } }, surf: SURF_GLASS, castShadow: false,
    props: { metalness: 1, roughness: 1, transmission: 0.85, thickness: 0.3, ior: 1.5, side: THREE.DoubleSide, clearcoat: 1, clearcoatRoughness: 0.05 } });
  rose.matrixAutoUpdate = false; rose.matrix.copy(GM);
  return { grp, set, hero, esc, pist, rose };
}
function updateGallery(gal, t) {
  gal.set.update(t); gal.hero.update(t);
  // escapement: anchor rocks, escape wheel advances one half tooth per beat
  const beat = 0.5; // seconds per beat
  const ph = t / beat;
  const k = Math.floor(ph), f = ph - k;
  const snap = smooth(0.0, 0.14, f);
  const dir = (k % 2 === 0) ? 1 : -1;
  const anchorA = 0.10 * dir * (2 * smooth(0, 0.5, f) - 1) * -1 + 0.0;
  const wheelA = -(2 * Math.PI / 30) * 0.5 * (k + snap);
  gal.esc.wheel.matrix.copy(gal.esc.wc).multiply(new THREE.Matrix4().makeRotationZ(wheelA));
  gal.esc.anchor.matrix.copy(gal.esc.ac).multiply(new THREE.Matrix4().makeRotationZ(0.11 * Math.sin(Math.PI * ph) ));
  // pistons
  const m = new THREE.Matrix4();
  gal.pist.list.forEach((p, i) => {
    const g = p.g;
    const th = g.theta0 + g.omega * t;
    const rc = g.m * g.N * 0.5 * 0.5;
    const L = rc * 3.0;
    const dirA = Math.atan2(g.y, g.x);
    const d = V3(Math.cos(dirA), Math.sin(dirA), 0);
    const pin = V3(g.x + rc * Math.cos(th), g.y + rc * Math.sin(th), p.z + 0.25);
    const rel = th - dirA;
    const xp = rc * Math.cos(rel) + Math.sqrt(L * L - rc * rc * Math.sin(rel) ** 2);
    const head = V3(g.x, g.y, p.z + 0.25).addScaledVector(d, xp);
    // connecting rod from pin to head
    const mid = pin.clone().add(head).multiplyScalar(0.5), dv = head.clone().sub(pin), len = dv.length();
    const q = new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), dv.normalize());
    m.copy(GM).multiply(new THREE.Matrix4().compose(mid, q, V3(rc * 0.12, len, rc * 0.12)));
    gal.pist.rod.setMatrixAt(i * 2, m);
    // piston rod continuing into the cylinder
    const cylC = V3(g.x, g.y, p.z + 0.25).addScaledVector(d, L + rc * 1.9);
    const q2 = new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), d);
    const rodMid = head.clone().add(cylC).multiplyScalar(0.5);
    m.copy(GM).multiply(new THREE.Matrix4().compose(rodMid, q2, V3(rc * 0.09, head.distanceTo(cylC) + 0.01, rc * 0.09)));
    gal.pist.rod.setMatrixAt(i * 2 + 1, m);
    m.copy(GM).multiply(new THREE.Matrix4().compose(cylC, q2, V3(rc * 0.42, rc * 1.25, rc * 0.42)));
    gal.pist.cyl.setMatrixAt(i * 2, m);
    m.copy(GM).multiply(new THREE.Matrix4().compose(head, q2, V3(rc * 0.25, rc * 0.25, rc * 0.25)));
    gal.pist.cyl.setMatrixAt(i * 2 + 1, m);
  });
  gal.pist.rod.instanceMatrix.needsUpdate = true; gal.pist.cyl.instanceMatrix.needsUpdate = true;
}
