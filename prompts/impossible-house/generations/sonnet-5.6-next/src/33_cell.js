// ---------------------------------------------------------------- noise texture + Cell
function makeNoiseTexture(size = 512) {
  const data = new Uint8Array(size * size * 4);
  for (let ch = 0; ch < 4; ch++) {
    const r = rng(9001 + ch * 77);
    const acc = new Float32Array(size * size);
    let amp = 1, total = 0;
    for (const cells of [8, 16, 32, 64, 128, 256]) {
      const lat = new Float32Array(cells * cells).map(() => r());
      const step = cells / size;
      for (let y = 0; y < size; y++) {
        const fy = y * step, y0 = Math.floor(fy), ty = fy - y0, sy = ty * ty * (3 - 2 * ty);
        const r0 = (y0 % cells) * cells, r1 = ((y0 + 1) % cells) * cells;
        for (let x = 0; x < size; x++) {
          const fx = x * step, x0 = Math.floor(fx), tx = fx - x0, sx = tx * tx * (3 - 2 * tx);
          const a = lat[r0 + (x0 % cells)], b = lat[r0 + ((x0 + 1) % cells)];
          const c = lat[r1 + (x0 % cells)], d = lat[r1 + ((x0 + 1) % cells)];
          acc[y * size + x] += amp * (a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy);
        }
      }
      total += amp; amp *= 0.56;
    }
    for (let i = 0; i < size * size; i++) data[i * 4 + ch] = clamp(0.5 + (acc[i] / total - 0.5) * 1.75) * 255;
  }
  const t = new THREE.DataTexture(data, size, size, THREE.RGBAFormat, THREE.UnsignedByteType);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true;
  return t;
}

const GU = {                                 // uniforms shared by every material
  uNoise: { value: null }, uTime: { value: 0 }, uViewH: { value: 1080 },
  uClip: { value: new THREE.Vector4(0, 0, 0, 1) }, uBoxOn: { value: 0 },
  uBoxMin: { value: V3() }, uBoxMax: { value: V3() },
};

const emptyProbe = () => {
  const t = new THREE.Data3DTexture(new Float32Array(6 * 4), 6, 1, 1);
  t.type = THREE.FloatType; t.needsUpdate = true; return t;
};

class Cell {
  constructor(name, o) {
    this.name = name; this.o = o;
    this.g = new GB();
    this.solid = new THREE.Scene(); this.fx = new THREE.Scene();
    this.solid.matrixWorldAutoUpdate = true;
    const sun = o.sunDir.clone().normalize();
    this.sunDir = sun;
    this.u = {
      uSunDir: { value: sun }, uSunCol: { value: o.sunCol }, uSkyZen: { value: o.sky.zen }, uSkyHor: { value: o.sky.hor },
      uSkyGnd: { value: o.sky.gnd }, uSkyMode: { value: o.sky.mode || 0 },
      uShadowMap: { value: null }, uShadowMat: { value: M4() }, uShadowPar: { value: new THREE.Vector4(1, 1, 0.014, 0) },
      uProbe: { value: emptyProbe() }, uProbeMin: { value: V3() }, uProbeInv: { value: V3(1, 1, 1) }, uProbeRes: { value: V3(1, 1, 1) },
      uShaftN: { value: 0 }, uShaftW2L: { value: Array.from({ length: MAX_SHAFTS }, () => M4()) },
      uShaftP: { value: Array.from({ length: MAX_SHAFTS }, () => new THREE.Vector4()) },
      uShaftCol: { value: o.shaftCol || new THREE.Color(1.0, 0.72, 0.42) },
      uHaze: { value: o.haze || new THREE.Vector4(0, 0, 0, 0) },
    };
    this.materials = []; this.cache = {};
    this.casters = []; this.updates = []; this.lamps = []; this.shafts = [];
    this.portals = []; this.minis = [];
    this.proxies = [];                       // extra boxes that only the GI bake sees
    this.skyEnabled = true;
    this.staticMeshes = [];
  }

  // ---- materials -------------------------------------------------------------
  makeMat(vs, fs, { defines = {}, uniforms = {}, side = THREE.FrontSide, transparent = false, depthWrite = true, blending = 'none' } = {}) {
    const m = new THREE.ShaderMaterial({
      vertexShader: vs, fragmentShader: fs, defines, side, depthWrite,
      uniforms: Object.assign({}, GU, this.u, uniforms),
    });
    m.transparent = transparent;
    if (blending === 'none') m.blending = THREE.NoBlending;
    else {
      m.blending = THREE.CustomBlending;
      m.blendEquation = THREE.AddEquation;
      m.blendSrc = THREE.OneFactor;
      m.blendDst = blending === 'add' ? THREE.OneFactor : THREE.OneMinusSrcAlphaFactor;
      m.blendSrcAlpha = THREE.ZeroFactor;       // keep the apparent-distance channel intact
      m.blendDstAlpha = THREE.OneFactor;
    }
    this.materials.push(m);
    return m;
  }
  surfaceMat({ probe = false, warp = false, side = THREE.FrontSide } = {}) {
    const key = `s${probe}${warp}${side}`;
    if (!this.cache[key]) {
      const defines = {};
      if (probe) defines.USE_PROBE = '';
      if (warp) defines.WARP = '';
      this.cache[key] = this.makeMat(SURFACE_VS, SURFACE_FS, { defines, side });
    }
    return this.cache[key];
  }
  depthMat(vs, defines = {}, uniforms = {}) {
    const m = new THREE.ShaderMaterial({
      vertexShader: vs, fragmentShader: DEPTH_FS, defines, side: THREE.DoubleSide,
      uniforms: Object.assign({}, GU, this.u, uniforms),
    });
    m.colorWrite = false;
    return m;
  }
  addCaster(mesh, dm) {
    if (!this.cache.depthSurf) this.cache.depthSurf = this.depthMat(SURFACE_VS);
    this.casters.push({ mesh, depth: dm || this.cache.depthSurf });
  }

  // ---- meshes ----------------------------------------------------------------
  finish() {                                  // static architecture, receives baked per-vertex light
    const geo = this.g.geometry();
    const mesh = new THREE.Mesh(geo, this.surfaceMat());
    mesh.frustumCulled = false;
    this.solid.add(mesh); this.addCaster(mesh);
    this.staticMeshes.unshift(mesh);
    this.shaftUniforms();
  }
  staticExtra(builder) {                      // more baked architecture, built separately
    const mesh = new THREE.Mesh(builder.geometry(), this.surfaceMat());
    mesh.frustumCulled = false;
    this.solid.add(mesh); this.addCaster(mesh);
    this.staticMeshes.push(mesh);
    return mesh;
  }
  warped(builder) {                           // static but view-warped pieces, also baked
    const mesh = new THREE.Mesh(builder.geometry(), this.surfaceMat({ warp: true }));
    mesh.frustumCulled = false;
    this.solid.add(mesh); this.addCaster(mesh);
    this.staticMeshes.push(mesh);
    return mesh;
  }
  dyn(builder, { cast = true, parent = null, side = THREE.FrontSide } = {}) {
    const mesh = new THREE.Mesh(builder.isBufferGeometry ? builder : builder.geometry(), this.surfaceMat({ probe: true, side }));
    (parent || this.solid).add(mesh);
    if (cast) this.addCaster(mesh);
    return mesh;
  }
  foliage(geo, items, { sway = 0.012, cast = true } = {}) {
    if (!items.length) return null;
    const uniforms = { uSway: { value: sway } };
    const mat = this.makeMat(FOLIAGE_VS, FOLIAGE_FS, { uniforms, side: THREE.DoubleSide });
    const g = geo.clone();
    const leaf = new Float32Array(items.length * 4);
    const mesh = new THREE.InstancedMesh(g, mat, items.length);
    items.forEach((it, i) => {
      mesh.setMatrixAt(i, it.m);
      mesh.setColorAt(i, it.c);
      leaf.set([it.sway ?? 1, it.phase ?? 0, 0, it.trans ?? 0.5], i * 4);
    });
    g.setAttribute('aLeaf', new THREE.InstancedBufferAttribute(leaf, 4));
    mesh.frustumCulled = false;
    this.solid.add(mesh);
    if (cast) this.addCaster(mesh, this.depthMat(FOLIAGE_VS, {}, uniforms));
    return mesh;
  }
  water(geo, { flow = 0, ripple = 0.012, foam = 0, opacity = 0.45, warp = false } = {}) {
    const rings = Array.from({ length: 8 }, () => new THREE.Vector4());
    const uniforms = { uWater: { value: new THREE.Vector4(flow, ripple, foam, opacity) }, uRings: { value: rings }, uRingN: { value: 0 } };
    const mat = this.makeMat(WATER_VS, WATER_FS, { uniforms, transparent: true, depthWrite: false, blending: 'over', side: THREE.DoubleSide, defines: warp ? { WARP: '' } : {} });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false;
    this.fx.add(mesh);
    return mesh;
  }
  fall(geo) {
    const uniforms = { uWater: { value: new THREE.Vector4() } };
    const mat = this.makeMat(WATER_VS, FALL_FS, { uniforms, transparent: true, depthWrite: false, blending: 'over', side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false; mesh.renderOrder = 2;
    this.fx.add(mesh);
    return mesh;
  }
  spray(particles, { grav = 3.5, soft = 0 } = {}) {
    // particles: {p:Vector3, v:Vector3, phase, cycles, size, alpha}
    const n = particles.length;
    const pos = new Float32Array(n * 3), vel = new Float32Array(n * 3), seed = new Float32Array(n * 4);
    particles.forEach((q, i) => {
      pos.set([q.p.x, q.p.y, q.p.z], i * 3); vel.set([q.v.x, q.v.y, q.v.z], i * 3);
      seed.set([q.phase, q.cycles, q.size, q.alpha], i * 4);
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aVel', new THREE.BufferAttribute(vel, 3));
    g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 4));
    const uniforms = { uGrav: { value: grav }, uSoft: { value: soft } };
    const mat = this.makeMat(SPRAY_VS, SPRAY_FS, { uniforms, transparent: true, depthWrite: false, blending: 'over' });
    const pts = new THREE.Points(g, mat);
    pts.frustumCulled = false; pts.renderOrder = 3;
    this.fx.add(pts);
    return pts;
  }

  // ---- light shafts ------------------------------------------------------------
  // A beam entering through the window rectangle (origin p0, edges ex, ey) and running along -sunDir.
  shaft({ p0, ex, ey, len = 0, floor = 0, kind = 0, density = 0.06, across = 0, transoms = 0, motes = 140 }) {
    const L = len || Math.max(0.5, (p0.y + ey.y - floor) / Math.max(0.15, this.sunDir.y));
    const ez = this.sunDir.clone().multiplyScalar(-L);
    const l2w = basisM(p0, ex, ey, ez);
    this.shafts.push({ l2w, w2l: l2w.clone().invert(), p: new THREE.Vector4(kind, density, across, transoms), motes });
  }
  shaftUniforms() {
    const n = Math.min(MAX_SHAFTS, this.shafts.length);
    this.u.uShaftN.value = n;
    for (let i = 0; i < n; i++) {
      this.u.uShaftW2L.value[i].copy(this.shafts[i].w2l);
      this.u.uShaftP.value[i].copy(this.shafts[i].p);
    }
    const r = rng(500 + this.name.length * 13);
    const pos = [], mote = [];
    for (let i = 0; i < n; i++) {
      for (let k = 0; k < this.shafts[i].motes; k++) {
        pos.push(r(), r() * 0.9 + 0.03, r());
        mote.push(i, r() * TAU, 0.0035 + Math.pow(r(), 3) * 0.0075, r() < 0.5 ? 1 : 2);
      }
    }
    if (!pos.length) return;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('aMote', new THREE.Float32BufferAttribute(mote, 4));
    const mat = this.makeMat(DUST_VS, DUST_FS, { transparent: true, depthWrite: false, blending: 'add' });
    const pts = new THREE.Points(g, mat);
    pts.frustumCulled = false; pts.renderOrder = 5;
    this.fx.add(pts);
  }

  // ---- sun shadow map ----------------------------------------------------------
  initShadow(res) {
    const box = this.o.shadowBounds;
    const depth = new THREE.DepthTexture(res, res, THREE.FloatType);
    depth.minFilter = depth.magFilter = THREE.NearestFilter;
    this.shadowRT = new THREE.WebGLRenderTarget(res, res, { depthTexture: depth, depthBuffer: true });
    const sun = this.sunDir;
    const center = box.getCenter(V3());
    const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 400);
    cam.position.copy(center).addScaledVector(sun, 120);
    cam.up.set(0, 1, 0);
    cam.lookAt(center);
    cam.updateMatrixWorld();
    const inv = cam.matrixWorld.clone().invert();
    const lb = new THREE.Box3();
    for (let i = 0; i < 8; i++) {
      lb.expandByPoint(V3(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).applyMatrix4(inv));
    }
    const ext = Math.max(lb.max.x - lb.min.x, lb.max.y - lb.min.y) / 2;
    const cx = (lb.max.x + lb.min.x) / 2, cy = (lb.max.y + lb.min.y) / 2;
    Object.assign(cam, { left: cx - ext, right: cx + ext, bottom: cy - ext, top: cy + ext, near: -lb.max.z - 8, far: -lb.min.z + 8 });
    cam.updateProjectionMatrix();
    this.shadowCam = cam;
    const bias = M4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
    this.u.uShadowMat.value.copy(bias).multiply(cam.projectionMatrix).multiply(inv);
    this.u.uShadowPar.value.set(1 / (2 * ext), 1 / (cam.far - cam.near), this.o.softness || 0.016, 1);
  }
  renderShadow(renderer) {
    const swap = [], hidden = [];
    const castSet = new Set(this.casters.map((c) => c.mesh));
    this.solid.traverse((n) => { if ((n.isMesh || n.isPoints) && !castSet.has(n) && n.visible) { n.visible = false; hidden.push(n); } });
    for (const c of this.casters) { swap.push([c.mesh, c.mesh.material]); c.mesh.material = c.depth; }
    this.u.uShadowMap.value = null;
    renderer.setRenderTarget(this.shadowRT);
    renderer.clear(true, true, false);
    renderer.render(this.solid, this.shadowCam);
    for (const [m, mat] of swap) m.material = mat;
    for (const h of hidden) h.visible = true;
    this.u.uShadowMap.value = this.shadowRT.depthTexture;
  }
  update(tau, ctx) { for (const f of this.updates) f(tau, ctx); }
}
