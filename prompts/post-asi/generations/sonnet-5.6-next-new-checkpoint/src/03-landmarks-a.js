// ───────────────────────── helpers shared by landmarks ─────────────────────────
const GLASS_DOMES = [];
function glassMaterial(tint = '#bfe9ff', base = 0.05, rim = 0.55) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.FrontSide,
    uniforms: { tint: { value: new THREE.Color(tint) }, base: { value: base }, rim: { value: rim }, sunDir: U.sunDir },
    vertexShader: `varying vec3 vN; varying vec3 vW;
      void main(){ vec4 w = modelMatrix*vec4(position,1.0); vW=w.xyz; vN=normalize(mat3(modelMatrix)*normal); gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `uniform vec3 tint; uniform float base; uniform float rim; uniform vec3 sunDir; varying vec3 vN; varying vec3 vW;
      void main(){
        vec3 V = normalize(cameraPosition - vW); vec3 N = normalize(vN);
        float f = pow(1.0 - abs(dot(N,V)), 2.6);
        vec3 R = reflect(-V,N);
        float sky = smoothstep(-0.3,0.9,R.y);
        vec3 env = mix(vec3(1.0,0.72,0.55), vec3(0.45,0.68,1.0), sky);
        float spec = pow(max(dot(R,sunDir),0.0), 140.0)*2.0 + pow(max(dot(R,normalize(vec3(0.5,0.75,0.45))),0.0), 80.0)*0.5;
        float a = base + f*rim;
        vec3 c = mix(tint, env*1.25, f);
        gl_FragColor = vec4(c + vec3(spec), clamp(a + spec*0.6, 0.0, 1.0));
      }`,
  });
}
function glassDome(x, y, z, r, opts = {}) {
  const g = new THREE.SphereGeometry(r, 64, 24, 0, TAU, 0, opts.theta ?? Math.PI / 2);
  const m = new THREE.Mesh(g, glassMaterial(opts.tint, opts.base ?? 0.055, opts.rim ?? 0.6));
  m.position.set(x, y, z);
  m.renderOrder = 5;
  SCENE.add(m);
  return m;
}

// additive soft glow billboard
const GLOW_TEX = (() => {
  const n = 128, data = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const d = Math.hypot(x - n / 2 + 0.5, y - n / 2 + 0.5) / (n / 2);
    const a = Math.pow(sat(1 - d), 2.2);
    const i = (y * n + x) * 4;
    data[i] = data[i + 1] = data[i + 2] = 255; data[i + 3] = Math.round(a * 255);
  }
  const t = new THREE.DataTexture(data, n, n, THREE.RGBAFormat);
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearFilter; t.needsUpdate = true;
  return t;
})();
function halo(color, intensity, size, opacity = 1, parent = SCENE) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: GLOW_TEX, color: hdr(color, intensity), transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false }));
  s.scale.set(size, size, 1);
  s.renderOrder = 8;
  parent.add(s);
  return s;
}

// ───────────────────────── The Steward ─────────────────────────
function buildSteward() {
  const S = L.steward;
  const root = new THREE.Group();
  root.position.set(S.x, S.y, S.z);
  SCENE.add(root);
  const NSEG = 24;
  const vs = 1.05;
  const white = col('#fbf8f0', { b: 'ceramic', j: 0.018 }), white2 = col('#efeae2', { b: 'ceramic', j: 0.02 }), gold = metal('#ffc75a', 0.05), gold2 = metal('#e0a238', 0.05),
    lamp = glow('#ffe6ad', 2.6), cyan = glow('#9ff3ff', 2.2), dark = metal('#8a7a58', 0.04);
  // One 60° sector (four segments) is voxelised and repeated six times, so the ring is exactly
  // six-fold symmetric and a 60° turn per loop is seamless.
  const ring = new VModel();
  const R = S.R / vs, r = S.r / vs;
  const ext = Math.ceil(R + r + 4);
  for (let x = -4; x < ext; x++)
    for (let y = -4; y < ext; y++) {
      const px = x + 0.5, py = y + 0.5;
      const rad = Math.hypot(px, py), q = rad - R;
      if (Math.abs(q) > r + 3.5) continue;
      const th = mod(Math.atan2(py, px), TAU);
      if (th >= TAU / 6) continue;
      const sf = th / TAU * NSEG;
      const seg = Math.floor(sf), f = sf - seg;
      const type = seg % 4;
      const arc = (f - 0.5) * (TAU / NSEG) * R; // distance along the segment, voxels
      const half = (TAU / NSEG) * R * 0.5;
      const edge = half - Math.abs(arc);
      for (let z = -ext; z < ext; z++) {
        const pz = z + 0.5;
        // squircle cross-section gives crisp ceramic facets
        const d = Math.pow(Math.pow(Math.abs(q), 3) + Math.pow(Math.abs(pz), 3), 1 / 3);
        let c = 0;
        if (edge < 0.7) { if (d <= r - 1.3) c = edge < 0.35 ? lamp : gold2; }
        else if (edge < 1.35) { if (d <= r + 0.3) c = gold; }
        else if (d <= r) {
          c = (type & 1) ? white : white2;
          const shell = d > r - 1.15;
          if (shell) {
            if (Math.abs(pz) > r - 1.5 && Math.abs(q - 1.4) < 0.5) c = gold;
            if (Math.abs(pz) > r - 1.5 && Math.abs(q + 1.7) < 0.55 && (type === 0 || type === 2) && Math.abs(arc) < half - 3.5 && mod(Math.floor(arc), 3) !== 0) c = type === 0 ? cyan : lamp;
            if (q < -r + 1.25 && Math.abs(pz) < 1.1 && Math.abs(arc) < half - 3) c = lamp;
          }
        } else if (type === 1 && q > 0 && Math.abs(arc) < 1.6 && Math.abs(pz) < 1.2 && q < r + 1.6) c = gold;
        if (c) ring.set(x, y, z, c);
      }
    }
  const ringG = new THREE.Group();
  root.add(ringG);
  const sixfold = (model, scale, opts) => {
    const group = new THREE.Group();
    ringG.add(group);
    const parts = meshVox(model, { scale });
    for (let k = 0; k < 6; k++) {
      const g = voxMesh(parts, { ...opts, parent: group });
      g.rotation.z = (k * TAU) / 6;
    }
    return group;
  };
  const spin = sixfold(ring, vs, {});

  // slender outer halo ring, counter-rotating
  const halo2 = new VModel();
  const R2 = (S.R + S.r + 4.2) / 0.8;
  for (let a = 0; a < 500; a++) {
    const th = (a / 500) * (TAU / 6);
    const k = mod((th / TAU) * 48, 1);
    if (k > 0.82) continue;
    const x = Math.cos(th) * R2, y = Math.sin(th) * R2;
    halo2.set(x, y, 0, gold);
    if (k > 0.34 && k < 0.5) { halo2.set(x, y, -1, lamp); halo2.set(x, y, 1, lamp); }
  }
  const haloMesh = sixfold(halo2, 0.8, { cast: false });

  // core
  const core = new VModel();
  const c0 = glow('#fff7e0', 5.0), c1 = glow('#ffe4a0', 3.2), c2 = glow('#ffbe52', 2.3);
  const cr = 8.6;
  for (let x = -10; x < 10; x++) for (let y = -10; y < 10; y++) for (let z = -10; z < 10; z++) {
    const d = Math.hypot(x + 0.5, y + 0.5, z + 0.5);
    if (d <= cr && d > cr - 1.8) core.set(x, y, z, hash3(x, y, z) < 0.12 ? c0 : (hash3(z, x, y) < 0.4 ? c2 : c1));
  }
  const coreG = new THREE.Group(); root.add(coreG);
  modelMesh(core, 0.96, { parent: coreG, cast: false });
  const shellMat = (pw, int, color) => new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { k: { value: int }, col: { value: new THREE.Color(color) } },
    vertexShader: `varying vec3 vN; varying vec3 vV; void main(){ vec4 mv = modelViewMatrix*vec4(position,1.0); vV=-mv.xyz; vN=normalMatrix*normal; gl_Position=projectionMatrix*mv; }`,
    fragmentShader: `uniform float k; uniform vec3 col; varying vec3 vN; varying vec3 vV;
      void main(){ float d = max(dot(normalize(vN), normalize(vV)),0.0); gl_FragColor = vec4(col*k*pow(d, ${pw.toFixed(1)}), 1.0); }`,
  });
  const s1 = new THREE.Mesh(new THREE.SphereGeometry(12, 48, 32), shellMat(1.4, 0.7, '#ffdd90'));
  const s2 = new THREE.Mesh(new THREE.SphereGeometry(21, 48, 32), shellMat(3.2, 0.34, '#ffc870'));
  coreG.add(s1, s2);
  const h1 = halo('#ffd488', 1.0, 82, 0.55, coreG);

  // armillary rings of light around the core
  const arm = [];
  for (const [rad, tiltx, tiltz, dir, n] of [[16.0, 1.15, 0.35, 1, 100], [19.6, 0.4, -0.9, -1, 122]]) {
    const g = new THREE.Group(); root.add(g);
    const im = instancedCubes(n, 0.62, GLOWMAT_I, { parent: g });
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU;
      im.setMatrixAt(i, composeM(Math.cos(a) * rad, 0, Math.sin(a) * rad, -a, 0, 0, 1));
      im.setColorAt(i, hdr(i % 13 < 2 ? '#fff6da' : '#e6a93a', i % 13 < 2 ? 4.5 : 1.25));
    }
    arm.push({ g, tiltx, tiltz, dir });
  }

  animate((t, p) => {
    const a = p * TAU;
    // the wheel turns exactly one pattern period per loop
    spin.rotation.z = -p * (TAU / NSEG) * 4;
    haloMesh.rotation.z = p * (TAU / 48) * 6;
    ringG.rotation.y = CAM.az * 0.55 + 0.16 * Math.sin(a + 1.2);
    ringG.rotation.x = 0.035 * Math.sin(a * 2);
    root.position.y = S.y + 0.8 * Math.sin(a * 2);
    const pulse = Math.sin(a * 4);
    coreG.scale.setScalar(1 + 0.055 * pulse);
    coreG.rotation.y = a;
    h1.material.opacity = 0.5 + 0.17 * pulse;
    s1.material.uniforms.k.value = 0.7 + 0.24 * pulse;
    s2.material.uniforms.k.value = 0.3 + 0.1 * pulse;
    for (const [i, o] of arm.entries()) o.g.rotation.set(o.tiltx, o.dir * a * (i + 1), o.tiltz, 'YXZ');
    L.steward.curY = root.position.y;
  });
}

// beams of light from the Steward to every district
const BEAM_TARGETS = [
  [2, 22, -22], [-122, 4, -26], [-82, 21, 2], [-106, 26, 57], [73, 9, 4], [107, 12, 38],
  [90, 75, -52], [48, 27, -64], [-148, 8, 32], [-14, 4, 43],
];
function beamMaterial(intensity, speed, soft) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { phase: U.phase, k: { value: intensity }, len: { value: 100 }, off: { value: 0 } },
    vertexShader: `varying vec2 vUv; varying vec3 vN; varying vec3 vV;
      void main(){ vUv=uv; vec4 mv=modelViewMatrix*vec4(position,1.0); vV=-mv.xyz; vN=normalMatrix*normal; gl_Position=projectionMatrix*mv; }`,
    fragmentShader: `uniform float phase,k,len,off; varying vec2 vUv; varying vec3 vN; varying vec3 vV;
      void main(){
        float d = vUv.y*len;
        float pulse = pow(0.5+0.5*sin(6.28318*(d/23.0 + phase*${speed.toFixed(1)} + off)), 7.0);
        float shim = 0.82 + 0.18*sin(6.28318*(d/6.3 + phase*23.0 + off*3.0));
        float face = ${soft ? 'pow(abs(dot(normalize(vN),normalize(vV))),2.0)' : '1.0'};
        float fade = smoothstep(0.0,0.05,vUv.y)*smoothstep(1.0,0.9,vUv.y);
        vec3 c = mix(vec3(1.0,0.62,0.16), vec3(1.0,0.9,0.6), pulse);
        gl_FragColor = vec4(c*k*(0.55 + 1.35*pulse)*shim*face*fade, 1.0);
      }`,
  });
}
function buildBeams() {
  const S = L.steward;
  const beams = [];
  const ringGeo = new THREE.RingGeometry(0.78, 1, 48); ringGeo.rotateX(-Math.PI / 2);
  BEAM_TARGETS.forEach((tg, i) => {
    const thin = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 1, 8, 1, true), beamMaterial(1.35, 6, false));
    const wide = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.0, 1, 16, 1, true), beamMaterial(0.2, 6, true));
    thin.material.uniforms.off.value = wide.material.uniforms.off.value = i * 0.137;
    thin.renderOrder = wide.renderOrder = 7;
    SCENE.add(thin, wide);
    const land = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: hdr('#ffd886', 2.2), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    land.position.set(tg[0], tg[1] + 0.25, tg[2]);
    SCENE.add(land);
    const spark = halo('#ffe2a0', 1.4, 7, 0.85); spark.position.set(...tg);
    beams.push({ thin, wide, land, spark, tg: v3(...tg), i });
  });
  const dir = v3(), up = v3(0, 1, 0), start = v3(), core = v3();
  animate((t, p) => {
    core.set(S.x, L.steward.curY ?? S.y, S.z);
    for (const b of beams) {
      dir.subVectors(b.tg, core);
      const full = dir.length();
      dir.normalize();
      start.copy(core).addScaledVector(dir, 9);
      const len = full - 9;
      for (const m of [b.thin, b.wide]) {
        m.position.copy(start).addScaledVector(dir, len / 2);
        m.quaternion.setFromUnitVectors(up, v3().copy(dir).negate()); // uv.y runs from the district up to the core
        m.scale.set(1, len, 1);
        m.material.uniforms.len.value = len;
      }
      const q = fract(p * 4 + b.i * 0.137);
      b.land.scale.setScalar(1.5 + q * 6.5);
      b.land.material.opacity = (1 - q) * 0.9;
      b.spark.material.opacity = 0.6 + 0.3 * Math.sin(TAU * (p * 6 + b.i * 0.137));
    }
  });
}

// garden under the Steward on the central plateau
function buildStewardGarden() {
  const P = L.plateau, g = P.h;
  const pave = col('#efe6d4', { j: 0.025 }), pave2 = col('#e0d2ba', { j: 0.025 }), gold = metal('#f2bc50'), water = gloss('#49d3d8', 0.05),
    white = gloss('#f7f3ec'), tip = glow('#ffe3a2', 3.2), hedge = col('#3f9c46'), bloomA = col('#ff9fc4'), bloomB = col('#fff1a8'), bloomC = col('#c39bff');
  for (let z = -22; z <= 22; z++) for (let x = -22; x <= 22; x++) {
    const d = Math.hypot(x + 0.5, z + 0.5);
    if (d > 21) continue;
    const X = P.x + x, Z = P.z + z;
    for (let y = g - 3; y < g; y++) G.set(X, y, Z, pave2);
    let c = ((x >> 1) + (z >> 1)) & 1 ? pave : pave2;
    if (Math.abs(d - 20) < 0.8 || Math.abs(d - 12.6) < 0.55 || Math.abs(d - 5) < 0.55) c = gold;
    if (d > 8 && d < 11.4) c = water;
    const spoke = Math.abs(Math.sin(Math.atan2(z + 0.5, x + 0.5) * 4)) * d;
    if (spoke < 1.1 && d > 5 && d < 20) c = pave;
    G.set(X, g - 1, Z, c);
    if (d > 15 && d < 18.6 && spoke > 2.2) {
      const h = hash2(X, Z);
      G.set(X, g, Z, h < 0.62 ? hedge : h < 0.74 ? bloomA : h < 0.86 ? bloomB : h < 0.95 ? bloomC : hedge);
    }
  }
  // stepped dais and golden receiving spire
  G.cyl(P.x, P.z, 4.6, g, g + 1, white);
  G.cyl(P.x, P.z, 3.2, g + 1, g + 2, white);
  G.cyl(P.x, P.z, 1.5, g + 2, g + 7, gold);
  G.cyl(P.x, P.z, 0.8, g + 7, g + 10, gold);
  G.set(P.x, g + 10, P.z, tip); G.set(P.x - 1, g + 10, P.z - 1, tip);
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * TAU + TAU / 16;
    const x = Math.round(P.x + Math.cos(a) * 19.6), z = Math.round(P.z + Math.sin(a) * 19.6);
    G.box(x - 1, g, z - 1, x + 1, g + 5, z + 1, white);
    G.box(x - 1, g + 5, z - 1, x + 1, g + 6, z + 1, tip);
  }
  reserve(P.x, P.z, 23);
}

// ───────────────────────── Space elevator ─────────────────────────
function buildElevator() {
  const E = L.elevator, x = E.x, z = E.z, g = E.h;
  const white = gloss('#f6f4ef'), white2 = gloss('#dfe3ea'), gold = metal('#ffc85e'), cyan = glow('#6ff0ff', 2.8), warm = glow('#ffd590', 2.2), dk = col('#8f98a8');
  G.cyl(x, z, 17, g - 3, g, (a, b, c) => (((a >> 1) + (c >> 1)) & 1 ? white2 : col('#d3d7de', { j: 0.03 })));
  G.cyl(x, z, 14.5, g, g + 2, white);
  G.cyl(x, z, 14.5, g + 1, g + 2, cyan, 13.4);
  G.cyl(x, z, 11, g + 2, g + 4, white);
  G.cyl(x, z, 8, g + 4, g + 7, white2);
  G.cyl(x, z, 8.2, g + 5, g + 6, warm, 7.0);
  G.cyl(x, z, 5, g + 7, g + 10, white);
  // three sweeping buttresses meeting at the collar
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * TAU + 0.5;
    let prev = null;
    for (let s = 0; s <= 20; s++) {
      const u = s / 20;
      const rad = 15.5 * Math.pow(1 - u, 1.7) + 2.4;
      const p = [x + Math.cos(a) * rad, g + 1 + 26 * u, z + Math.sin(a) * rad];
      if (prev) G.line(prev, p, lerp(2.0, 1.0, u), white);
      if (s % 4 === 2) G.set(p[0] + Math.cos(a) * 1.6, p[1], p[2] + Math.sin(a) * 1.6, cyan);
      prev = p;
    }
  }
  G.cyl(x, z, 3.6, g + 22, g + 27, white);
  G.cyl(x, z, 4.4, g + 23, g + 24, gold, 3.0);
  G.cyl(x, z, 4.4, g + 26, g + 27, cyan, 3.0);
  G.cyl(x, z, 2.4, g + 27, g + 30, gold);
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * TAU;
    G.box(x + Math.cos(a) * 12.4 - 0.5, g + 4, z + Math.sin(a) * 12.4 - 0.5, x + Math.cos(a) * 12.4 + 0.5, g + 6, z + Math.sin(a) * 12.4 + 0.5, dk);
    G.set(x + Math.cos(a) * 12.4, g + 6, z + Math.sin(a) * 12.4, warm);
  }
  reserve(x, z, 19);

  const base = g + 29;
  const tether = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 900, 8, 1, true), new THREE.MeshBasicMaterial({ color: hdr('#eaf8ff', 1.55) }));
  tether.position.set(x, base + 450, z);
  const sheath = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 900, 12, 1, true), beamMaterial(0.12, 9, true));
  sheath.material.uniforms.len.value = 900;
  sheath.position.copy(tether.position);
  SCENE.add(tether, sheath);

  const pod = new VModel();
  const pw = gloss('#f8f6f2'), pg = metal('#ffc35a'), pc = glow('#8cecff', 2.4), pd = col('#6c7890');
  for (let y = -8; y < 8; y++) for (let a = -5; a < 5; a++) for (let b = -5; b < 5; b++) {
    const yy = y + 0.5, d = Math.hypot(a + 0.5, b + 0.5);
    const rr = 4.4 * Math.sqrt(Math.max(0, 1 - Math.pow(Math.abs(yy) / 8, 3)));
    if (d <= rr) pod.set(a, y, b, y === 1 || y === 2 ? pc : y === -4 || y === 4 ? pg : y < -6 || y > 5 ? pd : pw);
  }
  const NUP = 3, NDN = 2;
  const pods = new Inst(pod, 0.48, NUP + NDN);
  const podHalos = Array.from({ length: NUP + NDN }, () => halo('#8fe6ff', 0.9, 10, 0.55));
  const lo = base - 3, hi = 235, span = hi - lo;
  animate((t, p) => {
    for (let i = 0; i < NUP + NDN; i++) {
      const up = i < NUP;
      const u = up ? fract(i / NUP + p * (2 / NUP) + 0.06) : fract(1 - ((i - NUP) / NDN + p * (1 / NDN)) + 0.31);
      const y = lo + span * u;
      const s = smooth(0, 0.035, u);
      const dx = up ? 2.3 : -2.3;
      pods.put(i, x + dx, y, z, 0, 0, 0, s);
      podHalos[i].position.set(x + dx, y - (up ? 4 : -4), z + 1.5);
      podHalos[i].material.opacity = 0.55 * s;
    }
    pods.commit();
  });
}

// ───────────────────────── Arcology trees ─────────────────────────
const ARC_FALLS = [];   // thin waterfalls between platforms
const BALCONY = [];     // {x,y,z,ry}
const ARC_TOPS = [];
function buildArcology() {
  const white = gloss('#f7f3ea', 0.035), white2 = gloss('#e9e4da', 0.035), rim = gloss('#ffffff', 0.02), gold = metal('#f6c368'),
    win = glow('#ffc566', 2.0), win2 = glow('#ffe0a0', 1.7), winC = glow('#9fe8ff', 1.4), grass = col('#69c447'), grass2 = col('#86d34e'),
    trunkC = col('#7a523a');
  const leafSets = [
    ['#3fae43', '#59c24a', '#2f9a42'], ['#ff9ec2', '#ffb7d2', '#f77fae'], ['#f2c445', '#ffd96a', '#e5a82f'], ['#37b58f', '#54ccA2', '#2a9d7d'],
  ].map((s) => s.map((h) => col(h)));
  const flowers = ['#ffffff', '#c79bff', '#ffd24a', '#ff7fa8', '#ff8a4a'].map((h) => col(h, { j: 0.03 }));
  const vine = ['#4aa83f', '#6cc04a', '#3b8f3c'].map((h) => col(h));

  for (const t of ARCOLOGY) {
    const r = mulberry32(t.s * 977 + 3);
    const gy = Math.max(1, groundY(t.x, t.z));
    const H0 = t.h;
    const bend = () => r.range(-4.5, 4.5);
    const path = new THREE.CatmullRomCurve3([
      v3(t.x, gy - 3, t.z), v3(t.x + bend(), gy + H0 * 0.28, t.z + bend()), v3(t.x + bend(), gy + H0 * 0.56, t.z + bend()), v3(t.x + bend() * 0.6, gy + H0 * 0.86, t.z + bend() * 0.6),
    ]);
    const pts = path.getPoints(40);
    const rad = (u) => lerp(5.0, 2.5, Math.pow(u, 0.8));
    G.tube(pts, rad(0), rad(1), white);
    // flaring roots
    const nr = 5;
    for (let k = 0; k < nr; k++) {
      const a = (k / nr) * TAU + r();
      const ex = t.x + Math.cos(a) * r.range(7, 10), ez = t.z + Math.sin(a) * r.range(7, 10);
      const mid = [t.x + Math.cos(a) * 3.6, gy + 3.2, t.z + Math.sin(a) * 3.6];
      G.line([t.x + Math.cos(a), gy + 9, t.z + Math.sin(a)], mid, 1.8, white);
      G.line(mid, [ex, groundY(ex, ez) - 0.5, ez], 1.6, white2, 0.8);
    }
    // warm window slits spiralling up the trunk
    for (let y = gy + 4; y < gy + H0 * 0.86; y += 1) {
      const u = (y - gy) / (H0 * 0.86);
      const c = path.getPoint(clamp((y - gy + 3) / (H0 * 0.86 + 3), 0, 1));
      for (let k = 0; k < 5; k++) {
        const a = (k / 5) * TAU + y * 0.07 + t.s;
        if (mod(y + k * 2, 6) < 2.5) continue;
        for (let s = rad(u) + 2; s > 0; s -= 0.45) {
          const vx = c.x + Math.cos(a) * s, vz = c.z + Math.sin(a) * s;
          if (G.get(vx, y, vz)) { G.set(vx, y, vz, hash3(vx | 0, y, vz | 0) < 0.7 ? win : win2); break; }
        }
      }
    }

    const leaves = leafSets[[0, 1, 0, 3, 2, 0, 0][t.s - 1]];
    const levels = [0.4, 0.61, 0.81].map((f) => f * H0);
    const plats = [];
    let ang = r.range(0, TAU);
    levels.forEach((lv, li) => {
      ang += 2.75 + r.range(-0.25, 0.25);
      const y = Math.round(gy + lv + r.range(-2, 2));
      const out = r.range(10, 12) - li * 0.9;
      const base = path.getPoint(clamp((lv - 9 + 3) / (H0 * 0.86 + 3), 0.05, 1));
      const px = Math.round(base.x + Math.cos(ang) * out), pz = Math.round(base.z + Math.sin(ang) * out);
      const R = Math.max(5.0, r.range(6.4, 7.8) - li * 0.5);
      plats.push({ x: px, y, z: pz, R });
      const curve = new THREE.QuadraticBezierCurve3(base.clone(), v3(base.x + Math.cos(ang) * out * 0.75, base.y + 2, base.z + Math.sin(ang) * out * 0.75), v3(px, y - 2, pz));
      G.tube(curve.getPoints(14), 2.1, 1.35, white);
    });
    const top = pts[pts.length - 1];
    plats.push({ x: Math.round(top.x), y: Math.round(top.y) + 3, z: Math.round(top.z), R: 7.8, crown: true });

    plats.forEach((pl, li) => {
      const { x, y, z, R } = pl;
      G.cyl(x, z, R * 0.5, y - 4, y - 3, white2);
      G.cyl(x, z, R * 0.74, y - 3, y - 2, white);
      // glazed habitat band
      G.cyl(x, z, R * 0.9, y - 2, y, (a, b, c) => {
        const an = Math.atan2(c + 0.5 - z, a + 0.5 - x);
        const k = Math.floor((an + Math.PI) / TAU * R * 3.4);
        return k % 3 === 0 ? white : (hash3(k, b, li + t.s) < 0.72 ? (b === y - 1 ? win : win2) : winC);
      });
      G.cyl(x, z, R, y, y + 1, rim);
      G.cyl(x, z, R - 1.1, y, y + 1, (a, b, c) => (hash2(a, c) < 0.5 ? grass : grass2));
      G.cyl(x, z, R * 0.9 + 0.5, y - 1, y, gold, R * 0.9 - 0.4);
      // balustrade posts and balcony figures
      const nposts = Math.floor(R * 3);
      for (let k = 0; k < nposts; k++) {
        const a = (k / nposts) * TAU;
        const bx = x + Math.cos(a) * (R - 0.45), bz = z + Math.sin(a) * (R - 0.45);
        if (k % 2 === 0) G.set(bx, y + 1, bz, rim);
        else if (r() < 0.42) BALCONY.push({ x: x + Math.cos(a) * (R - 1.3), y: y + 1, z: z + Math.sin(a) * (R - 1.3), ry: Math.atan2(Math.cos(a), Math.sin(a)) });
      }
      // hanging gardens
      for (let k = 0; k < R * 6; k++) {
        if (r() < 0.5) continue;
        const a = (k / (R * 6)) * TAU;
        const hx = x + Math.cos(a) * (R + 0.2), hz = z + Math.sin(a) * (R + 0.2);
        const len = r.int(1, 4);
        const vc = r.pick(vine);
        for (let d = 0; d < len; d++) if (!G.get(hx, y - d, hz) || d === 0) G.set(hx, y - d, hz, r() < 0.1 ? r.pick(flowers) : vc);
      }
      // trees, shrubs and flowers on top
      const nt = Math.floor(R * 0.6);
      for (let k = 0; k < nt; k++) {
        const a = (k / nt) * TAU + r.range(-0.3, 0.3), d = r.range(R * 0.35, R * 0.72);
        const tx = x + Math.cos(a) * d, tz = z + Math.sin(a) * d;
        if (G.get(tx, y + 2, tz)) continue;
        const th = r.int(1, 3);
        G.box(tx, y + 1, tz, tx + 1, y + 1 + th, tz + 1, trunkC);
        G.ellipsoid(tx + 0.5, y + 1.8 + th, tz + 0.5, r.range(1.5, 2.4), r.range(1.4, 2.2), r.range(1.5, 2.4), (a2, b2, c2) => leaves[(hash3(a2, b2, c2) * 3) | 0]);
      }
      for (let k = 0; k < R * 3; k++) {
        const a = r.range(0, TAU), d = r.range(1, R - 1.4);
        const fx = x + Math.cos(a) * d, fz = z + Math.sin(a) * d;
        if (!G.get(fx, y + 1, fz)) G.set(fx, y + 1, fz, r() < 0.55 ? r.pick(flowers) : r.pick(vine));
      }
      if (pl.crown) {
        // crown dome with spire
        for (let dy = 0; dy < 6; dy++) {
          const rr = 4.4 * Math.sqrt(Math.max(0, 1 - (dy / 5.6) ** 2));
          G.cyl(x, z, rr, y + 1 + dy, y + 2 + dy, (a, b, c) => (dy === 1 || dy === 3 ? (hash3(a, b, c) < 0.6 ? win2 : winC) : white), dy < 5 ? rr - 1.5 : -1);
        }
        G.box(x, y + 6, z, x + 1, y + 11, z + 1, gold);
        G.set(x, y + 11, z, glow('#8ff4ff', 4));
        ARC_TOPS.push(v3(x, y + 11, z));
      }
    });
    // little waterfalls from level to level
    for (const [a, b] of [[2, 0], [3, 1]]) { // crown -> low platform, upper -> middle
      const hi = plats[a], low = plats[b];
      let dx = low.x - hi.x, dz = low.z - hi.z;
      const d = Math.hypot(dx, dz) || 1; dx /= d; dz /= d;
      // fall from the side facing the camera
      const fx = dx * 0.35, fz = 0.94;
      const fl = Math.hypot(fx, fz);
      const sx = hi.x + (fx / fl) * (hi.R + 0.6), sz = hi.z + (fz / fl) * (hi.R + 0.6);
      let ly = hi.y - 4;
      while (ly > gy && !G.get(sx + (fx / fl) * 1.4, ly, sz + (fz / fl) * 1.4)) ly--;
      ARC_FALLS.push({ from: v3(sx, hi.y + 0.8, sz), out: v3(fx / fl, 0, fz / fl), drop: hi.y - ly - 0.5, width: 1.9 });
    }
    reserve(t.x, t.z, 11);
  }
}

// ───────────────────────── Fusion temple ─────────────────────────
function buildFusion() {
  const F = L.fusion, x = F.x, z = F.z, g = F.h;
  const s1 = col('#6d6391', { j: 0.05 }), s2 = col('#5b537c', { j: 0.05 }), s3 = col('#e9ddd0', { j: 0.04 }), gold = metal('#efb54e'),
    white = gloss('#f8f4ee'), tip = glow('#ff5cf0', 3.2), vio = glow('#a46bff', 2.4), dk = col('#35304a');
  for (let dz = -24; dz <= 24; dz++) for (let dx = -24; dx <= 24; dx++) {
    const d = Math.hypot(dx + 0.5, dz + 0.5);
    if (d > F.r) continue;
    const a = Math.atan2(dz + 0.5, dx + 0.5);
    let c = (Math.floor(d / 3) + Math.floor((a + Math.PI) / TAU * 24)) & 1 ? s1 : s2;
    if (Math.abs(d - 22.2) < 0.7) c = s3;
    if (Math.abs(d - 17.5) < 0.55) c = gold;
    if (Math.abs(Math.sin(a * 6)) * d < 0.8 && d > 15 && d < 22) c = vio;
    for (let y = g - 4; y < g; y++) G.set(x + dx, y, z + dz, y === g - 1 ? c : s2);
  }
  G.cyl(x, z, 16.2, g, g + 1, s2);
  G.cyl(x, z, 14.9, g + 1, g + 2, dk);
  G.cyl(x, z, 15.2, g + 1, g + 2, gold, 14.0);
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * TAU + TAU / 24;
    const px = Math.round(x + Math.cos(a) * 20), pz = Math.round(z + Math.sin(a) * 20);
    G.box(px - 1, g, pz - 1, px + 1, g + 1, pz + 1, s3);
    G.box(px - 1, g + 1, pz - 1, px + 1, g + 7, pz + 1, white);
    G.box(px - 1, g + 7, pz - 1, px + 1, g + 8, pz + 1, gold);
    G.box(px - 1, g + 8, pz - 1, px + 1, g + 9, pz + 1, tip);
  }
  reserve(x, z, 24);

  const baseY = g + 2;
  const R = 14.6;
  // glass dome with white ribs
  const ribs = new VModel();
  const rs = 0.55;
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * TAU + TAU / 8;
    for (let s = 0; s <= 120; s++) {
      const el = (s / 120) * (Math.PI / 2) * 0.96;
      ribs.set((Math.cos(a) * Math.cos(el) * R) / rs, (Math.sin(el) * R) / rs, (Math.sin(a) * Math.cos(el) * R) / rs, white);
    }
  }
  for (let s = 0; s < 360; s++) {
    const a = (s / 360) * TAU;
    ribs.set((Math.cos(a) * R) / rs, 0, (Math.sin(a) * R) / rs, gold);
    ribs.set((Math.cos(a) * R) / rs, 1, (Math.sin(a) * R) / rs, gold);
    ribs.set((Math.cos(a) * R * 0.29) / rs, (R * 0.957) / rs, (Math.sin(a) * R * 0.29) / rs, gold);
  }
  modelMesh(ribs, rs, { origin: [x, baseY, z] });
  glassDome(x, baseY, z, R, { tint: '#cdb8ff', base: 0.02, rim: 0.5 });

  // tokamak: plasma torus, D-coils and central solenoid
  const ty = baseY + 6.6, TR = 8.2, tr = 2.7;
  const dev = new VModel();
  const steel = metal('#b9c1d4'), copper = metal('#e08a52'), vs = 0.5;
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * TAU + 0.2;
    for (let s = 0; s < 100; s++) {
      const b = (s / 90) * TAU;
      const cb = Math.cos(b), sb = Math.sin(b);
      const rr = TR + Math.sign(cb) * Math.pow(Math.abs(cb), 0.75) * 3.7;
      const yy = Math.sign(sb) * Math.pow(Math.abs(sb), 0.75) * 4.0;
      for (let w = -1; w <= 0; w++) {
        dev.set((Math.cos(a) * rr - Math.sin(a) * w * vs) / vs, (6.6 + yy) / vs, (Math.sin(a) * rr + Math.cos(a) * w * vs) / vs, s % 17 < 3 ? steel : copper);
      }
    }
    dev.line([Math.cos(a) * TR / vs, 0, Math.sin(a) * TR / vs], [Math.cos(a) * TR / vs, 2.8 / vs, Math.sin(a) * TR / vs], 1.1, dk);
  }
  dev.cyl(0, 0, 2.2 / vs, 0, 11.6 / vs, (a, b) => (b % 5 === 0 ? vio : steel));
  dev.cyl(0, 0, 3.0 / vs, 11.6 / vs, 12.2 / vs, gold);
  modelMesh(dev, vs, { origin: [x, baseY, z] });

  const plasmaMat = (halo_) => new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: halo_ ? THREE.AdditiveBlending : THREE.NormalBlending,
    uniforms: { phase: U.phase },
    vertexShader: `varying vec2 vUv; varying vec3 vN; varying vec3 vV;
      void main(){ vUv=uv; vec4 mv=modelViewMatrix*vec4(position,1.0); vV=-mv.xyz; vN=normalMatrix*normal; gl_Position=projectionMatrix*mv; }`,
    fragmentShader: `uniform float phase; varying vec2 vUv; varying vec3 vN; varying vec3 vV;
      void main(){
        float u=vUv.x*6.28318, v=vUv.y*6.28318, p=phase*6.28318;
        float a = sin(u*5.0 + v*2.0 - p*12.0 + 1.6*sin(u*3.0+p*5.0));
        float b = sin(u*11.0 - v*3.0 - p*19.0 + 2.0*sin(v*2.0+u*2.0-p*7.0));
        float n = 0.5+0.25*a+0.25*b;
        float d = abs(dot(normalize(vN),normalize(vV)));
        vec3 c = mix(vec3(0.42,0.10,1.0), vec3(1.0,0.12,0.82), smoothstep(0.15,0.85,n));
        c = mix(c, vec3(1.0,0.75,1.0), pow(n,5.0));
        ${halo_ ? 'gl_FragColor = vec4(c*pow(d,2.2)*0.55*(0.7+0.6*n), 1.0);' : 'gl_FragColor = vec4(c*(0.95+2.0*pow(n,3.0)), 1.0);'}
      }`,
  });
  const plasma = new THREE.Mesh(new THREE.TorusGeometry(TR, tr, 20, 96), plasmaMat(false));
  const plasmaHalo = new THREE.Mesh(new THREE.TorusGeometry(TR, tr * 1.75, 20, 96), plasmaMat(true));
  for (const m of [plasma, plasmaHalo]) { m.rotation.x = -Math.PI / 2; m.position.set(x, ty, z); m.renderOrder = 3; SCENE.add(m); }
  const glowS = halo('#c45cff', 0.9, 42, 0.5); glowS.position.set(x, ty, z);
  const light = new THREE.PointLight(0xd45cff, 900, 60, 1.9);
  light.position.set(x, ty + 3, z);
  SCENE.add(light);
  animate((t, p) => {
    const a = p * TAU;
    const k = 1 + 0.12 * Math.sin(a * 6) + 0.06 * Math.sin(a * 13);
    glowS.material.opacity = 0.45 * k;
    light.intensity = 900 * k;
    plasmaHalo.scale.setScalar(1 + 0.015 * Math.sin(a * 8));
  });
}
