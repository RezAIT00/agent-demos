/* =====================================================================
   A World is a complete diorama living inside a sphere of radius 100
   in its OWN coordinate space. Worlds never share a coordinate space:
   the camera is re-expressed in each world's frame with a similarity
   transform (translate + uniform scale + yaw), so precision stays
   perfect even though the innermost world is ~10^-6 the outer scale.
   ===================================================================== */
const R_WORLD = 100;
const RIG_POINTS = 6;
const GY = -18; /* ground level in every world */

class World {
  constructor(index, name, seed) {
    this.index = index; this.name = name; this.rng = new RNG(seed);
    this.scene = new THREE.Scene(); this.fx = new THREE.Scene();
    this.U = makeUniforms(); this.updaters = []; this.glowSets = []; this.pixUniforms = [];
    this.mats = {
      std: uberMat(this.U), anim: uberMat(this.U, { anim: true }), wind: uberMat(this.U, { wind: true }),
      cloth: uberMat(this.U, { cloth: true, side: THREE.DoubleSide }), double: uberMat(this.U, { side: THREE.DoubleSide }),
      local: uberMat(this.U, { localTex: true })
    };
    this.shadow = { anim: shadowMats(this.U, { anim: true }), wind: shadowMats(this.U, { wind: true }), cloth: shadowMats(this.U, { cloth: true }) };
    this.child = null;
    this.look = {
      exposure: 1, tint: [1, 1, 1], lift: [0, 0, 0], sat: 1, contrast: 1,
      hazeCol: [0.5, 0.6, 0.7], hazeSun: [0.9, 0.7, 0.5], hazeDensity: 0.002, hazeFalloff: 0.05, hazeStart: 10,
      sunDir: V3(0.4, 0.6, 0.5).normalize(), ao: 1, aoRadius: 0.9, bloom: 0.9, bloomThresh: 1.0, vignette: 0.28, envInt: 1,
      glintCol: [1, 0.95, 0.85]
    };
    this.animCount = 0;
  }
  /* add merged geometry */
  mesh(geo, mat = 'std', { cast = true, receive = true, parent = null, order = 0 } = {}) {
    const g = geo instanceof MB ? geo.geo() : geo;
    const m = new THREE.Mesh(g, typeof mat === 'string' ? this.mats[mat] : mat);
    m.castShadow = cast; m.receiveShadow = receive; m.renderOrder = order;
    if (mat === 'cloth') { m.customDepthMaterial = this.shadow.cloth.depth; m.customDistanceMaterial = this.shadow.cloth.dist; m.frustumCulled = false; }
    if (mat === 'anim') { m.customDepthMaterial = this.shadow.anim.depth; m.customDistanceMaterial = this.shadow.anim.dist; }
    (parent || this.scene).add(m); return m;
  }
  group(parent = null) { const g = new THREE.Group(); (parent || this.scene).add(g); return g; }
  onUpdate(f) { this.updaters.push(f); }
  sun(color, intensity, dir, { ext = 105, size = 4096, bias = -0.0004, nbias = 0.06, center = [0, GY + 6, 0], radius = 2.2 } = {}) {
    const L = new THREE.DirectionalLight(color, intensity);
    const d = V3(...dir).normalize();
    L.position.set(center[0] + d.x * 140, center[1] + d.y * 140, center[2] + d.z * 140);
    L.target.position.set(...center);
    L.castShadow = true;
    L.shadow.mapSize.set(size, size);
    const c = L.shadow.camera; c.left = -ext; c.right = ext; c.top = ext; c.bottom = -ext; c.near = 20; c.far = 290;
    L.shadow.bias = bias; L.shadow.normalBias = nbias; L.shadow.radius = radius;
    this.scene.add(L, L.target); this.look.sunDir = d; this.sunLight = L; return L;
  }
  hemi(sky, ground, intensity) { const h = new THREE.HemisphereLight(sky, ground, intensity); this.scene.add(h); return h; }
  point(color, intensity, x, y, z, dist = 30, decay = 2) { const p = new THREE.PointLight(color, intensity, dist, decay); p.position.set(x, y, z); this.scene.add(p); return p; }
  /* every world ends up with the same light set so compiled programs are shared */
  unifyLights() {
    let dirs = 0, hemis = 0, points = 0, lit = false;
    this.scene.traverse((o) => { if (o.isDirectionalLight) dirs++; else if (o.isHemisphereLight) hemis++; else if (o.isPointLight && !o.castShadow) points++; if (o.isMesh && o.material && o.material.isMeshStandardMaterial) lit = true; });
    if (!lit) return;
    if (dirs > 2 || hemis > 1 || points > RIG_POINTS) console.warn('light rig overflow', this.name, dirs, hemis, points);
    for (let i = dirs; i < 2; i++) { const L = new THREE.DirectionalLight(0x000000, 0); L.position.set(0, 50, 0); this.scene.add(L); }
    for (let i = hemis; i < 1; i++) this.scene.add(new THREE.HemisphereLight(0x000000, 0x000000, 0));
    for (let i = points; i < RIG_POINTS; i++) { const p = new THREE.PointLight(0x000000, 0, 1, 2); p.position.set(0, -90, 0); this.scene.add(p); }
  }
  update(t) { this.U.uTime.value = t; for (const u of this.updaters) u(t); for (const g of this.glowSets) { /* buffers flagged by owners */ } }
}

/* ---------- terrain disc + the geological underside seen through the glass ---------- */
function terrain(world, heightFn, colorFn, { R = 95.5, rings = 150, segs = 300, mat = M.GRASS, matFn = null } = {}) {
  const P = [], C = [], U = [], Mt = [], E = [], I = [];
  const col = new THREE.Color();
  for (let j = 0; j <= rings; j++) {
    const u = j / rings; const r = R * Math.pow(u, 1.12);
    for (let i = 0; i <= segs; i++) {
      const a = (i / segs) * TAU, x = Math.sin(a) * r, z = Math.cos(a) * r;
      const y = heightFn(x, z);
      P.push(x, y, z); U.push(x, z);
      colorFn(x, z, y, col); C.push(col.r, col.g, col.b);
      Mt.push(matFn ? matFn(x, z, y) : mat); E.push(1);
    }
  }
  const W = segs + 1;
  for (let j = 0; j < rings; j++) for (let i = 0; i < segs; i++) {
    const a = j * W + i, b = a + W, c = b + 1, d = a + 1;
    I.push(a, b, c, a, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  const pack = (uv, mt, em) => { const n = mt.length, D = new Float32Array(n * 4); for (let i = 0; i < n; i++) { D[i * 4] = uv[i * 2]; D[i * 4 + 1] = uv[i * 2 + 1]; D[i * 4 + 2] = mt[i]; D[i * 4 + 3] = em[i]; } return new THREE.BufferAttribute(D, 4); };
  g.setAttribute('uv2tmp', new THREE.Float32BufferAttribute(U, 2));
  /* material ids are per vertex: use flat selection per triangle to avoid id interpolation */
  g.setIndex(I);
  let geo = g;
  if (matFn) {
    geo = g.toNonIndexed(); const n = geo.attributes.position.count, mm = new Float32Array(n), ee = new Float32Array(n);
    const pa = geo.attributes.position.array;
    for (let i = 0; i < n; i += 3) {
      const cx = (pa[i * 3] + pa[i * 3 + 3] + pa[i * 3 + 6]) / 3, cz = (pa[i * 3 + 2] + pa[i * 3 + 5] + pa[i * 3 + 8]) / 3;
      const id = matFn(cx, cz, heightFn(cx, cz)); mm[i] = mm[i + 1] = mm[i + 2] = id; ee[i] = ee[i + 1] = ee[i + 2] = 1;
    }
    geo.setAttribute('aData', pack(geo.attributes.uv2tmp.array, mm, ee)); geo.deleteAttribute('uv2tmp');
    /* smooth normals computed on the indexed grid */
    g.computeVertexNormals(); const sm = g.toNonIndexed(); geo.setAttribute('normal', sm.attributes.normal);
  } else {
    geo.setAttribute('aData', pack(U, Mt, E)); geo.deleteAttribute('uv2tmp');
    geo.computeVertexNormals();
  }
  const mesh = new THREE.Mesh(geo, world.mats.std);
  mesh.receiveShadow = true; mesh.castShadow = false; world.scene.add(mesh);
  return mesh;
}

/* rocky "island" bowl that fills the lower part of the globe */
function underside(world, heightFn, { R = 95.5, c1 = 0x4a3a2c, c2 = 0x2c231d, depth = 58, seed = 4, veins = 0, veinCol = 0x66ffee } = {}) {
  const b = new MB(); const r = new RNG(seed);
  const rows = 26, segs = 120; const pts = [];
  for (let j = 0; j <= rows; j++) {
    const u = j / rows; const row = [];
    for (let i = 0; i <= segs; i++) {
      const a = ((i % segs) / segs) * TAU;
      let rad = R * Math.pow(Math.cos(u * Math.PI * 0.5), 0.78);
      const n = fbm(Math.sin(a) * 4 + seed + u * 5, Math.cos(a) * 4 + u * 9, 4);
      if (j > 0) rad *= 0.9 + n * 0.22 - (j % 4 === 0 ? 0.035 : 0);
      const edgeY = heightFn(Math.sin(a) * R, Math.cos(a) * R);
      let y = lerp(edgeY, GY - depth, Math.pow(u, 1.15)) + (j > 0 && j < rows ? (fbm(a * 9, u * 7 + seed, 3) - 0.5) * 7 * Math.sin(u * Math.PI) : 0);
      const lim = Math.sqrt(Math.max(98.6 * 98.6 - y * y, 1)); rad = Math.min(rad, lim);
      if (j === rows) rad = 0.01;
      row.push([Math.sin(a) * rad, y, Math.cos(a) * rad]);
    }
    pts.push(row);
  }
  for (let j = 0; j < rows; j++) {
    b.set(new THREE.Color(j % 5 < 2 ? c2 : c1).multiplyScalar(0.8 + 0.4 * hash2i(j, seed)), M.ROCK);
    b.grid([pts[j], pts[j + 1]], true, false);
  }
  /* hanging stalactites and glowing seams */
  for (let i = 0; i < 90; i++) {
    const j = r.int(3, rows - 3), k = r.int(0, segs - 1); const p = pts[j][k];
    b.set(c2, M.ROCK); b.push(); b.at(p[0] * 0.96, p[1], p[2] * 0.96); b.rx(Math.PI); b.cone(r.range(0.8, 2.8), r.range(3, 11), 6); b.pop();
    if (veins && r.chance(veins)) { b.set(veinCol, M.GLOW, 2.2); b.push(); b.at(p[0] * 1.004, p[1], p[2] * 1.004); b.rz(r.range(-0.6, 0.6)); b.cyl(0.35, 0.02, r.range(2, 6), 5); b.pop(); }
  }
  const m = world.mesh(b, 'double', { cast: false, receive: false });
  return m;
}

/* ---------- painted sky dome (inside surface of the globe) ---------- */
function makeSky(world, body, uniforms = {}, eye = [0, GY + 9, 0]) {
  const mat = new THREE.ShaderMaterial({
    uniforms: { uTime: world.U.uTime, uEye: { value: new THREE.Vector3(...eye) }, uEnvGain: { value: 1 }, ...uniforms },
    side: THREE.BackSide, depthWrite: false, depthTest: false,
    vertexShader: /* glsl */`varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: /* glsl */`
      uniform float uTime, uEnvGain; uniform vec3 uEye; varying vec3 vP; ${GLSL_NOISE}
      ${Object.keys(uniforms).map((k) => `uniform ${uniforms[k].value.isVector3 || uniforms[k].value.isColor ? 'vec3' : 'float'} ${k};`).join('\n')}
      void main(){ vec3 d=normalize(vP-uEye); vec3 col=vec3(0.); ${body} gl_FragColor=vec4(max(col,0.)*uEnvGain,1.); }`
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(99.4, 96, 64), mat);
  mesh.renderOrder = -1000; mesh.frustumCulled = false; world.scene.add(mesh); world.sky = mesh; return mesh;
}

/* image-based lighting generated from the painted sky */
function buildEnv(renderer, world, intensity = 1) {
  const s = new THREE.Scene(); const m = new THREE.Mesh(world.sky.geometry, world.sky.material); m.frustumCulled = false; s.add(m);
  const pm = new THREE.PMREMGenerator(renderer);
  const rt = pm.fromScene(s, 0.02, 1, 400);
  world.scene.environment = rt.texture; world.scene.environmentIntensity = intensity;
  pm.dispose();
}
