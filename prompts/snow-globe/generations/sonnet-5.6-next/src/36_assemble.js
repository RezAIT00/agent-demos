// ── material registry ────────────────────────────────────────────────────────
let MATS = null;
function makeMaterials(env) {
  const std = (opts, o, envI) => sgMaterial(Object.assign({ envMap: env, envMapIntensity: envI }, opts), o);
  const iceTex = iceTexture();
  const m = {
    matte: std({ roughness: 0.9, metalness: 0 }, { detail: 'grain' }, 0.35),
    wood: std({ roughness: 0.7, metalness: 0 }, { detail: 'wood' }, 0.4),
    bark: std({ roughness: 0.95, metalness: 0 }, { detail: 'bark' }, 0.25),
    plaster: std({ roughness: 0.94, metalness: 0 }, { detail: 'plaster' }, 0.3),
    stone: std({ roughness: 0.88, metalness: 0 }, { detail: 'stone' }, 0.35),
    snow: std({ roughness: 0.7, metalness: 0, color: 0xe8edf6 }, { detail: 'snow', sparkle: true }, 0.4),
    ground: std({ roughness: 0.74, metalness: 0, color: 0xe4eaf6 }, { detail: 'snow', sparkle: true, skirt: true, key: 'g' }, 0.36),
    needles: std({ roughness: 0.82, metalness: 0, side: THREE.DoubleSide }, { detail: 'none' }, 0.35),
    cloth: std({ roughness: 0.98, metalness: 0, side: THREE.DoubleSide }, { detail: 'fabric' }, 0.3),
    cloth2: std({ roughness: 0.98, metalness: 0, side: THREE.DoubleSide }, { detail: 'fabric', key: 'c2' }, 0.3),
    fur: std({ roughness: 0.93, metalness: 0 }, { detail: 'fur' }, 0.35),
    metal: std({ roughness: 0.3, metalness: 0.88 }, { detail: 'none' }, 1.35),
    iron: std({ roughness: 0.44, metalness: 0.62 }, { detail: 'grain', key: 'i' }, 0.9),
    gloss: std({ roughness: 0.27, metalness: 0.04 }, { detail: 'none' }, 0.85),
    gloss2: std({ roughness: 0.55, metalness: 0.0 }, { detail: 'grain', key: 'g2' }, 0.5),
    bauble: std({ roughness: 0.14, metalness: 0.84 }, { detail: 'none' }, 1.7),
    ice: std({ roughness: 0.07, metalness: 0.28, map: iceTex }, { detail: 'none', key: 'ice' }, 1.5),
    icicle: std({ roughness: 0.06, metalness: 0.15, transparent: true, opacity: 0.82, emissive: 0x6a96c8, emissiveIntensity: 0.22 }, { detail: 'none', key: 'icicle' }, 2.2),
    glow: sgGlow({}),
    winglow: sgGlow({ map: TEX.windows }),
    stained: sgGlow({ map: TEX.stained }),
    clock: sgGlow({ map: TEX.clock }),
  };
  m.winglow.color.setScalar(2.5);
  m.stained.color.setScalar(2.3);
  m.clock.color.setScalar(1.05);
  m.snow.userData.snow = true;
  m.icicle.userData.noCast = true;
  m.ground.userData.noCast = false;
  return m;
}

// ── ambient occlusion baked per vertex against a voxelised copy of the village ─
function bakeAO(meshes) {
  const N = 200, cell = 2 / N;
  const occ = new Uint8Array(N * N * N);
  const mark = (x, y, z) => {
    const i = ((x + 1) / cell) | 0, j = ((y + 1) / cell) | 0, k = ((z + 1) / cell) | 0;
    if (i >= 0 && j >= 0 && k >= 0 && i < N && j < N && k < N) occ[i + N * (j + N * k)] = 1;
  };
  for (const m of meshes) {
    if (m.name === 'icicle') continue;
    const p = m.geometry.attributes.position.array, ix = m.geometry.index.array;
    for (let t = 0; t < ix.length; t += 3) {
      const a = ix[t] * 3, b = ix[t + 1] * 3, c = ix[t + 2] * 3;
      const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2];
      const vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2];
      const L = Math.sqrt(Math.max(ux * ux + uy * uy + uz * uz, vx * vx + vy * vy + vz * vz));
      const n = Math.min(24, Math.ceil(L / (cell * 0.9)));
      if (n <= 1) { mark(p[a] + (ux + vx) / 3, p[a + 1] + (uy + vy) / 3, p[a + 2] + (uz + vz) / 3); continue; }
      for (let i = 0; i <= n; i++) for (let j = 0; j <= n - i; j++) {
        const s = i / n, q = j / n;
        mark(p[a] + ux * s + vx * q, p[a + 1] + uy * s + vy * q, p[a + 2] + uz * s + vz * q);
      }
    }
  }
  const dirs = [];
  const R = mulberry32(4242);
  for (let i = 0; i < 18; i++) {
    const u1 = (i + 0.5) / 18, u2 = (i * 0.618034 + R() * 0.02) % 1;
    const r = Math.sqrt(u1), th = u2 * TAU;
    dirs.push([r * Math.cos(th), Math.sqrt(1 - u1), r * Math.sin(th)]);
  }
  const steps = [1.8, 2.9, 4.4, 6.4, 9.0, 12.2];
  const at = (x, y, z) => {
    const i = ((x + 1) / cell) | 0, j = ((y + 1) / cell) | 0, k = ((z + 1) / cell) | 0;
    if (i < 0 || j < 0 || k < 0 || i >= N || j >= N || k >= N) return 0;
    return occ[i + N * (j + N * k)];
  };
  for (const m of meshes) {
    const p = m.geometry.attributes.position.array, nr = m.geometry.attributes.normal.array;
    const n = p.length / 3;
    const ao = new Float32Array(n);
    const isNeedle = m.name === 'needles';
    for (let v = 0; v < n; v++) {
      const nx = nr[v * 3], ny = nr[v * 3 + 1], nz = nr[v * 3 + 2];
      // tangent frame around the normal
      let tx, ty, tz;
      if (Math.abs(ny) < 0.9) { tx = -nz; ty = 0; tz = nx; } else { tx = 0; ty = nz; tz = -ny; }
      const tl = Math.hypot(tx, ty, tz) || 1; tx /= tl; ty /= tl; tz /= tl;
      const bx = ny * tz - nz * ty, by = nz * tx - nx * tz, bz = nx * ty - ny * tx;
      const ox = p[v * 3] + nx * cell * 1.2, oy = p[v * 3 + 1] + ny * cell * 1.2, oz = p[v * 3 + 2] + nz * cell * 1.2;
      let sum = 0;
      for (let d = 0; d < dirs.length; d++) {
        const D = dirs[d];
        const dx = tx * D[0] + nx * D[1] + bx * D[2], dy = ty * D[0] + ny * D[1] + by * D[2], dz = tz * D[0] + nz * D[1] + bz * D[2];
        for (let s = 0; s < steps.length; s++) {
          const l = steps[s] * cell;
          if (at(ox + dx * l, oy + dy * l, oz + dz * l)) { sum += 1 - s / (steps.length + 1.2); break; }
        }
      }
      const o = sum / dirs.length;
      ao[v] = clamp(1.04 - o * (isNeedle ? 0.78 : 0.96), isNeedle ? 0.34 : 0.2, 1);
    }
    m.geometry.setAttribute('aAO', new THREE.BufferAttribute(ao, 1));
  }
}

// ── signed distance field for the snow (globe-local) ─────────────────────────
const SDF_N = 112;
let SDF = null;
function primSDF(c, x, y, z) {
  switch (c.type) {
    case 'sphere': return Math.hypot(x - c.p[0], y - c.p[1], z - c.p[2]) - c.r;
    case 'capsule': {
      const a = c.a, b = c.b;
      const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2];
      const px = x - a[0], py = y - a[1], pz = z - a[2];
      const h = clamp((px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz), 0, 1);
      return Math.hypot(px - bx * h, py - by * h, pz - bz * h) - c.r;
    }
    case 'cone': {
      const q = Math.hypot(x - c.p[0], z - c.p[2]), yy = y - c.p[1];
      const len = Math.hypot(c.h, c.r1 - c.r2);
      const side = ((q - c.r1) * c.h + yy * (c.r1 - c.r2)) / len;
      return Math.max(side, -yy, yy - c.h);
    }
    case 'box': {
      const e = c.inv;
      const lx = e[0] * x + e[4] * y + e[8] * z + e[12], ly = e[1] * x + e[5] * y + e[9] * z + e[13], lz = e[2] * x + e[6] * y + e[10] * z + e[14];
      const qx = Math.abs(lx) - c.h[0] + c.round, qy = Math.abs(ly) - c.h[1] + c.round, qz = Math.abs(lz) - c.h[2] + c.round;
      return Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0) - c.round;
    }
    case 'roof': {
      const e = c.inv;
      const lx = e[0] * x + e[4] * y + e[8] * z + e[12], ly = e[1] * x + e[5] * y + e[9] * z + e[13], lz = e[2] * x + e[6] * y + e[10] * z + e[14];
      const len = Math.hypot(c.rise, c.halfSpan);
      const slope = (Math.abs(lz) * c.rise + ly * c.halfSpan - c.rise * c.halfSpan) / len;
      return Math.max(slope, -ly, Math.abs(lx) - c.halfLen);
    }
  }
  return 1;
}
function primBounds(c) {
  if (c.type === 'sphere') return [c.p[0] - c.r, c.p[1] - c.r, c.p[2] - c.r, c.p[0] + c.r, c.p[1] + c.r, c.p[2] + c.r];
  if (c.type === 'cone') { const r = Math.max(c.r1, c.r2); return [c.p[0] - r, c.p[1], c.p[2] - r, c.p[0] + r, c.p[1] + c.h, c.p[2] + r]; }
  if (c.type === 'capsule') return [0, 1, 2].map((k) => Math.min(c.a[k], c.b[k]) - c.r).concat([0, 1, 2].map((k) => Math.max(c.a[k], c.b[k]) + c.r));
  const ext = c.type === 'box' ? [[-c.h[0], c.h[0]], [-c.h[1], c.h[1]], [-c.h[2], c.h[2]]] : [[-c.halfLen, c.halfLen], [0, c.rise], [-c.halfSpan, c.halfSpan]];
  const box = new THREE.Box3();
  for (const x of ext[0]) for (const y of ext[1]) for (const z of ext[2]) box.expandByPoint(V3(x, y, z).applyMatrix4(c.m));
  return [box.min.x, box.min.y, box.min.z, box.max.x, box.max.y, box.max.z];
}
function buildSDF() {
  const N = SDF_N, h = 2 / (N - 1);
  SDF = new Float32Array(N * N * N);
  for (let k = 0; k < N; k++) for (let i = 0; i < N; i++) {
    const x = -1 + i * h, z = -1 + k * h;
    const r = Math.hypot(x, z);
    const gh = r < 0.87 ? groundH(x, z) : -0.56;
    for (let j = 0; j < N; j++) SDF[i + N * (j + N * k)] = (-1 + j * h - gh) * 0.86;
  }
  const margin = 0.07;
  for (const c of COLL) {
    if (c.m) c.inv = c.m.clone().invert().elements;
    const b = primBounds(c);
    const i0 = clamp(Math.floor((b[0] - margin + 1) / h), 0, N - 1), i1 = clamp(Math.ceil((b[3] + margin + 1) / h), 0, N - 1);
    const j0 = clamp(Math.floor((b[1] - margin + 1) / h), 0, N - 1), j1 = clamp(Math.ceil((b[4] + margin + 1) / h), 0, N - 1);
    const k0 = clamp(Math.floor((b[2] - margin + 1) / h), 0, N - 1), k1 = clamp(Math.ceil((b[5] + margin + 1) / h), 0, N - 1);
    for (let k = k0; k <= k1; k++) for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const d = primSDF(c, -1 + i * h, -1 + j * h, -1 + k * h);
      const o = i + N * (j + N * k);
      if (d < SDF[o]) SDF[o] = d;
    }
  }
}
function sdfAt(x, y, z) {
  const N = SDF_N, s = (N - 1) * 0.5;
  let fx = (x + 1) * s, fy = (y + 1) * s, fz = (z + 1) * s;
  fx = fx < 0 ? 0 : fx > N - 1.001 ? N - 1.001 : fx;
  fy = fy < 0 ? 0 : fy > N - 1.001 ? N - 1.001 : fy;
  fz = fz < 0 ? 0 : fz > N - 1.001 ? N - 1.001 : fz;
  const i = fx | 0, j = fy | 0, k = fz | 0;
  const tx = fx - i, ty = fy - j, tz = fz - k;
  const o = i + N * (j + N * k), NN = N * N;
  const a = SDF[o] + (SDF[o + 1] - SDF[o]) * tx, b = SDF[o + N] + (SDF[o + N + 1] - SDF[o + N]) * tx;
  const c = SDF[o + NN] + (SDF[o + NN + 1] - SDF[o + NN]) * tx, d = SDF[o + NN + N] + (SDF[o + NN + N + 1] - SDF[o + NN + N]) * tx;
  const e = a + (b - a) * ty, f = c + (d - c) * ty;
  return e + (f - e) * tz;
}

// ── soft additive halos around lamps (inside the globe, warped too) ──────────
function makeHalo(color, size, intensity) {
  const mat = new THREE.ShaderMaterial({
    uniforms: Object.assign({ uColor: { value: COL(color) }, uSize: { value: size }, uInt: { value: intensity } }, WARP),
    transparent: true, depthWrite: false, blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    vertexShader: GLSL_WARP + /* glsl */`
      uniform float uSize; varying vec2 vUv;
      void main() {
        vUv = position.xy;
        vec3 c = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
        vec3 w = sgWarp(c + normalize(uWarpCam - c) * 0.012);
        vec4 mv = viewMatrix * vec4(w, 1.0);
        mv.xy += position.xy * uSize * 1.25;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uColor; uniform float uInt; varying vec2 vUv;
      void main() {
        float r = length(vUv);
        float a = exp(-r * r * 7.0) * 0.75 + exp(-r * r * 40.0) * 0.5;
        a *= smoothstep(1.0, 0.7, r);
        gl_FragColor = vec4(uColor * uInt * a, 0.0);
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 6;
  mesh.userData.noAO = true;
  return mesh;
}

// ── put the village together ─────────────────────────────────────────────────
function buildVillage(env) {
  const village = new THREE.Group();
  makeBuildingTextures();
  MATS = makeMaterials(env);
  prepareBoughs();
  const B = new Builder();
  buildGround(B);
  buildPondAndStream(B);
  buildTrack(B);
  buildCottage(B);
  buildChapel(B);
  PINES.forEach(([x, z, H, R], i) => pineTree(B, x, z, H * 1.1, R * 1.02, 2000 + i * 17));
  pineTree(B, -0.566, 0.142, 0.315, 0.088, 2999, 0.37);   // the fox's tree
  christmasTree(B);
  buildBridge(B);
  buildFence(B);
  buildSnowman(B, village);
  buildLamp(B, village);
  buildStringLights(B);
  buildScatter(B);
  const statics = B.build(MATS);
  for (const m of statics.children) {
    if (['stone', 'plaster', 'wood', 'snow', 'gloss', 'cloth', 'cloth2', 'iron', 'winglow', 'stained', 'clock', 'ice', 'ground', 'glow', 'matte'].includes(m.name)) {
      m.geometry = tessellate(m.geometry, 0.048);
    }
  }
  village.add(statics);
  bakeAO(statics.children.filter((m) => !m.material.isMeshBasicMaterial));

  buildCardinal(village);
  buildFox(village);
  buildReindeer(village);
  buildSledChild(village);
  buildSkaters(village);
  buildTrain(village);
  buildBulbs(village);

  // star on the Christmas tree
  const starPts = [];
  for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU + PI / 2, r = i % 2 ? 0.0115 : 0.0285; starPts.push([Math.cos(a) * r, Math.sin(a) * r]); }
  const starMat = sgGlow({});
  const star = new THREE.Mesh(colorize(Gprism(starPts, 0.0085, 0.0022), new THREE.Color(1.0, 0.7, 0.22)), starMat);
  star.position.copy(PLACE.xmas.star).add(V3(0, 0.014, 0));
  star.frustumCulled = false;
  village.add(star);
  const starHalo = makeHalo(0xffb44a, 0.085, 0.75);
  star.add(starHalo);
  ANIM.push((t) => {
    star.rotation.y = Math.sin(t * 0.7) * 0.35;
    starMat.color.setScalar(5.2 + 0.9 * Math.sin(t * 2.4) + 0.5 * Math.sin(t * 5.7));
  });
  // lamp, headlamp and door halos
  const lampHalo = makeHalo(0xff9a30, 0.09, 0.55);
  lampHalo.position.set(0, -0.04, 0);
  PLACE.lamp.pivot.add(lampHalo);
  const headHalo = makeHalo(0xffd08a, 0.07, 0.8);
  village.add(headHalo);
  ANIM.push(() => { if (VLIGHTS.headlamp) headHalo.position.copy(VLIGHTS.headlamp); });
  const doorHalo = makeHalo(0xff9a30, 0.045, 0.45);
  doorHalo.position.copy(VLIGHTS.cottageDoor);
  village.add(doorHalo);

  // chapel clock hands and bell
  const hands = [];
  for (const CM of PLACE.chapel.clocks) {
    const holder = new THREE.Group();
    CM.decompose(holder.position, holder.quaternion, holder.scale);
    village.add(holder);
    const hand = (len, w, color, z) => {
      const p = new THREE.Group(); p.position.z = z; holder.add(p);
      rig((b) => { b.add('iron', Gbox(w, len, 0.0007), color, M4([0, len / 2 - len * 0.12, 0])); b.add('iron', Gcone(w * 1.3, w * 3.2, 4), color, M4([0, len * 0.9, 0], [0, 0, 0], [1, 1, 0.3])); }, p);
      return p;
    };
    const hr = hand(0.0178, 0.0024, 0x1c130a, 0.0042);
    const mn = hand(0.0262, 0.0016, 0x1c130a, 0.0052);
    const sc = hand(0.0265, 0.00065, 0x9a1014, 0.0062);
    rig((b) => b.add('metal', Gsph(0.0026, 10, 8), 0xe5b648, M4([0, 0, 0.0065])), holder);
    hands.push({ hr, mn, sc });
  }
  ANIM.push((t) => {
    for (const h of hands) {
      const minutes = 11 * 60 + 52.6 + t / 60;
      h.hr.rotation.z = -(minutes / 720) * TAU;
      h.mn.rotation.z = -((minutes % 60) / 60) * TAU;
      const s = t + 17, k = Math.floor(s), f = s - k;
      h.sc.rotation.z = -((k + Math.min(1, f * 7)) / 60) * TAU;
    }
  });
  const bell = new THREE.Group();
  PLACE.chapel.bellM.decompose(bell.position, bell.quaternion, bell.scale);
  village.add(bell);
  const bellSwing = new THREE.Group(); bell.add(bellSwing);
  rig((b) => {
    b.add('metal', Glathe([[0.0001, 0.001], [0.006, 0], [0.0105, -0.006], [0.0118, -0.02], [0.0145, -0.032], [0.0205, -0.0405], [0.019, -0.042], [0.0135, -0.037], [0.0001, -0.024]], 28), 0xd29a3a, M4([0, -0.004, 0]));
    b.add('metal', Gtorus(0.0045, 0.0014, 6, 16), 0xb98630, M4([0, -0.001, 0]));
    b.add('iron', Gsph(0.0046, 10, 8), 0x2a1c10, M4([0, -0.044, 0]));
  }, bellSwing);
  ANIM.push((t, s) => { bellSwing.rotation.x = 0.1 * Math.sin(t * 2.6) + (s ? s.swayZ * 0.6 : 0); bellSwing.rotation.z = s ? s.swayX * 0.7 : 0; });

  ensureAO(village);
  village.traverse((o) => { if (o.isMesh) { o.frustumCulled = false; if (o.material.userData.noCast) o.castShadow = false; else if (!o.material.isShaderMaterial) { o.castShadow = true; o.receiveShadow = true; } } });
  buildSDF();
  return village;
}
