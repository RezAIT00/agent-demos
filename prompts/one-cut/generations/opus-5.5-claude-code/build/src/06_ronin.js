// ============================================================================
// The ronin. A code-built skeleton (pelvis -> spine -> chest -> neck -> head,
// two-bone IK for arms and legs), posed from keyframes. The katana is always
// either in the saya (sliding along its axis) or locked to the right hand grip.
// Local frame: he faces +z, his left is +x, his right is -x.
// ============================================================================
const BL = { thigh: .46, shin: .45, upper: .31, fore: .28, spine: .42, blade: .74, tsukaGrip: .085 };

function ik2(root, target, l1, l2, pole) {
  const d = target.clone().sub(root);
  let dist = d.length();
  const dir = d.clone().normalize();
  dist = clamp(dist, Math.abs(l1 - l2) + 1e-3, l1 + l2 - 1e-3);
  const cosA = clamp((l1 * l1 + dist * dist - l2 * l2) / (2 * l1 * dist), -1, 1);
  const a = Math.acos(cosA);
  const pv = pole.clone().sub(dir.clone().multiplyScalar(pole.dot(dir))).normalize();
  const mid = root.clone().add(dir.clone().multiplyScalar(Math.cos(a) * l1)).add(pv.multiplyScalar(Math.sin(a) * l1));
  const end = root.clone().add(dir.clone().multiplyScalar(dist));
  return { mid, end };
}
const frameFromXY = (o, y, xHint) => {          // orthonormal frame: Y given, X close to hint
  const Y = y.clone().normalize();
  const X = xHint.clone().sub(Y.clone().multiplyScalar(xHint.dot(Y))).normalize();
  const Z = X.clone().cross(Y);
  return new THREE.Matrix4().makeBasis(X, Y, Z).setPosition(o);
};
const eulerQ = (x, y, z) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z, 'YXZ'));

// ---------------------------------------------------------------- key poses
const POSES = {
  stand: { pel: [0, .93, 0], pyaw: 0, ppitch: .04, proll: 0, bend: .07, twist: 0, side: 0, hp: .10, hy: 0, hr: 0,
    fR: [-.21, -.02, .1], fL: [.23, -.01, -.1], hR: [-.31, .84, .1], grip: 0, out: 0, sayaPull: 0, fling: [0, 0, 0] },
  grip: { pel: [0, .89, .01], pyaw: -.05, ppitch: .06, proll: 0, bend: .13, twist: -.06, side: 0, hp: .06, hy: 0, hr: 0,
    fR: [-.23, -.02, .14], fL: [.23, -.01, -.12], hR: null, grip: 1, out: .055, sayaPull: 0, fling: [0, 0, 0] },
  coil: { pel: [0, .84, .03], pyaw: -.1, ppitch: .1, proll: 0, bend: .2, twist: -.1, side: 0, hp: .02, hy: .05, hr: 0,
    fR: [-.26, -.02, .2], fL: [.25, -.01, -.16], hR: null, grip: 1, out: .07, sayaPull: 0, fling: [0, 0, 0] },
  follow: { pel: [-.06, .6, .16], pyaw: -.42, ppitch: .22, proll: .05, bend: .32, twist: -.12, side: .08, hp: -.08, hy: .38, hr: .05,
    fR: [-.38, -.02, .58], fL: [.32, -.01, -.48], hR: null, grip: 2, out: 1, sayaPull: 1, fling: [-.55, .33, -.25] },
  rise: { pel: [0, .87, .02], pyaw: -.08, ppitch: .06, proll: 0, bend: .1, twist: -.05, side: 0, hp: .06, hy: 0, hr: 0,
    fR: [-.24, -.02, .16], fL: [.24, -.01, -.12], hR: null, grip: 3, out: 1, sayaPull: .2, fling: [-.1, 0, 0] },
  final: { pel: [0, .91, 0], pyaw: -.03, ppitch: .05, proll: 0, bend: .08, twist: -.03, side: 0, hp: .08, hy: 0, hr: 0,
    fR: [-.22, -.02, .12], fL: [.23, -.01, -.1], hR: null, grip: 1, out: 0, sayaPull: 0, fling: [0, 0, 0] },
  mid: { pel: [-.04, .72, .12], pyaw: -.22, ppitch: .18, proll: 0, bend: .28, twist: .1, side: 0, hp: .04, hy: .15, hr: 0,
    fR: [-.32, -.02, .45], fL: [.27, -.01, -.36], hR: null, grip: 2, out: 1, sayaPull: .7, fling: [.25, .05, -.2] },
};
// sword frames when held (tsuba centre, blade direction, edge direction) in world space
const SWORD_HELD = {
  mid: { o: [-.08, .98, .62], dir: [-.85, .06, .52], edge: [-.3, .2, .9] },
  follow: { o: [-.60, .80, .36], dir: [-.97, .16, .1], edge: [.16, .98, 0] },
};
const lerp3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
function mixPose(A, Bp, t) {
  const o = {};
  for (const k in A) {
    const a = A[k], b = Bp[k];
    if (Array.isArray(a) && Array.isArray(b)) o[k] = lerp3(a, b, t);
    else if (typeof a === 'number' && typeof b === 'number') o[k] = lerp(a, b, t);
    else o[k] = t < .5 ? a : b;
  }
  return o;
}

// pose timeline (t = drawing time)
function poseAt(t) {
  let p;
  if (t < B.tension) p = { ...POSES.stand };
  else if (t < 3.1) { const k = easeInOut3(inv(B.tension, 3.1, t)); p = mixPose(POSES.stand, POSES.grip, k); p.hRk = k; p.grip = 1; p.out = lerp(0, .055, sstep(2.88, 2.96, t)); }
  else if (t < B.cut) { const k = easeInOut(inv(3.1, B.cut, t)); p = mixPose(POSES.grip, POSES.coil, k); p.grip = 1; p.out = lerp(.055, .075, k); p.tremble = sstep(3.3, 4, t); }
  else if (t < 4.17) { p = { ...POSES.mid }; p.held = SWORD_HELD.mid; }
  else if (t < B.sheathe) {
    const k = easeOut3(inv(4.17, 5.8, t));
    p = { ...POSES.follow }; p.held = SWORD_HELD.follow;
    p.pel = [p.pel[0], p.pel[1] - .025 * k, p.pel[2]];
    p.fling = lerp3([-.75, .42, -.35], POSES.follow.fling, k);
    p.settle = k;
  } else if (t < 6.95) {
    const k = easeInOut3(inv(B.sheathe, 6.95, t));
    p = mixPose(POSES.follow, POSES.rise, k); p.held = 'blend'; p.blendK = k; p.grip = 3;
  } else if (t < B.click) {
    p = mixPose(POSES.rise, POSES.final, sstep(6.95, B.click, t)); p.grip = 3;
    // slow slide home, then the last few centimetres snap shut
    if (t < 7.33) p.out = lerp(1, .13, easeInOut(inv(6.95, 7.33, t)));
    else p.out = lerp(.13, 0, easeIn2(inv(7.33, B.click, t)));
    p.sayaPull = lerp(.2, 0, sstep(6.95, B.click, t));
  } else { p = { ...POSES.final }; p.grip = 1; }
  return p;
}

// ---------------------------------------------------------------- rig solve
function solveRig(p) {
  const r = {};
  const pel = V3(...p.pel);
  const qP = eulerQ(p.ppitch, p.pyaw, p.proll);
  const mP = new THREE.Matrix4().compose(pel, qP, V3(1, 1, 1));
  const qC = qP.clone().multiply(eulerQ(p.bend, p.twist, p.side));
  const chestBase = pel.clone().add(V3(0, .07, 0).applyQuaternion(qP));
  const neck = chestBase.clone().add(V3(0, BL.spine, 0).applyQuaternion(qC));
  const qH = qC.clone().multiply(eulerQ(p.hp, p.hy, p.hr));
  const head = neck.clone().add(V3(0, .1, .015).applyQuaternion(qC)).add(V3(0, .05, 0).applyQuaternion(qH));
  if (p.tremble) head.x += Math.sin(p._t * 90) * .002 * p.tremble;
  r.pel = pel; r.qP = qP; r.qC = qC; r.qH = qH; r.chestBase = chestBase; r.neck = neck; r.head = head;
  r.mChest = new THREE.Matrix4().compose(neck, qC, V3(1, 1, 1));
  r.mHead = new THREE.Matrix4().compose(head, qH, V3(1, 1, 1));
  r.mPel = mP;
  // shoulders / hips
  r.shR = neck.clone().add(V3(-.2, -.07, -.01).applyQuaternion(qC));
  r.shL = neck.clone().add(V3(.2, -.07, -.01).applyQuaternion(qC));
  r.hipR = pel.clone().add(V3(-.11, -.05, 0).applyQuaternion(qP));
  r.hipL = pel.clone().add(V3(.11, -.05, 0).applyQuaternion(qP));
  // legs (feet planted)
  const ankR = V3(p.fR[0], .085, p.fR[2]), ankL = V3(p.fL[0], .085, p.fL[2]);
  const poleR = V3(-.2, 0, 1).applyQuaternion(qP), poleL = V3(.2, 0, 1).applyQuaternion(qP);
  const lr = ik2(r.hipR, ankR, BL.thigh, BL.shin, poleR), ll = ik2(r.hipL, ankL, BL.thigh, BL.shin, poleL);
  r.kneeR = lr.mid; r.ankR = lr.end; r.kneeL = ll.mid; r.ankL = ll.end;
  // saya: thrust through the obi at the left hip, mouth forward
  const sayaDirLocal = V3(.55, -.28, -.79).lerp(V3(.32, -.1, -.94), p.sayaPull).normalize();
  const mouthLocal = V3(.13, .07, .13).lerp(V3(.16, .05, -.02), p.sayaPull);
  const mouth = pel.clone().add(mouthLocal.applyQuaternion(qP));
  const sayaDir = sayaDirLocal.applyQuaternion(qP);
  r.mSaya = frameFromXY(mouth, sayaDir, V3(0, 1, .2));
  r.mouth = mouth; r.sayaDir = sayaDir;
  // sword
  const inSaya = (out) => {
    const o = mouth.clone().sub(sayaDir.clone().multiplyScalar(out * BL.blade));
    const m = r.mSaya.clone(); m.setPosition(o); return m;
  };
  if (p.held && p.held !== 'blend') {
    const h = p.held;
    r.mSword = frameFromXY(V3(...h.o), V3(...h.dir), V3(...h.edge));
  } else if (p.held === 'blend') {
    // from the held follow-through frame to "tip at the koiguchi" (out = 1, aligned with the saya)
    const A = frameFromXY(V3(...SWORD_HELD.follow.o), V3(...SWORD_HELD.follow.dir), V3(...SWORD_HELD.follow.edge));
    const Bm = inSaya(1);
    const pa = new THREE.Vector3(), qa = new THREE.Quaternion(), sa = new THREE.Vector3();
    const pb = new THREE.Vector3(), qb = new THREE.Quaternion(), sb = new THREE.Vector3();
    A.decompose(pa, qa, sa); Bm.decompose(pb, qb, sb);
    const k = p.blendK;
    // arc the hilt up and around so the blade doesn't pass through the body
    const pm = pa.clone().lerp(pb, k).add(V3(0, Math.sin(Math.PI * k) * .18, Math.sin(Math.PI * k) * .22));
    r.mSword = new THREE.Matrix4().compose(pm, qa.slerp(qb, easeInOut(k)), V3(1, 1, 1));
  } else {
    r.mSword = inSaya(p.out);
  }
  const sw = r.mSword.elements;
  r.swordO = V3(sw[12], sw[13], sw[14]); r.swordY = V3(sw[4], sw[5], sw[6]); r.swordX = V3(sw[0], sw[1], sw[2]);
  r.tip = r.swordO.clone().add(r.swordY.clone().multiplyScalar(BL.blade));
  // hands
  const grip = r.swordO.clone().sub(r.swordY.clone().multiplyScalar(BL.tsukaGrip));
  let hR = grip;
  if (!p.grip && p.hR) hR = V3(...p.hR);
  if (p.hRk != null && p.hRk < 1) hR = V3(...POSES.stand.hR).lerp(grip, p.hRk);
  const hL = mouth.clone().add(sayaDir.clone().multiplyScalar(.05)).add(V3(0, .025, 0));
  const poleArmR = V3(-.9, -.6, -.4).applyQuaternion(qC), poleArmL = V3(.9, -.7, -.2).applyQuaternion(qC);
  const ar = ik2(r.shR, hR, BL.upper, BL.fore, poleArmR), al = ik2(r.shL, hL, BL.upper, BL.fore, poleArmL);
  r.elbR = ar.mid; r.wrR = ar.end; r.elbL = al.mid; r.wrL = al.end;
  r.grip = grip;
  r.eye = V3(-.045, -.005, .095).applyQuaternion(qH).add(head);
  r.fling = V3(...p.fling);
  return r;
}

// ---------------------------------------------------------------- geometry helpers
function partGeo(g, part) {
  const n = g.attributes.position.count;
  g.setAttribute('aPart', new THREE.Float32BufferAttribute(new Float32Array(n).fill(part), 1));
  if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(n * 2), 2));
  return g;
}
function gridGeo(nu, nv, part, closedU) {
  const g = new THREE.BufferGeometry();
  const nvtx = nu * nv;
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(nvtx * 3), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(nvtx * 3), 3));
  const uv = new Float32Array(nvtx * 2);
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { uv[(j * nu + i) * 2] = i / (nu - 1); uv[(j * nu + i) * 2 + 1] = j / (nv - 1); }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  const idx = [];
  for (let j = 0; j < nv - 1; j++) for (let i = 0; i < nu - 1; i++) {
    const a = j * nu + i, b = a + 1, c = a + nu, d = c + 1;
    idx.push(a, c, b, b, c, d);
  }
  g.setIndex(idx);
  partGeo(g, part);
  g.attributes.position.setUsage(THREE.DynamicDrawUsage);
  return g;
}
function swordGeometry() {
  // blade along +y with sori toward -x (mune); edge at +x (uv.x = 1)
  const L = BL.blade, segs = 40, sori = .022;
  const pos = [], uv = [], idx = [];
  const cs = [[1, 0], [.15, .5], [-1, .38], [-1, -.38], [.15, -.5]]; // x across width, z thickness (unit)
  const csu = [1, .55, 0, 0, .55];
  for (let j = 0; j <= segs; j++) {
    const y0 = .035 + (L - .035) * j / segs;
    const t = (y0) / L;
    let w = lerp(.031, .023, t), th = lerp(.0075, .005, t);
    const xc = -sori * t * t;
    // kissaki: the edge curves up to meet the back at the tip
    let ex = 1;
    if (t > .9) { const k = (t - .9) / .1; w *= Math.sqrt(1 - k * k * .98); ex = 1; }
    for (let k = 0; k < cs.length; k++) {
      pos.push(xc + cs[k][0] * w * .5 * ex, y0, cs[k][1] * th);
      uv.push(csu[k], t);
    }
  }
  const nc = cs.length;
  for (let j = 0; j < segs; j++) for (let k = 0; k < nc; k++) {
    const a = j * nc + k, b = j * nc + (k + 1) % nc, c = a + nc, d = b + nc;
    idx.push(a, b, c, b, d, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  return partGeo(g, 3);
}
function sayaGeometry() {
  const L = .78, segs = 30, sori = .022, pos = [], idx = [], nr = 10;
  for (let j = 0; j <= segs; j++) {
    const y = L * j / segs, t = y / BL.blade, xc = -sori * t * t;
    const rx = lerp(.021, .018, j / segs), rz = lerp(.015, .012, j / segs);
    for (let k = 0; k < nr; k++) { const a = TAU * k / nr; pos.push(xc + Math.cos(a) * rx, y, Math.sin(a) * rz); }
  }
  for (let j = 0; j < segs; j++) for (let k = 0; k < nr; k++) {
    const a = j * nr + k, b = j * nr + (k + 1) % nr, c = a + nr, d = b + nr;
    idx.push(a, b, c, b, d, c);
  }
  // end caps
  const c0 = pos.length / 3; pos.push(0, 0, 0); const c1 = pos.length / 3; pos.push(-sori * Math.pow(L / BL.blade, 2), L, 0);
  for (let k = 0; k < nr; k++) { idx.push(c0, (k + 1) % nr, k); idx.push(c1, segs * nr + k, segs * nr + (k + 1) % nr); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  return partGeo(g, 5);
}
function hiltGeometry() {
  const parts = [];
  const tsuka = new THREE.CylinderGeometry(.0155, .017, .25, 8, 1); tsuka.scale(1, 1, .78); tsuka.translate(0, -.012 - .125, 0);
  // uv for wrap pattern
  parts.push(partGeo(tsuka, 7));
  const kashira = new THREE.CylinderGeometry(.018, .017, .02, 8); kashira.scale(1, 1, .8); kashira.translate(0, -.272, 0); parts.push(partGeo(kashira, 0));
  const tsuba = new THREE.CylinderGeometry(.04, .04, .007, 20); tsuba.scale(1.05, 1, .9); tsuba.translate(0, -.006, 0); parts.push(partGeo(tsuba, 0));
  const habaki = new THREE.BoxGeometry(.034, .034, .012); habaki.translate(-.002, .017, 0); parts.push(partGeo(habaki, 0));
  return mergeGeometries(parts.map(g => g.index ? g.toNonIndexed() : g));
}
function hatGeometry() {
  const prof = [];
  const P = [[0, .175], [.03, .168], [.1, .135], [.2, .09], [.3, .05], [.4, .018], [.47, -.004], [.475, -.016], [.44, -.006], [.3, .03], [.16, .07], [.09, .078], [0, .08]];
  P.forEach(q => prof.push(new THREE.Vector2(q[0], q[1])));
  const g = new THREE.LatheGeometry(prof, 64);
  // a few broken straws sticking out of the rim: jitter rim vertices
  const pos = g.attributes.position;
  for (let k = 0; k < pos.count; k++) {
    const x = pos.getX(k), z = pos.getZ(k), y = pos.getY(k), rr = Math.hypot(x, z);
    if (rr > .46) {
      const a = Math.atan2(z, x);
      const spike = Math.pow(Math.max(0, noise1(a * 9, 5)), 3) * .07 + Math.max(0, noise1(a * 31, 6)) * .015;
      const s = (rr + spike) / rr; pos.setXYZ(k, x * s, y - spike * .25, z * s);
    }
  }
  g.computeVertexNormals();
  return partGeo(g, 0);
}
function chestGeometry() {
  // loft of superellipse rings in chest space (origin at the neck base, +z forward)
  const L = [[.10, .065, .06], [.02, .12, .1], [-.05, .30, .14], [-.075, .345, .15], [-.13, .335, .16], [-.24, .27, .155], [-.36, .22, .14], [-.46, .215, .145], [-.52, .21, .14]];
  const nr = 28, pos = [], idx = [], uv = [];
  L.forEach(([y, rx, rz], j) => {
    for (let k = 0; k < nr; k++) {
      const a = TAU * k / nr, c = Math.cos(a), s = Math.sin(a);
      const e = 2.8, px = Math.sign(c) * Math.pow(Math.abs(c), 2 / e) * rx, pz = Math.sign(s) * Math.pow(Math.abs(s), 2 / e) * rz;
      // shoulder wings dip slightly at their tips
      const wing = j >= 2 && j <= 4 ? -Math.pow(Math.abs(c), 6) * .03 : 0;
      pos.push(px, y + wing, pz); uv.push(k / nr, j / (L.length - 1));
    }
  });
  for (let j = 0; j < L.length - 1; j++) for (let k = 0; k < nr; k++) {
    const a = j * nr + k, b = j * nr + (k + 1) % nr, c = a + nr, d = b + nr;
    idx.push(a, b, c, b, d, c);
  }
  const top = pos.length / 3; pos.push(0, .1, 0); uv.push(0, 0);
  for (let k = 0; k < nr; k++) idx.push(top, (k + 1) % nr, k);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  return partGeo(g, 0);
}

// ---------------------------------------------------------------- the ronin object
function buildRonin(scene) {
  const mat = new THREE.RawShaderMaterial({
    glslVersion: THREE.GLSL3, vertexShader: VERT_RONIN, fragmentShader: FRAG_RONIN,
    uniforms: { ...SU, uWire: { value: 0 }, uTatter: { value: 1 }, uSeed: { value: 0 } }, side: THREE.DoubleSide,
  });
  const matWire = mat.clone(); matWire.wireframe = true; matWire.uniforms = { ...SU, uWire: { value: 1 }, uTatter: { value: 1 }, uSeed: { value: 0 } };
  const group = new THREE.Group(); scene.add(group);
  const meshes = [];
  const add = (geo, name) => { const m = new THREE.Mesh(geo, mat); m.matrixAutoUpdate = false; m.frustumCulled = false; m.name = name; group.add(m); meshes.push(m); return m; };
  const capsule = () => partGeo(new THREE.CapsuleGeometry(.5, 1, 4, 10), 0);   // unit radius .5, length 1 (+caps)
  const parts = {
    hat: add(hatGeometry(), 'hat'),
    head: add(partGeo(new THREE.SphereGeometry(.1, 16, 12), 0), 'head'),
    eye: add(partGeo(new THREE.SphereGeometry(.5, 12, 8), 4), 'eye'),
    chest: add(chestGeometry(), 'chest'),
    upR: add(capsule(), 'upR'), foR: add(capsule(), 'foR'), upL: add(capsule(), 'upL'), foL: add(capsule(), 'foL'),
    handR: add(partGeo(new THREE.BoxGeometry(.075, .1, .05), 0), 'handR'), handL: add(partGeo(new THREE.BoxGeometry(.075, .1, .05), 0), 'handL'),
    thR: add(capsule(), 'thR'), shR: add(capsule(), 'shR'), thL: add(capsule(), 'thL'), shL2: add(capsule(), 'shL'),
    footR: add(partGeo(new THREE.BoxGeometry(.1, .06, .25), 0), 'footR'), footL: add(partGeo(new THREE.BoxGeometry(.1, .06, .25), 0), 'footL'),
    blade: add(swordGeometry(), 'blade'), hilt: add(hiltGeometry(), 'hilt'), saya: add(sayaGeometry(), 'saya'),
  };
  // dynamic cloth
  const COAT_U = 40, COAT_V = 12;
  parts.coat = add(gridGeo(COAT_U, COAT_V, 1), 'coat');
  const SL_U = 16, SL_V = 10;
  parts.slR = add(gridGeo(SL_U, SL_V, 6), 'sleeveR'); parts.slL = add(gridGeo(SL_U, SL_V, 6), 'sleeveL');
  const SC_N = 34;
  parts.scarfA = add(gridGeo(SC_N, 2, 2), 'scarfA'); parts.scarfB = add(gridGeo(SC_N, 2, 2), 'scarfB');
  parts.wrap = add(gridGeo(24, 4, 2), 'wrap');
  // sageo cord
  parts.cord = add(gridGeo(12, 2, 8), 'cord');
  // tendrils & droplets (ribbons / discs, rebuilt per drawing)
  const MAXT = 46, TP = 16;
  parts.tend = add(gridGeo(2, MAXT * TP, 9), 'tendrils');
  {
    // re-index as separate strips
    const idx = [];
    for (let t = 0; t < MAXT; t++) for (let k = 0; k < TP - 1; k++) {
      const a = (t * TP + k) * 2, b = a + 1, c = a + 2, d = a + 3;
      idx.push(a, c, b, b, c, d);
    }
    parts.tend.geometry.setIndex(idx);
  }
  const MAXD = 110, DV = 7;
  {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(MAXD * DV * 3), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(MAXD * DV * 3), 3));
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(MAXD * DV * 2), 2));
    const idx = [];
    for (let d = 0; d < MAXD; d++) for (let k = 1; k < DV - 1; k++) idx.push(d * DV, d * DV + k, d * DV + k + 1);
    g.setIndex(idx); partGeo(g, 9);
    parts.drops = add(g, 'drops');
  }
  // smear: blade arc ribbon + ghost arms and swords
  parts.arc = add(gridGeo(24, 2, 3), 'arc');
  const ghosts = [];
  for (let k = 0; k < 4; k++) {
    ghosts.push({ up: add(capsule(), 'gUp' + k), fo: add(capsule(), 'gFo' + k), hand: add(partGeo(new THREE.BoxGeometry(.08, .11, .06), 0), 'gH' + k),
      blade: add(swordGeometry(), 'gB' + k), hilt: add(hiltGeometry(), 'gT' + k), sleeve: add(gridGeo(SL_U, SL_V, 6), 'gS' + k) });
  }
  const st = { group, meshes, parts, mat, matWire, ghosts, COAT_U, COAT_V, SL_U, SL_V, SC_N, MAXT, TP, MAXD, DV, rig: null };
  return st;
}

// place a unit capsule (radius .5, length 1 along y) between a and b
function placeLimb(mesh, a, b, rad) {
  const d = b.clone().sub(a), len = d.length();
  const q = new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), d.normalize());
  mesh.matrix.compose(a.clone().add(b).multiplyScalar(.5), q, V3(rad * 2, Math.max(.001, len * .5), rad * 2));
  mesh.visible = true;
}

function setGrid(geo, fn, nu, nv) {
  const pos = geo.attributes.position.array;
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const p = fn(i, j); const o = (j * nu + i) * 3; pos[o] = p.x; pos[o + 1] = p.y; pos[o + 2] = p.z;
  }
  geo.attributes.position.needsUpdate = true;
  geo.computeVertexNormals();
}

// curl-ish flow for ink
function inkFlow(p, t, seed) {
  const s = 2.2;
  return V3(
    noise3(p.y * s + seed, p.z * s, t * .7, 11) * 1.0,
    noise3(p.z * s, p.x * s + seed, t * .7, 12) * .6,
    noise3(p.x * s, p.y * s - seed, t * .7, 13) * 1.0,
  );
}

function sleeveFn(st, sh, el, wr, side, t, seed, flingV) {
  return (i, j) => {
    const v = j / (st.SL_V - 1), u = i / (st.SL_U - 1);
    // centre along the arm polyline
    const c = v < .5 ? sh.clone().lerp(el, v * 2) : el.clone().lerp(wr, (v - .5) * 2);
    const dir = (v < .5 ? el.clone().sub(sh) : wr.clone().sub(el)).normalize();
    const ref = Math.abs(dir.y) > .9 ? V3(1, 0, 0) : V3(0, 1, 0);
    const a1 = ref.clone().sub(dir.clone().multiplyScalar(ref.dot(dir))).normalize();
    const a2 = dir.clone().cross(a1);
    const ang = u * TAU;
    const rad = lerp(.085, .12, v);
    const p = c.clone().add(a1.clone().multiplyScalar(Math.cos(ang) * rad)).add(a2.clone().multiplyScalar(Math.sin(ang) * rad));
    // the big hanging sleeve: lower half drops with gravity, more towards the wrist
    const low = Math.max(0, -Math.cos(ang) * (a1.y >= 0 ? 1 : -1));
    const drop = (.04 + .3 * Math.pow(v, 1.2)) * Math.pow(low, 1.3);
    p.y -= drop;
    p.add(flingV.clone().multiplyScalar(drop * 1.2));
    const w = inkFlow(p, t, seed).multiplyScalar(.018 * v);
    return p.add(w);
  };
}

// ---------------------------------------------------------------- per drawing update
function updateRonin(st, t, opts = {}) {
  const pose = poseAt(t); pose._t = t;
  const r = solveRig(pose);
  st.rig = r;
  const P = st.parts;
  // rigid parts
  P.head.matrix.copy(r.mHead);
  const hatM = r.mHead.clone().multiply(new THREE.Matrix4().makeTranslation(0, .07, .0)).multiply(new THREE.Matrix4().makeRotationX(.04));
  P.hat.matrix.copy(hatM);
  // the eye: a small horizontal glowing slit under the brim (his right eye)
  P.eye.matrix.copy(r.mHead.clone().multiply(new THREE.Matrix4().compose(V3(-.045, -.005, .093), new THREE.Quaternion(), V3(.055, .016, .02))));
  P.chest.matrix.copy(r.mChest);
  placeLimb(P.upR, r.shR, r.elbR, .055); placeLimb(P.foR, r.elbR, r.wrR, .045);
  placeLimb(P.upL, r.shL, r.elbL, .055); placeLimb(P.foL, r.elbL, r.wrL, .045);
  const handM = (wr, el, X) => frameFromXY(wr.clone().add(wr.clone().sub(el).normalize().multiplyScalar(.04)), wr.clone().sub(el), X);
  P.handR.matrix.copy(handM(r.wrR, r.elbR, r.swordX)); P.handL.matrix.copy(handM(r.wrL, r.elbL, V3(0, 1, 0)));
  placeLimb(P.thR, r.hipR, r.kneeR, .1); placeLimb(P.shR, r.kneeR, r.ankR, .095);
  placeLimb(P.thL, r.hipL, r.kneeL, .1); placeLimb(P.shL2, r.kneeL, r.ankL, .095);
  const footM = (ank, yaw) => new THREE.Matrix4().compose(V3(ank.x, .035, ank.z + .05), eulerQ(0, yaw, 0), V3(1, 1, 1));
  P.footR.matrix.copy(footM(r.ankR, -.25)); P.footL.matrix.copy(footM(r.ankL, .3));
  P.blade.matrix.copy(r.mSword); P.hilt.matrix.copy(r.mSword); P.saya.matrix.copy(r.mSaya);
  const sheathed = pose.out != null && !pose.held && pose.out < .2;
  P.blade.visible = true;

  // ---- coat skirt: from the obi to a ragged hem, pushed out by the legs, flung by motion
  const seed = 3.7;
  const waistC = r.pel.clone().add(V3(0, .02, 0).applyQuaternion(r.qP));
  const kneeMid = r.kneeL.clone().add(r.kneeR).multiplyScalar(.5);
  const ankMid = r.ankL.clone().add(r.ankR).multiplyScalar(.5);
  const fl = r.fling;
  const legSegs = [[r.hipR, r.kneeR], [r.kneeR, r.ankR], [r.hipL, r.kneeL], [r.kneeL, r.ankL]];
  const coatLen = .74;
  setGrid(P.coat.geometry, (i, j) => {
    const u = i / (st.COAT_U - 1), v = j / (st.COAT_V - 1);
    const ang = u * TAU;                // u = 0 at the front
    const cx = Math.sin(ang), cz = Math.cos(ang);
    const rx = lerp(.21, .40, Math.pow(v, .8)), rz = lerp(.15, .30, Math.pow(v, .8));
    let c = waistC.clone();
    const down = V3(0, -coatLen * v, 0);
    // centre drifts towards the knees as it hangs
    const legPull = kneeMid.clone().sub(waistC); legPull.y = 0;
    c.add(down).add(legPull.multiplyScalar(Math.min(1, v * 1.4) * .6));
    const loc = V3(cx * rx, 0, cz * rz).applyQuaternion(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.atan2(2 * r.qP.y * r.qP.w, 1 - 2 * r.qP.y * r.qP.y), 0)));
    const p = c.add(loc);
    // push out of the legs
    for (const [a, b] of legSegs) {
      const ab = b.clone().sub(a), ap = p.clone().sub(a);
      const tt = clamp(ap.dot(ab) / ab.lengthSq());
      const q = a.clone().add(ab.multiplyScalar(tt));
      const d = p.clone().sub(q); const dl = d.length(), minD = .16;
      if (dl < minD) p.add(d.normalize().multiplyScalar(minD - dl));
    }
    // fling + living ink ripple
    const fk = Math.pow(v, 1.6);
    p.add(fl.clone().multiplyScalar(fk * (.8 + .4 * Math.sin(ang * 2 + 1))));
    p.y = Math.max(p.y, .06 + .02 * Math.sin(ang * 3));
    p.add(inkFlow(p, t, seed).multiplyScalar(.03 * fk));
    return p;
  }, st.COAT_U, st.COAT_V);

  // ---- sleeves
  const flingArm = V3(fl.x * .6, 0, fl.z * .6);
  setGrid(P.slR.geometry, sleeveFn(st, r.shR, r.elbR, r.wrR, -1, t, 1.3, flingArm), st.SL_U, st.SL_V);
  setGrid(P.slL.geometry, sleeveFn(st, r.shL, r.elbL, r.wrL, 1, t, 2.9, flingArm), st.SL_U, st.SL_V);

  // ---- scarf: wrap + two long vermilion tails streaming sideways (to his right, screen left)
  const nb = r.neck;
  setGrid(P.wrap.geometry, (i, j) => {
    const a = i / 23 * TAU, v = j / 3;
    const p = V3(Math.sin(a) * .105, -.03 + v * .09, Math.cos(a) * .095).applyQuaternion(r.qC).add(nb);
    return p;
  }, 24, 4);
  const anchor = nb.clone().add(V3(-.06, .0, -.08).applyQuaternion(r.qC));
  const flingAmt = Math.max(0, -fl.x);
  // after the draw the body lunges to his right: the scarf is flung up and back (screen right)
  const flungUp = clamp(fl.y * 3);
  const tail = (len, phase, lift, geo) => {
    const baseDir = V3(-1, .05 + lift, -.32 - .2 * flingAmt).normalize()
      .lerp(V3(.55 + lift * 2, .8, -.35).normalize(), flungUp).normalize();
    const n = st.SC_N;
    const pts = [];
    let p = anchor.clone();
    for (let k = 0; k < n; k++) {
      const s = k / (n - 1) * len;
      const amp = .03 + .14 * (s / len);
      const off = V3(0,
        amp * Math.sin(s * 3.1 - t * 5.2 + phase) - .06 * s * s / len * (1 - flingAmt * .6),
        amp * .8 * Math.sin(s * 2.3 - t * 3.7 + phase * 1.7));
      pts.push(anchor.clone().add(baseDir.clone().multiplyScalar(s)).add(off));
    }
    setGrid(geo, (i, j) => {
      const k = i, q = pts[k];
      const tg = pts[Math.min(n - 1, k + 1)].clone().sub(pts[Math.max(0, k - 1)]).normalize();
      const s = k / (n - 1);
      const tw = .9 * Math.sin(s * 5.5 - t * 4.1 + phase);
      const wv = V3(0, 1, 0).applyAxisAngle(tg, tw);
      const w = lerp(.17, .12, s) * (j === 0 ? -.5 : .5);
      return q.clone().add(wv.multiplyScalar(w));
    }, n, 2);
    return pts;
  };
  const tailA = tail(2.25 + flingAmt * .4, 0, .0, P.scarfA.geometry);
  const tailB = tail(1.45 + flingAmt * .3, 2.1, -.12, P.scarfB.geometry);
  // sageo cord hanging from the saya
  setGrid(P.cord.geometry, (i, j) => {
    const s = i / 11;
    const base = r.mouth.clone().add(r.sayaDir.clone().multiplyScalar(.08));
    return base.add(V3(Math.sin(s * 3 + t) * .02, -s * .22, s * .05 + (j ? .012 : -.012)));
  }, 12, 2);

  // ---- living ink tendrils from the hem and sleeve ends
  const camPos = opts.camPos || V3(0, 1, 20);
  const tpos = P.tend.geometry.attributes.position.array;
  const R = rnd(99);
  const coatPos = P.coat.geometry.attributes.position.array;
  const roots = [];
  for (let k = 0; k < 30; k++) {
    const i = Math.floor(hashi(k, 3) * (st.COAT_U - 1)), j = st.COAT_V - 1 - (hashi(k, 4) < .3 ? 1 : 0);
    const o = (j * st.COAT_U + i) * 3;
    roots.push({ p: V3(coatPos[o], coatPos[o + 1], coatPos[o + 2]), out: V3(Math.sin(i / (st.COAT_U - 1) * TAU), -.3, Math.cos(i / (st.COAT_U - 1) * TAU)), w: .022 + hashi(k, 5) * .02, len: .35 + hashi(k, 6) * .6 });
  }
  for (const [geo, sideK] of [[P.slR.geometry, 0], [P.slL.geometry, 1]]) {
    const sp = geo.attributes.position.array;
    for (let k = 0; k < 7; k++) {
      const i = Math.floor(hashi(k, 7 + sideK) * (st.SL_U - 1)), j = st.SL_V - 1;
      const o = (j * st.SL_U + i) * 3;
      roots.push({ p: V3(sp[o], sp[o + 1], sp[o + 2]), out: V3(sideK ? .4 : -.4, -.2, .1), w: .018 + hashi(k, 9) * .015, len: .3 + hashi(k, 10) * .45 });
    }
  }
  // two more from the scarf tips (vermilion ink would be nice, but ink stays black: silhouette first)
  const nT = Math.min(st.MAXT, roots.length);
  for (let tt = 0; tt < st.MAXT; tt++) {
    const rt = roots[tt];
    let p = rt ? rt.p.clone() : V3(0, -50, 0);
    let dir = rt ? rt.out.clone().normalize() : V3(0, 1, 0);
    const len = rt ? rt.len : .1, step = len / (st.TP - 1);
    for (let k = 0; k < st.TP; k++) {
      const s = k / (st.TP - 1);
      if (k > 0) {
        const up = V3(0, 1, 0);
        const flow = inkFlow(p.clone().multiplyScalar(1.5), t * 1.3 + tt * .37, tt * 1.7);
        dir.lerp(up, .16 + .1 * s).add(flow.multiplyScalar(.55)).normalize();
        p.add(dir.clone().multiplyScalar(step));
      }
      const tg = dir;
      const view = camPos.clone().sub(p).normalize();
      const side = tg.clone().cross(view).normalize();
      const w = (rt ? rt.w : 0) * Math.pow(1 - s, .85) * (1 + .4 * Math.sin(s * 9 + t * 3 + tt));
      const o = ((tt * st.TP + k) * 2) * 3;
      tpos[o] = p.x - side.x * w; tpos[o + 1] = p.y - side.y * w; tpos[o + 2] = p.z - side.z * w;
      tpos[o + 3] = p.x + side.x * w; tpos[o + 4] = p.y + side.y * w; tpos[o + 5] = p.z + side.z * w;
    }
  }
  P.tend.geometry.attributes.position.needsUpdate = true;
  P.tend.geometry.computeVertexNormals();

  // ---- ink droplets rising off him, against gravity
  const dpos = P.drops.geometry.attributes.position.array, dn = P.drops.geometry.attributes.normal.array;
  const anchors = [r.shR, r.shL, r.neck, r.head.clone().add(V3(0, .1, 0)), r.wrR, r.wrL, r.elbR, r.elbL];
  for (let d = 0; d < st.MAXD; d++) {
    const life = 1.6 + hashi(d, 21) * 1.4;
    const age = ((t + hashi(d, 22) * life) % life);
    const a = anchors[d % anchors.length];
    const hemRoot = d % 3 === 0 && roots.length ? roots[d % roots.length].p : null;
    const base = (hemRoot || a).clone().add(V3((hashi(d, 23) - .5) * .4, (hashi(d, 24) - .3) * .1, (hashi(d, 25) - .5) * .25));
    const rise = .22 + hashi(d, 26) * .35;
    const p = base.add(V3(Math.sin(age * 2.3 + d) * .05 + fl.x * .2 * age, age * rise + .2 * age * age, Math.cos(age * 1.7 + d) * .04));
    const rad = (.006 + hashi(d, 27) * .016) * Math.pow(1 - age / life, .6) * sstep(0, .12, age);
    const view = camPos.clone().sub(p).normalize();
    const ax = V3(0, 1, 0).cross(view).normalize(), ay = view.clone().cross(ax).normalize();
    for (let k = 0; k < st.DV; k++) {
      const o = (d * st.DV + k) * 3;
      let q;
      if (k === 0) q = p.clone();
      else {
        const ang = TAU * (k - 1) / (st.DV - 2);
        // teardrop: tail pointing down (drops leave a little trail as they rise)
        const tail = Math.sin(ang) < 0 ? 1 + 1.6 * Math.pow(-Math.sin(ang), 3) : 1;
        q = p.clone().add(ax.clone().multiplyScalar(Math.cos(ang) * rad)).add(ay.clone().multiplyScalar(Math.sin(ang) * rad * tail));
      }
      dpos[o] = q.x; dpos[o + 1] = q.y; dpos[o + 2] = q.z;
      dn[o] = view.x; dn[o + 1] = view.y; dn[o + 2] = view.z;
    }
  }
  P.drops.geometry.attributes.position.needsUpdate = true; P.drops.geometry.attributes.normal.needsUpdate = true;

  // ---- smears: multiple limbs for one drawing on the fastest motion
  st.ghosts.forEach(g => { Object.values(g).forEach(m => m.visible = false); });
  P.arc.visible = false;
  const smear = opts.smear;
  if (smear) {
    // smear.kind: 'draw' (between two sword frames) or 'sheathe' (hilt slides along the saya)
    const frames = [];
    if (smear.kind === 'draw') {
      const A = smear.from, Bf = smear.to;
      for (let k = 0; k < 4; k++) frames.push(lerpFrame(A, Bf, (k + .5) / 4.2));
    } else {
      for (let k = 0; k < 3; k++) { const m = r.mSaya.clone(); m.setPosition(r.mouth.clone().sub(r.sayaDir.clone().multiplyScalar((.04 + .045 * (k + 1)) * BL.blade))); frames.push(m); }
    }
    frames.forEach((m, k) => {
      const g = st.ghosts[k]; if (!g) return;
      const e = m.elements; const o = V3(e[12], e[13], e[14]), Y = V3(e[4], e[5], e[6]);
      const grip = o.clone().sub(Y.clone().multiplyScalar(BL.tsukaGrip));
      const a = ik2(r.shR, grip, BL.upper, BL.fore, V3(-.9, -.6, -.4).applyQuaternion(r.qC));
      placeLimb(g.up, r.shR, a.mid, .065); placeLimb(g.fo, a.mid, a.end, .055);
      g.hand.matrix.copy(frameFromXY(a.end, a.end.clone().sub(a.mid), V3(e[0], e[1], e[2]))); g.hand.visible = true;
      g.hilt.matrix.copy(m); g.hilt.visible = true;
      if (smear.kind === 'draw') { g.blade.matrix.copy(m); g.blade.visible = true; }
      setGrid(g.sleeve.geometry, sleeveFn(st, r.shR, a.mid, a.end, -1, t, 1.3 + k, V3(.15, 0, 0)), st.SL_U, st.SL_V); g.sleeve.visible = true;
    });
    if (smear.kind === 'draw') {
      // a swept arc of the blade (smear shape stretched across the motion)
      setGrid(P.arc.geometry, (i, j) => {
        const k = i / 23;
        const m = lerpFrame(smear.from, smear.to, k);
        const e = m.elements; const o = V3(e[12], e[13], e[14]), Y = V3(e[4], e[5], e[6]);
        return o.add(Y.multiplyScalar(BL.blade * (j ? 1.0 : .35 + .25 * k)));
      }, 24, 2);
      P.arc.visible = true;
    }
  }
  return r;
}
function lerpFrame(A, Bf, k) {
  const pa = new THREE.Vector3(), qa = new THREE.Quaternion(), sa = new THREE.Vector3();
  const pb = new THREE.Vector3(), qb = new THREE.Quaternion(), sb = new THREE.Vector3();
  A.decompose(pa, qa, sa); Bf.decompose(pb, qb, sb);
  return new THREE.Matrix4().compose(pa.lerp(pb, k), qa.slerp(qb, k), V3(1, 1, 1));
}
const heldFrame = (h) => frameFromXY(V3(...h.o), V3(...h.dir), V3(...h.edge));
