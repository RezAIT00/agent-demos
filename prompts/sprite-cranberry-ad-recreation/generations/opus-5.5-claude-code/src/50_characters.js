// ============================================================================
//  CLAY PUPPET KIT
//  One parametric rig: sculpted head (displaced sphere), eyes + lids, brows,
//  dynamic mouth, knit torso (lathe), capsule limbs, fingered hands.
// ============================================================================
const SKIN = { dark: '#5a3424', mid: '#7a4a32', warm: '#8a5638', light: '#a86e4a', tan: '#b98058', pale: '#c99572' };

// ---- head sculpt -----------------------------------------------------------
function sculptHead(p) {
  const key = 'head:' + JSON.stringify(p);
  return cg(key, () => {
    const g = new THREE.SphereGeometry(1, 96, 72);
    const pos = g.attributes.position, v = V3();
    const bump = (x, y, z, cx, cy, sx, sy, amp, front = 0.2) => (z > front ? amp * Math.exp(-(((x - cx) / sx) ** 2) - (((y - cy) / sy) ** 2)) * smooth(front, front + 0.35, z) : 0);
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);
      let { x, y, z } = v;
      // base proportions
      let sx = p.w, sy = p.h, sz = p.d;
      // jaw taper / cranium
      if (y < 0) sx *= 1 - p.jaw * (-y) * (-y) * 0.9;
      else sx *= 1 + p.cranium * y * 0.25;
      if (y < -0.2) sz *= 1 - 0.15 * (-y - 0.2);
      let r = 1;
      r += bump(x, y, z, 0, p.noseY, p.noseW, p.noseH, p.nose, 0.3);                 // nose
      r += bump(x, y, z, 0.13 * p.noseW / 0.18, p.noseY - 0.06, 0.09, 0.07, p.nose * 0.45, 0.3); // nostril wings
      r += bump(x, y, z, -0.13 * p.noseW / 0.18, p.noseY - 0.06, 0.09, 0.07, p.nose * 0.45, 0.3);
      r += bump(x, y, z, 0, 0.27, 0.62, 0.07, p.brow, 0.25);                          // brow ridge
      r += bump(x, y, z, 0.42, -0.18, 0.2, 0.18, p.cheek, 0.2);                       // cheeks
      r += bump(x, y, z, -0.42, -0.18, 0.2, 0.18, p.cheek, 0.2);
      r += bump(x, y, z, 0, -0.5, 0.28, 0.09, p.lips, 0.3);                           // muzzle / lips
      r += bump(x, y, z, 0, -0.8, 0.2, 0.1, p.chin, 0.2);                             // chin
      r -= bump(x, y, z, 0.31, 0.1, 0.14, 0.1, 0.05, 0.3);                            // eye sockets
      r -= bump(x, y, z, -0.31, 0.1, 0.14, 0.1, 0.05, 0.3);
      r += 0.006 * fbm3(x * 4, y * 4, z * 4, 3);                                     // hand-sculpted lumps
      pos.setXYZ(i, x * sx * r, y * sy * r, z * sz * r);
    }
    g.computeVertexNormals();
    return g;
  });
}
const HEAD_DEFAULT = { w: 0.86, h: 1, d: 0.9, jaw: 0.25, cranium: 0.1, nose: 0.17, noseW: 0.18, noseH: 0.16, noseY: -0.12, brow: 0.05, cheek: 0.05, lips: 0.07, chin: 0.03 };

// ---- eye --------------------------------------------------------------------
function irisTex(col = '#4a2a14') {
  return ctex('iris' + col, () => {
    const w = 256, h = 256, c = mkCanvas(w, h), x = c.getContext('2d');
    x.fillStyle = '#f4efe8'; x.fillRect(0, 0, w, h);
    // v from 0 (pole, front) to 1; canvas y = v*h
    const ir = h * 0.15, pu = h * 0.075;
    const g = x.createLinearGradient(0, 0, 0, ir);
    const ic = C(col);
    g.addColorStop(0, '#' + ic.clone().multiplyScalar(0.6).getHexString()); g.addColorStop(1, '#' + ic.clone().multiplyScalar(1.25).getHexString());
    x.fillStyle = g; x.fillRect(0, 0, w, ir);
    x.fillStyle = '#060404'; x.fillRect(0, 0, w, pu);
    x.fillStyle = '#1a0e08'; x.fillRect(0, ir - 3, w, 4);
    x.globalAlpha = 0.2; x.strokeStyle = '#000';
    for (let i = 0; i < w; i += 6) { x.beginPath(); x.moveTo(i, pu); x.lineTo(i + 2, ir); x.stroke(); }
    x.globalAlpha = 1;
    const t = toTex(c, { wrap: false }); t.wrapS = THREE.RepeatWrapping;
    return t;
  });
}
function eyeGeo() { return cg('eyeGeo', () => { const g = new THREE.SphereGeometry(1, 32, 24); g.rotateX(PI / 2); return g; }); }
function lidGeo(lower = false) {
  return cg('lid' + lower, () => {
    const g = new THREE.SphereGeometry(1, 32, 16, 0, TAU, lower ? PI / 2 : 0, PI / 2);
    return g;
  });
}

// ---- dynamic mouth ------------------------------------------------------------
// fixed-topology strips updated per frame: cavity, upper teeth, lower teeth, tongue, lips
const MOUTH_N = 20;
function makeMouth(skinColor, lipColor) {
  const grp = new THREE.Group();
  const mkStrip = (mat, order) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(MOUTH_N * 2 * 3), 3));
    const idx = [];
    for (let i = 0; i < MOUTH_N - 1; i++) { const a = i * 2, b = a + 1, c = a + 2, d = a + 3; idx.push(a, b, c, b, d, c); }
    g.setIndex(idx);
    const m = new THREE.Mesh(g, mat); m.renderOrder = order; m.frustumCulled = false; m.castShadow = false;
    grp.add(m); return m;
  };
  const lipMat = matClay(lipColor, { rough: 0.45, rim: 0.2, key: 'lip' + lipColor });
  const mouth = {
    group: grp,
    cavity: mkStrip(MAT.mouth, 1), teethU: mkStrip(MAT.teeth, 2), teethL: mkStrip(MAT.teeth, 2), tongue: mkStrip(MAT.tongue, 2),
    lipU: mkStrip(lipMat, 3), lipL: mkStrip(lipMat, 3),
    state: { open: 0, smile: 0, wide: 1, teethU: 0.5, teethL: 0.2, pucker: 0, sneer: 0 },
  };
  return mouth;
}
// face-curvature bend: z offset for local x,y on a head of radius ~1
function updateMouth(mouth, s, W = 0.36, R = 1.0) {
  const N = MOUTH_N;
  const w = W * s.wide * (1 - 0.45 * s.pucker);
  const up = (u) => s.smile * 0.16 * u * u - s.sneer * 0.05 * (1 - u * u);
  const open = s.open;
  const topY = (u) => up(u) + open * 0.06 * Math.sqrt(Math.max(0, 1 - u * u)) * (1 + s.sneer);
  const botY = (u) => up(u) - open * 0.32 * Math.pow(Math.max(0, 1 - u * u), 0.6) - 0.004;
  const bend = (x, y) => Math.sqrt(Math.max(0, R * R - x * x - y * y)) - R;
  const fill = (mesh, fa, fb, zoff = 0, xs = 1) => {
    const a = mesh.geometry.attributes.position.array;
    for (let i = 0; i < N; i++) {
      const u = (i / (N - 1)) * 2 - 1, x = u * w * xs;
      const ya = fa(u), yb = fb(u);
      a[i * 6 + 0] = x; a[i * 6 + 1] = ya; a[i * 6 + 2] = bend(x, ya) + zoff;
      a[i * 6 + 3] = x; a[i * 6 + 4] = yb; a[i * 6 + 5] = bend(x, yb) + zoff;
    }
    mesh.geometry.attributes.position.needsUpdate = true;
    mesh.geometry.computeVertexNormals();
    mesh.geometry.computeBoundingSphere();
  };
  fill(mouth.cavity, topY, botY, 0.004);
  const tu = s.teethU * Math.min(1, open * 4 + s.smile * 0.6) * 0.07;
  fill(mouth.teethU, (u) => topY(u) - 0.002, (u) => Math.max(botY(u), topY(u) - tu * (1 - 0.5 * u * u)), 0.006, 0.86);
  const tl = s.teethL * Math.min(1, open * 3) * 0.06;
  fill(mouth.teethL, (u) => Math.min(topY(u), botY(u) + tl * (1 - 0.5 * u * u)), (u) => botY(u) + 0.002, 0.006, 0.8);
  const tg = Math.min(1, open * 2.5) * 0.07;
  fill(mouth.tongue, (u) => botY(u) + tg * (1 - u * u), (u) => botY(u) + 0.003, 0.007, 0.7);
  const lt = 0.03 + 0.012 * (1 - s.smile * 0.5) + s.pucker * 0.02;
  fill(mouth.lipU, (u) => topY(u) + lt * (1 - u * u * 0.85), (u) => topY(u) - 0.003, 0.012, 1.06);
  fill(mouth.lipL, (u) => botY(u) + 0.003, (u) => botY(u) - lt * 1.25 * (1 - u * u * 0.85), 0.012, 1.0);
}

// ---- hands ----------------------------------------------------------------
function makeHand(skinMat, side, size = 1) {
  const hand = new THREE.Group();
  const palm = M(SPH(20), skinMat, hand, [0, -0.045 * size, 0], null, [0.042 * size, 0.05 * size, 0.022 * size]);
  const fingers = [];
  const fl = [0.05, 0.056, 0.053, 0.044];
  for (let i = 0; i < 4; i++) {
    const base = G(hand, [(-0.027 + i * 0.018) * size * side, -0.088 * size, 0]);
    const seg1 = M(CAPS(0.0105 * size, fl[i] * 0.5 * size, 8), skinMat, base, [0, -fl[i] * 0.25 * size, 0]);
    const k2 = G(base, [0, -fl[i] * 0.5 * size, 0]);
    M(CAPS(0.0098 * size, fl[i] * 0.45 * size, 8), skinMat, k2, [0, -fl[i] * 0.22 * size, 0]);
    fingers.push({ base, k2 });
  }
  const thumb = G(hand, [0.035 * size * side, -0.03 * size, 0.012 * size]);
  M(CAPS(0.012 * size, 0.04 * size, 8), skinMat, thumb, [0.0 * side, -0.025 * size, 0]);
  thumb.rotation.set(0.3, 0, -0.7 * side);
  return { group: hand, fingers, thumb, side, palm };
}
function poseHand(h, curl = 0.2, spread = 0.1, thumbIn = 0.3) {
  h.fingers.forEach((f, i) => {
    f.base.rotation.set(-curl * 1.3, 0, (i - 1.5) * spread * h.side * -1);
    f.k2.rotation.set(-curl * 1.5, 0, 0);
  });
  h.thumb.rotation.set(0.3 + thumbIn * 0.6, thumbIn * 0.5 * h.side, -0.7 * h.side + thumbIn * 0.5 * h.side);
}

// ---- torso lathe profile ------------------------------------------------------
function torsoGeo(prof, ellip = 0.72, seg = 48) {
  return cg('torso' + JSON.stringify(prof) + ellip, () => {
    const pts = prof.map(([r, y]) => new THREE.Vector2(r, y));
    const g = new THREE.LatheGeometry(pts, seg, PI, TAU); // u=0.5 faces +z (front)
    g.scale(1, 1, ellip);
    g.computeVertexNormals();
    return g;
  });
}

// ============================================================================
//  makePuppet(spec)
// ============================================================================
function makePuppet(spec) {
  const s = Object.assign({
    height: 1.7, headSize: 0.17, skin: SKIN.mid, eyeCol: '#3a2010', eyeSize: 0.2, eyeSpread: 0.33, eyeY: 0.1,
    shoulderW: 0.2, chestR: 0.17, waistR: 0.15, hipR: 0.15, belly: 0, ellip: 0.72, neckLen: 0.06, armLen: 1, legR: 0.055,
    top: { tex: null, color: '#444' }, sleeve: null, legs: { color: '#777' }, shoes: { color: '#222' },
    hair: { type: 'short', color: '#1a120e' }, head: {}, acc: [], lip: null, brows: { color: '#1b120c', w: 0.2, t: 0.035 },
    handSize: 1, ears: 1,
  }, spec);
  const P = {}; P.spec = s;
  const skinMat = matClay(s.skin, { key: 'skin' + s.skin });
  P.skinMat = skinMat;
  const topMat = s.top.mat || matKnit(s.top.tex, { color: s.top.color || '#fff', key: s.top.key, sheenColor: s.top.sheen || '#ffffff', rim: s.top.rim ?? 1 });
  const sleeveMat = s.sleeve ? (s.sleeve.mat || matKnit(s.sleeve.tex, { color: s.sleeve.color || '#fff', key: s.sleeve.key, rim: 1 })) : topMat;
  const legMat = s.legs.mat || matKnit(s.legs.tex || null, { color: s.legs.color, key: 'legs' + s.legs.color, rough: 0.85, sheen: 0.4, rim: 0.6 });
  const shoeMat = s.shoes.mat || matStd(s.shoes.color, 0.6);

  const H_ = s.height;
  const legLen = H_ * 0.43, torsoLen = H_ * 0.29;
  const root = new THREE.Group(); P.root = root;
  const hips = G(root, [0, legLen, 0]); P.hips = hips;
  const spine = G(hips, [0, 0.02, 0]); P.spine = spine;
  // torso
  const tr = s.chestR, wr = s.waistR, hr = s.hipR, sw = s.shoulderW;
  const prof = [[0.001, -0.06], [hr * 0.9, -0.05], [hr, 0.0], [wr + s.belly, torsoLen * 0.35], [tr + s.belly * 0.5, torsoLen * 0.62],
    [tr * 1.02, torsoLen * 0.8], [sw * 0.92, torsoLen * 0.93], [sw * 0.55, torsoLen * 1.0], [0.045, torsoLen * 1.02]];
  P.torso = M(torsoGeo(prof, s.ellip), topMat, spine, [0, 0, 0]);
  const chest = G(spine, [0, torsoLen * 0.95, 0]); P.chest = chest;
  // neck + head
  const neck = G(chest, [0, torsoLen * 0.03, 0]); P.neck = neck;
  M(CYL(16), skinMat, neck, [0, s.neckLen * 0.5 + 0.02, 0], null, [0.045 * s.headSize / 0.17, s.neckLen + 0.06, 0.045 * s.headSize / 0.17]);
  const head = G(neck, [0, s.neckLen + s.headSize * 0.85, 0.0]); P.head = head;
  const hs = s.headSize;
  const hp = Object.assign({}, HEAD_DEFAULT, s.head);
  const headMesh = M(sculptHead(hp), skinMat, head, [0, 0, 0], null, hs); P.headMesh = headMesh;
  // ears
  if (s.ears) for (const sd of [-1, 1]) {
    const e = M(SPH(16), skinMat, head, [sd * hs * hp.w * 0.98, hs * 0.02, -hs * 0.05], [0, sd * 0.4, 0], [hs * 0.09 * s.ears, hs * 0.2 * s.ears, hs * 0.13 * s.ears]);
  }
  // eyes
  const eyes = []; const er = hs * s.eyeSize;
  for (const sd of [-1, 1]) {
    const pivot = G(head, [sd * hs * s.eyeSpread, hs * s.eyeY, hs * hp.d * (0.86 - s.eyeSize * 0.45)]);
    const ball = M(eyeGeo(), new THREE.MeshPhysicalMaterial({ map: irisTex(s.eyeCol), roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.03 }), pivot, [0, 0, 0], null, er, { noCast: true });
    const lidU = M(lidGeo(false), skinMat, pivot, [0, 0, 0], null, er * 1.08, { noCast: true });
    const lidL = M(lidGeo(true), skinMat, pivot, [0, 0, 0], null, er * 1.06, { noCast: true });
    eyes.push({ pivot, ball, lidU, lidL, side: sd });
  }
  P.eyes = eyes;
  // brows
  P.brows = [];
  for (const sd of [-1, 1]) {
    const b = G(head, [sd * hs * s.eyeSpread * 1.02, hs * (s.eyeY + s.eyeSize + 0.12), hs * hp.d * 0.92]);
    M(CAPS(hs * s.brows.t, hs * s.brows.w, 6), matStd(s.brows.color, 0.8), b, [0, 0, 0], [0, 0, PI / 2]);
    P.brows.push({ g: b, side: sd, y0: b.position.y });
  }
  // mouth
  const mouth = makeMouth(s.skin, s.lip || C(s.skin).multiplyScalar(0.78).getStyle());
  mouth.group.position.set(0, hs * (-0.5 + 0.03), hs * hp.d * (1 + hp.lips * 0.9) * 0.985);
  mouth.group.scale.setScalar(hs);
  head.add(mouth.group); P.mouth = mouth;
  P.mouthW = s.mouthW || 0.36;
  // hair & hats
  buildHair(P, s, hs, hp);
  // arms
  const armL = H_ * 0.17 * s.armLen;
  P.arms = [];
  for (const sd of [-1, 1]) {
    const sh = G(chest, [sd * sw * 0.86, -0.03, 0]);
    M(SPH(16), sleeveMat, sh, [0, 0, 0], null, s.armR || 0.055);
    const upper = M(CAPS(s.armR || 0.052, armL * 0.85, 12), sleeveMat, sh, [0, -armL * 0.5, 0]);
    const elbow = G(sh, [0, -armL, 0]);
    M(CAPS((s.armR || 0.052) * 0.92, armL * 0.85, 12), sleeveMat, elbow, [0, -armL * 0.5, 0]);
    // cuff
    M(CYL(16), sleeveMat, elbow, [0, -armL * 0.95, 0], null, [(s.armR || 0.052) * 1.12, 0.05, (s.armR || 0.052) * 1.12]);
    const wrist = G(elbow, [0, -armL, 0]);
    const hand = makeHand(skinMat, sd, s.handSize * (H_ / 1.7) * 1.15);
    wrist.add(hand.group);
    poseHand(hand, 0.25, 0.08, 0.3);
    P.arms.push({ sh, elbow, wrist, hand, side: sd });
  }
  // legs
  P.legs = [];
  for (const sd of [-1, 1]) {
    const hip = G(hips, [sd * hr * 0.5, -0.02, 0]);
    M(CAPS(s.legR, legLen * 0.42, 12), legMat, hip, [0, -legLen * 0.25, 0]);
    const knee = G(hip, [0, -legLen * 0.5, 0]);
    M(CAPS(s.legR * 0.9, legLen * 0.42, 12), legMat, knee, [0, -legLen * 0.25, 0]);
    const ankle = G(knee, [0, -legLen * 0.46, 0]);
    const shoe = M(RBOX(s.legR * 2.1, s.legR * 1.4, s.legR * 3.6, s.legR * 0.6), shoeMat, ankle, [0, -s.legR * 0.35, s.legR * 0.7]);
    P.legs.push({ hip, knee, ankle, shoe, side: sd });
  }
  // accessories
  for (const a of s.acc) buildAcc(P, a, hs, hp, torsoLen);
  // state
  P.face = { lookYaw: 0, lookPitch: 0, lid: 0.25, lidL: 0.1, blink: 0, browUp: [0, 0], browTilt: [0, 0] };
  P.setPose = (pose) => applyPose(P, pose);
  root.traverse((o) => { if (o.isMesh && o.castShadow === undefined) o.castShadow = true; });
  return P;
}

function buildHair(P, s, hs, hp) {
  const h = s.hair; if (!h || h.type === 'bald') return;
  const hairMat = h.mat || matClay(h.color, { rough: 0.75, rim: 0.3, key: 'hair' + h.color + (h.rough || '') });
  P.hairMat = hairMat;
  const head = P.head;
  const shell = (sx, sy, sz, y = 0.04, z = -0.03, phiLen = PI * 0.62) => {
    const g = cg('hairshell' + phiLen, () => new THREE.SphereGeometry(1, 48, 24, 0, TAU, 0, phiLen));
    return M(g, hairMat, head, [0, hs * y, hs * z], [-0.25, 0, 0], [hs * hp.w * sx, hs * sy, hs * hp.d * sz]);
  };
  switch (h.type) {
    case 'buzz': shell(1.04, 1.04, 1.02, 0.02, -0.02, PI * 0.5); break;
    case 'short': shell(1.06, 1.08, 1.04, 0.04, -0.04, PI * 0.56); break;
    case 'grey': {
      // short curled set: a cap plus a crop of curls so it reads as hair, not a swim cap
      shell(1.04, 1.06, 1.02, 0.03, -0.05, PI * 0.6);
      const r = RNG(21), ca = Math.cos(0.25), sa = Math.sin(0.25);
      for (let i = 0; i < 70; i++) {
        const th = r() * TAU, ph = Math.acos(1 - r() * 1.25), sz = r();
        if (Math.sin(ph) * Math.sin(th) > 0.25 && Math.cos(ph) < 0.7) continue; // keep the forehead and eyes clear
        const x = Math.sin(ph) * Math.cos(th) * hs * hp.w * 1.06, y = Math.cos(ph) * hs * 1.08, z = Math.sin(ph) * Math.sin(th) * hs * hp.d * 1.04;
        M(SPH(10), hairMat, head, [x, y * ca + z * sa + hs * 0.03, -y * sa + z * ca - hs * 0.05], null, hs * (0.15 + sz * 0.05));
      }
      break;
    }
    case 'flattop': {
      shell(1.03, 1.03, 1.02, 0.02, -0.02, PI * 0.5);
      M(CYL(28), hairMat, head, [0, hs * 1.12, -hs * 0.02], [-0.12, 0, 0], [hs * hp.w * 0.9, hs * 0.55, hs * hp.d * 0.88]);
      M(CYL(28), h.topMat || matClay(h.top || '#c0582a', { rough: 0.8, key: 'flattop' }), head, [0, hs * 1.42, -hs * 0.06], [-0.12, 0, 0], [hs * hp.w * 0.92, hs * 0.08, hs * hp.d * 0.9]);
      break;
    }
    case 'bob': {
      shell(1.12, 1.12, 1.1, 0.05, -0.06, PI * 0.62);
      const r = RNG(4);
      for (let i = 0; i < 16; i++) {
        const a = -PI * 0.9 + (i / 15) * PI * 1.8;
        M(SPH(14), hairMat, head, [Math.sin(a) * hs * hp.w * 1.05, -hs * (0.15 + r() * 0.25), Math.cos(a) * hs * hp.d * 0.95 - hs * 0.15], null, [hs * 0.24, hs * 0.3, hs * 0.22]);
      }
      break;
    }
    case 'bun': {
      shell(1.06, 1.08, 1.05, 0.04, -0.05, PI * 0.58);
      M(SPH(20), hairMat, head, [0, hs * 1.08, -hs * 0.25], null, hs * 0.38);
      break;
    }
    case 'swoop': {
      shell(1.05, 1.06, 1.03, 0.04, -0.03, PI * 0.5);
      M(SPH(24), hairMat, head, [hs * 0.15, hs * 0.86, hs * 0.18], [0.3, 0, 0.25], [hs * 0.75, hs * 0.32, hs * 0.7]);
      break;
    }
    case 'locs': {
      shell(1.06, 1.06, 1.04, 0.04, -0.04, PI * 0.6);
      const r = RNG(9);
      for (let i = 0; i < 30; i++) {
        const a = -PI * 0.1 + (i / 29) * PI * 1.2;
        const x0 = Math.cos(a) * hs * hp.w * 1.02, z0 = Math.sin(a) * hs * hp.d * -1.0;
        const len = hs * (1.4 + r() * 0.5);
        const pts = [V3(x0, hs * 0.5, z0), V3(x0 * 1.08, -hs * 0.2, z0 * 1.05), V3(x0 * 1.12, -len * 0.75, z0 * 1.05 + hs * 0.05), V3(x0 * 1.1 + r.range(-0.01, 0.01), -len, z0 + hs * 0.1)];
        M(tube(pts, hs * 0.045, 12, 6), hairMat, head);
      }
      break;
    }
    case 'wrap': {
      const wm = h.wrapMat || matKnit(null, { color: h.color, key: 'wrap' + h.color, rim: 0.6 });
      M(SPH(32), wm, head, [0, hs * 0.55, -hs * 0.12], [-0.35, 0, 0], [hs * hp.w * 1.12, hs * 0.75, hs * hp.d * 1.12]);
      M(new THREE.TorusGeometry(1, 0.16, 12, 32), wm, head, [0, hs * 0.42, -hs * 0.02], [PI / 2 - 0.3, 0, 0], [hs * hp.w * 1.06, hs * hp.d * 1.06, hs * 1.3]);
      break;
    }
  }
}

function buildAcc(P, a, hs, hp, torsoLen) {
  const head = P.head;
  switch (a.type) {
    case 'glasses': {
      const mat = a.mat || matStd(a.color || '#9a86c8', 0.35, 0.1);
      const g = G(head, [0, hs * (P.spec.eyeY + 0.02), hs * hp.d * 1.02]);
      const ww = hs * (a.w || 0.27), hh = hs * (a.h || 0.19);
      for (const sd of [-1, 1]) {
        const cx = sd * hs * P.spec.eyeSpread * 1.05;
        const pts = [];
        for (let i = 0; i <= 24; i++) {
          const t = (i / 24) * TAU;
          let x = Math.cos(t) * ww, y = Math.sin(t) * hh;
          if (a.cat && y > 0 && x * sd > 0) { y += hh * 0.5 * (x * sd / ww) ** 2; x += sd * ww * 0.15 * (y / hh); }
          if (a.round) { x = Math.cos(t) * ww * 0.85; y = Math.sin(t) * ww * 0.85; }
          pts.push(V3(cx + x, y, 0.0));
        }
        M(tube(pts, hs * (a.thick || 0.022), 48, 6, true), mat, g);
        if (a.dark) M(new THREE.CircleGeometry(ww * 0.82, 24), matPhys('darklens', { color: '#1a1a22', roughness: 0.1, transparent: true, opacity: 0.85 }), g, [cx, 0, 0.003]);
        // temple arm
        M(tube([V3(cx + sd * ww, hh * 0.3, 0), V3(sd * hs * hp.w * 0.95, hh * 0.3, -hs * 0.4), V3(sd * hs * hp.w * 0.98, 0, -hs * 0.8)], hs * 0.015, 8, 4), mat, g);
      }
      M(tube([V3(-hs * 0.08, hh * 0.25, 0.01), V3(0, hh * 0.4, 0.02), V3(hs * 0.08, hh * 0.25, 0.01)], hs * 0.018, 8, 4), mat, g);
      if (a.snowflake) {
        for (const sd of [-1, 1]) {
          const cx = sd * hs * P.spec.eyeSpread * 1.05;
          for (let k = 0; k < 5; k++) {
            const an = PI * 0.15 + (k / 4) * PI * 0.7;
            M(CAPS(hs * 0.025, hs * 0.12, 6), MAT.silver, g, [cx + Math.cos(an) * ww * 1.1, Math.sin(an) * hh * 1.25, 0.01], [0, 0, an - PI / 2]);
          }
        }
      }
      if (a.chain) {
        const pts = [V3(-hs * hp.w * 0.95, 0, -hs * 0.1), V3(-hs * hp.w * 1.05, -hs * 0.9, 0), V3(-hs * hp.w * 0.9, -hs * 1.7, hs * 0.2)];
        M(tube(pts, hs * 0.012, 16, 4), MAT.gold, g);
        M(tube(pts.map((p) => V3(-p.x, p.y, p.z)), hs * 0.012, 16, 4), MAT.gold, g);
      }
      P.glasses = g;
      break;
    }
    case 'earring': {
      for (const sd of [-1, 1]) {
        if (a.hoop) M(new THREE.TorusGeometry(hs * 0.16, hs * 0.018, 8, 24), MAT.gold, head, [sd * hs * hp.w * 1.0, -hs * 0.3, -hs * 0.05], [0, PI / 2, 0]);
        else M(SPH(10), a.pearl ? MAT.porcelain : MAT.gold, head, [sd * hs * hp.w * 1.0, -hs * 0.18, -hs * 0.05], null, hs * (a.size || 0.05));
      }
      break;
    }
    case 'scarf': {
      const mat = matKnit(tScarfCheck(), { key: 'scarfMat', rim: 1.2 });
      const sc = G(P.chest, [0, torsoLen * 0.04, 0.0]);
      M(new THREE.TorusGeometry(0.105, 0.055, 16, 32), mat, sc, [0, 0.02, 0.0], [PI / 2 - 0.15, 0, 0], [1.0, 0.85, 1]);
      M(new THREE.TorusGeometry(0.1, 0.05, 16, 32), mat, sc, [0, 0.085, -0.01], [PI / 2 - 0.1, 0, 0.2], [0.95, 0.85, 1]);
      M(CAPS(0.045, 0.12, 10), mat, sc, [0.05, -0.08, 0.1], [0.2, 0, 0.2]);
      break;
    }
    case 'turtleneck': {
      const mat = P.torso.material;
      M(new THREE.TorusGeometry(0.06, 0.035, 12, 24), mat, P.chest, [0, torsoLen * 0.06, 0], [PI / 2, 0, 0]);
      M(CYL(20), mat, P.chest, [0, torsoLen * 0.14, 0], null, [0.065, 0.09, 0.06]);
      break;
    }
    case 'collar': { // shirt collar + tie
      M(new THREE.ConeGeometry(0.07, 0.07, 3), matStd('#f4f2ee', 0.7), P.chest, [0, torsoLen * 0.0, 0.08], [PI, 0, 0]);
      if (a.tie) M(RBOX(0.035, 0.2, 0.012, 0.005), matStd(a.tie, 0.5), P.chest, [0, -torsoLen * 0.25, P.spec.chestR * P.spec.ellip + 0.01]);
      break;
    }
    case 'necklace': {
      const n = a.n || 16;
      for (let i = 0; i < n; i++) {
        const t = -PI * 0.42 + (i / (n - 1)) * PI * 0.84;
        M(SPH(12), MAT.porcelain, P.chest, [Math.sin(t) * 0.1, -0.02 - Math.cos(t) * 0.07 + 0.07, Math.cos(t) * 0.085 + 0.01], null, a.r || 0.017);
      }
      break;
    }
    case 'beret': {
      const mat = matKnit(tPlainKnit('beret', a.color || '#4f6ea0'), { key: 'beret' + a.color, rim: 1 });
      M(SPH(28), mat, head, [0, hs * 0.85, -hs * 0.12], [-0.25, 0, 0.08], [hs * hp.w * 1.35, hs * 0.5, hs * hp.d * 1.3]);
      break;
    }
    case 'beanie': {
      const mat = matKnit(tPlainKnit('beanie' + a.color, a.color), { key: 'beanie' + a.color, rim: 1 });
      M(SPH(24), mat, head, [0, hs * 0.45, -hs * 0.05], [-0.2, 0, 0], [hs * hp.w * 1.12, hs * 0.85, hs * hp.d * 1.12]);
      break;
    }
    case 'headband': {
      M(new THREE.TorusGeometry(1, 0.06, 8, 32, PI), matStd(a.color || '#e0559a', 0.4), head, [0, hs * 0.35, -hs * 0.05], [0.25, PI / 2, 0], [hs * hp.d * 1.06, hs * 1.08, hs * hp.w * 1.08]);
      const bow = G(head, [hs * 0.45, hs * 0.95, hs * 0.1], [0, 0, -0.5]);
      M(SPH(12), matStd(a.color || '#e0559a', 0.4), bow, [-hs * 0.12, 0, 0], null, [hs * 0.14, hs * 0.1, hs * 0.05]);
      M(SPH(12), matStd(a.color || '#e0559a', 0.4), bow, [hs * 0.12, 0, 0], null, [hs * 0.14, hs * 0.1, hs * 0.05]);
      break;
    }
    case 'beard': {
      const mat = matClay(a.color || '#1a120e', { rough: 0.8, key: 'beard' + (a.color || '') });
      const g = cg('beardGeo', () => { const gg = new THREE.SphereGeometry(1, 32, 20, 0, PI, PI * 0.45, PI * 0.5); gg.rotateY(-PI / 2); return gg; });
      M(g, mat, head, [0, -hs * 0.05, 0], null, [hs * hp.w * 1.03, hs * 1.03, hs * hp.d * 1.04]);
      if (a.moustache !== false) M(CAPS(hs * 0.035, hs * 0.22, 6), mat, head, [0, -hs * 0.36, hs * hp.d * 1.04], [0, 0, PI / 2]);
      break;
    }
    case 'moustache': {
      M(CAPS(hs * 0.04, hs * 0.26, 6), matClay(a.color || '#1a120e', { rough: 0.8, key: 'mous' }), head, [0, -hs * 0.36, hs * hp.d * 1.05], [0, 0, PI / 2]);
      break;
    }
    case 'zip': {
      M(RBOX(0.01, torsoLen * 0.3, 0.008, 0.002), MAT.silver, P.chest, [0, -torsoLen * 0.12, P.spec.chestR * P.spec.ellip + 0.004]);
      M(new THREE.TorusGeometry(0.06, 0.03, 10, 20), P.torso.material, P.chest, [0, torsoLen * 0.05, 0], [PI / 2, 0, 0]);
      break;
    }
    case 'cardigan': {
      const mat = a.mat || matKnit(tPlainKnit('cardi' + a.color, a.color), { key: 'cardi' + a.color, rim: 1.3 });
      const prof = [[P.spec.hipR * 1.12, -0.07], [P.spec.waistR * 1.1 + P.spec.belly, torsoLen * 0.35], [P.spec.chestR * 1.1 + P.spec.belly * 0.5, torsoLen * 0.62], [P.spec.shoulderW * 1.0, torsoLen * 0.93], [P.spec.shoulderW * 0.6, torsoLen * 1.0]];
      const g = cg('cardi' + JSON.stringify(prof), () => { const gg = new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)), 40, PI + (a.gap || 0.5), TAU - 2 * (a.gap || 0.5)); gg.scale(1, 1, P.spec.ellip * 1.05); gg.computeVertexNormals(); return gg; });
      const m = M(g, mat, P.spine); m.material.side = THREE.DoubleSide;
      P.cardigan = m;
      break;
    }
    case 'vest': { // quilted puffer vest (colour per character), no hood
      const q = tQuilted(), vc = a.color || '#c8965e';
      const mat = cm('vestMat' + vc, () => withRim(new THREE.MeshPhysicalMaterial({ map: q.map, normalMap: q.normalMap, color: vc, roughness: 0.75, sheen: 0.5, sheenColor: C('#ffffff') }), 0.6));
      const prof = [[P.spec.hipR * 1.15, -0.02], [P.spec.waistR * 1.18, torsoLen * 0.35], [P.spec.chestR * 1.18, torsoLen * 0.62], [P.spec.chestR * 1.14, torsoLen * 0.85], [P.spec.shoulderW * 0.72, torsoLen * 0.96]];
      const gap = 0.28;
      const g = cg('vestG' + JSON.stringify(prof), () => { const gg = new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)), 40, PI + gap, TAU - 2 * gap); gg.scale(1, 1, P.spec.ellip * 1.12); gg.computeVertexNormals(); return gg; });
      M(g, mat, P.spine);
      for (const sd of [-1, 1]) M(RBOX(0.012, torsoLen * 0.9, 0.01, 0.003), matStd('#3a2a1e', 0.5, 0.4), P.spine, [sd * P.spec.chestR * 1.18 * Math.sin(gap), torsoLen * 0.45, P.spec.chestR * 1.18 * P.spec.ellip * 1.12 * Math.cos(gap)]);
      // stand-up collar
      M(new THREE.TorusGeometry(0.1, 0.03, 10, 28), mat, P.chest, [0, torsoLen * 0.06, -0.01], [PI / 2 + 0.15, 0, 0]);
      P.vestBadge = G(P.chest, [-0.1, -torsoLen * 0.18, P.spec.chestR * 1.18 * P.spec.ellip * 1.08]);
      break;
    }
    case 'apron': break;
  }
}

// ---- posing -------------------------------------------------------------------
// pose keys (radians): hips [x,y,z], spine, chest, neck, head, lSh, lEl, rSh, rEl, lWr, rWr, lHip, lKnee, rHip, rKnee,
// face: look [yaw,pitch], lid, lidL, blink, browUp [l,r], browTilt [l,r], mouth {open, smile, wide, teethU, teethL, pucker, sneer}
// handL/handR: [curl, spread, thumb]
function applyPose(P, q) {
  const set = (o, v) => { if (v) o.rotation.set(v[0] || 0, v[1] || 0, v[2] || 0); };
  if (q.root) { P.root.position.set(q.root[0], q.root[1], q.root[2]); }
  if (q.rootRot) P.root.rotation.set(q.rootRot[0], q.rootRot[1], q.rootRot[2]);
  if (q.hipsY != null) P.hips.position.y = q.hipsY;
  set(P.hips, q.hips); set(P.spine, q.spine); set(P.chest, q.chest); set(P.neck, q.neck); set(P.head, q.head);
  // arms: side -1 is the puppet's right (screen left when facing camera)
  const A = [[q.rSh, q.rEl, q.rWr, q.handR], [q.lSh, q.lEl, q.lWr, q.handL]];
  P.arms.forEach((a, i) => {
    const [sh, el, wr, hd] = A[i];
    if (sh) a.sh.rotation.set(sh[0], sh[1] * a.side, sh[2] * a.side);
    if (el) a.elbow.rotation.set(el[0], (el[1] || 0) * a.side, (el[2] || 0) * a.side);
    if (wr) a.wrist.rotation.set(wr[0], (wr[1] || 0) * a.side, (wr[2] || 0) * a.side);
    if (hd) poseHand(a.hand, hd[0], hd[1], hd[2]);
  });
  const L = [[q.rHip, q.rKnee, q.rAnk], [q.lHip, q.lKnee, q.lAnk]];
  P.legs.forEach((l, i) => {
    const [hp, kn, an] = L[i];
    if (hp) l.hip.rotation.set(hp[0], (hp[1] || 0) * l.side, (hp[2] || 0) * l.side);
    if (kn) l.knee.rotation.set(kn[0], 0, 0);
    if (an) l.ankle.rotation.set(an[0], 0, 0);
  });
  // face
  const look = q.look || [0, 0];
  const lid = q.lid != null ? q.lid : 0.25;
  const blink = q.blink || 0;
  P.eyes.forEach((e, i) => {
    e.ball.rotation.set(-look[1], look[0], 0);
    // upper lid: angle -1.0 (wide) .. 1.57 (closed)
    const li = Array.isArray(lid) ? lid[i] : lid;
    const open = lerp(li, 1, blink);
    e.lidU.rotation.set(lerp(-1.25, 1.62, open), 0, (q.lidTilt ? q.lidTilt * e.side : 0));
    const ll = q.lidL != null ? q.lidL : 0.12;
    e.lidL.rotation.set(lerp(1.35, -1.4, Math.max(ll, blink * 0.3)), 0, 0);
  });
  const bu = q.browUp || [0, 0], bt = q.browTilt || [0, 0];
  P.brows.forEach((b, i) => {
    b.g.position.y = b.y0 + (Array.isArray(bu) ? bu[i] : bu) * P.spec.headSize * 0.18;
    b.g.rotation.set(0, 0, (Array.isArray(bt) ? bt[i] : bt) * -b.side * 0.5);
  });
  const ms = Object.assign({ open: 0, smile: 0, wide: 1, teethU: 0.35, teethL: 0.2, pucker: 0, sneer: 0 }, q.mouth || {});
  updateMouth(P.mouth, ms, P.mouthW);
}
// idle micro-motion helpers
function blinkAt(t, seed = 0, period = 2.6) {
  const ph = (t + seed * 1.37) % period;
  return ph < 0.12 ? Math.sin((ph / 0.12) * PI) : 0;
}
function breathe(t, seed = 0) { return Math.sin(t * 2.1 + seed) * 0.012; }
// simple speech: returns open amount for a talking mouth
function talk(t, seed = 0, rate = 7) {
  const a = Math.abs(Math.sin(t * rate + seed)) * 0.6 + 0.4 * Math.abs(noise1(t * rate * 0.6, seed));
  return clamp(a * 0.55);
}
