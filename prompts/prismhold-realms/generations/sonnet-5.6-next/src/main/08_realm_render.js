// ---------------------------------------------------------------------------------------------
// REALM RENDER: several Lenses in one frame. A cheap ID pass records which realm's Lens every
// pixel belongs to (terrain, water, plants and creatures; the sky belongs to the camera's realm).
// Then every Lens that has pixels on screen renders the whole frame through its own pipeline,
// drawing only the chunks of its realm plus a one-chunk margin and only inside the screen
// rectangle those chunks cover. A composite picks each pixel from the Lens its ID names, and a
// last pass adds the prismatic shimmer along the borders. Because every Lens renders a complete,
// internally consistent picture, nothing is drawn twice and no two vertex deformations ever meet.
// ---------------------------------------------------------------------------------------------

// The world as a texture: one texel per block column around the camera (toroidal, 1024 x 1024).
// R = lens + 1, G = border density (0 far from any realm edge), B = ground height code.
const REALMTEX = {
  N: 1024, pending: [], ready: false,
  init() {
    const N = this.N;
    this.data = new Uint8Array(N * N * 4);
    this.tex = new THREE.DataTexture(this.data, N, N, THREE.RGBAFormat, THREE.UnsignedByteType);
    this.tex.minFilter = this.tex.magFilter = THREE.NearestFilter; this.tex.generateMipmaps = false; this.tex.needsUpdate = true;
    this.patchData = new Uint8Array(16 * 16 * 4);
    this.patch = new THREE.DataTexture(this.patchData, 16, 16, THREE.RGBAFormat, THREE.UnsignedByteType);
    this.patch.minFilter = this.patch.magFilter = THREE.NearestFilter; this.patch.generateMipmaps = false;
    this.ready = true; this.dst = new THREE.Vector2();
  },
  reset() { this.pending.length = 0; if (this.ready) { this.data.fill(0); this.tex.needsUpdate = true; } },
  add(c) { this.pending.push(c); },
  // compute and upload up to `budget` chunks whose 3x3 neighbourhood has arrived
  process(world, budget = 4) {
    if (!this.ready || !this.pending.length) return;
    let done = 0;
    for (let k = 0; k < this.pending.length && done < budget;) {
      const c = this.pending[k];
      if (world.chunks.get(c.key) !== c) { this.pending.splice(k, 1); continue; }
      let ok = true;
      for (let dz = -1; dz <= 1 && ok; dz++) for (let dx = -1; dx <= 1; dx++) { const n = world.chunks.get(CKEY(c.cx + dx, c.cz + dz)); if (!n || !n.realms) { ok = false; break; } }
      if (!ok) { k++; continue; }
      this.build(world, c); this.pending.splice(k, 1); done++;
    }
    if (this.pending.length > 4000) this.pending.splice(0, 1000);
  },
  build(world, c) {
    const p = this.patchData, R = c.realms; let any = 0;
    const L = (x, z) => { const n = world.chunks.get(CKEY(x >> 4, z >> 4)); return n && n.realms ? n.realms[((z & 15) << 4) | (x & 15)] : 255; };
    const x0 = c.cx * 16, z0 = c.cz * 16;
    for (let z = 0; z < 16; z++) for (let x = 0; x < 16; x++) {
      const i = z * 16 + x, me = R[i]; let diff = 0;
      for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) { if ((dx || dz) && L(x0 + x + dx, z0 + z + dz) !== me) diff++; }
      const dens = Math.min(255, Math.round(diff / 24 * 2.6 * 255)); if (dens > 16) any = 1;
      p[i * 4] = me + 1; p[i * 4 + 1] = dens; p[i * 4 + 2] = R[512 + i]; p[i * 4 + 3] = 255;
    }
    c.hasBorder = any;
    // keep a CPU copy as well (used by sampling tests and the border-distance estimate)
    const N = this.N, tx = (x0 % N + N) % N, tz = (z0 % N + N) % N, d = this.data;
    for (let z = 0; z < 16; z++) { const o = ((tz + z) * N + tx) * 4; d.set(p.subarray(z * 64, z * 64 + 64), o); }
    this.patch.needsUpdate = false;
    GFX.r.copyTextureToTexture(this.patch, this.tex, null, this.dst.set(tx, tz));
  },
};

const REALM = {
  targets: new TargetSet(), ready: false, stats: { lenses: 0, passes: 0, rects: [] },
  CARD_MASK: (1 << 0) | (1 << 8), // the lenses that grow leaf cards past the cube
  init() {
    if (this.ready) return; this.ready = true;
    REALMTEX.init();
    const idUni = Object.assign({ tAlbedo: CLASSIC.uniforms.tAlbedo, uCardMask: uni(this.CARD_MASK) }, U);
    const vsChunk = '#define LEAF_CARDS\nuniform int uCardMask;\n' + CHUNK_VERT_HEAD + DEFAULT_VHOOKS + CHUNK_VERT_MAIN.replace('int wave = flags & 7;', 'int wave = flags & 7;\n  if (wave == 5 && ((uCardMask >> int(aPz.z + 0.5)) & 1) == 0) { gl_Position = vec4(3.0, 3.0, 3.0, 1.0); return; }');
    const idFS = (pass) => `#define PASS_${pass}\nin vec2 vUV; flat in int vLayer; flat in int vRealm;\nuniform sampler2DArray tAlbedo;\nlayout(location = 0) out vec4 oColor; layout(location = 1) out vec4 oNormal;\nvoid main(){\n#ifdef PASS_CUTOUT\n  if (texture(tAlbedo, vec3(vUV, float(vLayer))).a < 0.45) discard;\n#endif\n  oColor = vec4(float(vRealm + 1) / 16.0, 0.0, 0.0, 1.0); oNormal = vec4(0.0);\n}`;
    this.idMat = {
      opaque: rawMat(vsChunk, idFS('OPAQUE'), idUni, { side: THREE.FrontSide }),
      cutout: rawMat(vsChunk, idFS('CUTOUT'), idUni, { side: THREE.DoubleSide }),
      trans: rawMat(vsChunk, idFS('TRANS'), idUni, { side: THREE.DoubleSide }),
      entity: rawMat(ENTITY_VERT_HEAD + DEFAULT_VHOOKS + ENTITY_VERT_MAIN, ENTITY_FRAG_HEAD + `flat in int vRealm;
void main(){ dissolveCheck(); Skin s = skin(vUV, 16.0); if (s.alpha < 0.4) discard; oColor = vec4(float(vRealm + 1) / 16.0, 0.0, 0.0, 1.0); oNormal = vec4(0.0); }`, idUni, { side: THREE.FrontSide }),
    };
    // per-lens composite: copies the pixels whose ID names this lens (sky pixels are shared by the camera's lens and the one it replaces)
    this.cu = { tID: uni(null), tL: uni(null), tDepth: uni(null), uLens: uni(0), uSky: uni(0), uUnready: uni(0), uLanternLens: uni(-1), uLanternPos: uni(new THREE.Vector4()), uInvViewProj: U.uInvViewProj, uCamPos: U.uCamPos };
    this.compMat = fsMat(`
uniform sampler2D tID, tL, tDepth; uniform float uLens, uSky, uLanternLens; uniform int uUnready; uniform vec4 uLanternPos; uniform mat4 uInvViewProj; uniform vec3 uCamPos; out vec4 o;
void main(){
  float idl = floor(texture(tID, vUv).r * 16.0 + 0.5) - 1.0;
  float d = texture(tDepth, vUv).r;
  if (uLanternLens >= -0.5 && d < 0.99999) { vec4 p = uInvViewProj * vec4(vUv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0); if (length(p.xyz / p.w - uLanternPos.xyz) < uLanternPos.w) idl = uLanternLens; }
  float w = 0.0;
  if (idl < -0.5) w = uSky; else if (abs(idl - uLens) < 0.5) w = 1.0;
  else if (uLens > 0.5 && uLens < 1.5 && ((uUnready >> int(idl + 0.5)) & 1) == 1) w = 1.0;
  if (w <= 0.0) discard;
  o = vec4(texture(tL, vUv).rgb, w);
}`, this.cu, { transparent: true, blending: THREE.NormalBlending });
    this.hu = { tComp: uni(null), tID: uni(null), uFallback: U.uSkyHorizon };
    this.hazeMat = fsMat(`
uniform sampler2D tComp, tID; uniform vec3 uFallback; out vec4 o;
void main(){
  vec3 acc = vec3(0.0); float n = 0.0;
  for (int i = 0; i < 96; i++) {
    vec2 uv = vec2(hash12(vec2(float(i), 3.7)) * 0.96 + 0.02, 0.45 + 0.52 * hash12(vec2(float(i), 9.1)));
    float idl = floor(texture(tID, uv).r * 16.0 + 0.5) - 1.0;
    if (idl < -0.5) { acc += texture(tComp, uv).rgb; n += 1.0; }
  }
  o = vec4(n > 3.0 ? acc / n : uFallback, 1.0);
}`, this.hu);
    this.su = { tHaze: uni(null), uHazeNear: uni(100), uHazeFar: uni(190), uHaze: uni(1), tComp: uni(null), tID: uni(null), tDepth: uni(null), tWorld: REALMTEX.tex ? uni(REALMTEX.tex) : uni(null), uTime: uni(0), uSeam: uni(0.5), uSheet: uni(0), uTexel: uni(new THREE.Vector2()), uInvViewProj: U.uInvViewProj, uCamPos: U.uCamPos, uHalfPx: uni(1.5), uDebug: uni(0), uPal: uni(PH.LENS_COLORS.map(h => { const c = PH.hexRGB(h); return new THREE.Vector3(c[0] / 255, c[1] / 255, c[2] / 255); })) };
    this.shimMat = fsMat(`
uniform sampler2D tComp, tID, tDepth, tWorld, tHaze; uniform float uTime, uSeam, uSheet, uHalfPx, uDebug, uHazeNear, uHazeFar, uHaze; uniform vec3 uPal[12]; uniform vec2 uTexel; uniform mat4 uInvViewProj; uniform vec3 uCamPos; out vec4 o;
vec3 spectrum(float t){ return clamp(vec3(1.5 - abs(t * 4.0 - 1.0), 1.5 - abs(t * 4.0 - 2.0), 1.5 - abs(t * 4.0 - 3.0)), 0.0, 1.0); }
vec3 wpos(vec2 uv, float d){ vec4 p = uInvViewProj * vec4(uv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0); return p.xyz / p.w; }
float idAt(vec2 uv){ return floor(texture(tID, uv).r * 16.0 + 0.5) - 1.0; }
void main(){
  vec3 col = texture(tComp, vUv).rgb;
  if (uDebug > 0.5) { float di = idAt(vUv); o = vec4(di < -0.5 ? vec3(0.1) : uPal[int(di + 0.5)], 1.0); return; }
  float d0 = texture(tDepth, vUv).r;
  vec3 rd; { vec4 q = uInvViewProj * vec4(vUv * 2.0 - 1.0, 1.0, 1.0); rd = normalize(q.xyz / q.w - uCamPos); }
  vec3 wp = d0 < 0.99999 ? wpos(vUv, d0) : uCamPos + rd * 400.0;
  float dist = length(wp - uCamPos);
  // 0. haze: far ground fades into the colour of the camera realm's sky, so a distant realm sits under that sky without a hard edge
  if (uHaze > 0.0 && d0 < 0.99999) { float hd = length(wp.xz - uCamPos.xz), R = uHazeFar; float f = 0.16 * smoothstep(0.45 * R, 0.95 * R, hd) + 0.84 * smoothstep(0.82 * R, 0.985 * R, hd); col = mix(col, texelFetch(tHaze, ivec2(0), 0).rgb, f * uHaze); }
  // 1. the seam: where two realms meet on one continuous surface
  if (uSeam > 0.0 && d0 < 0.99999) {
    float i0 = idAt(vUv), seam = 0.0;
    for (int k = 0; k < 4; k++) {
      vec2 off = vec2(k == 0 ? 1.0 : k == 1 ? -1.0 : 0.0, k == 2 ? 1.0 : k == 3 ? -1.0 : 0.0) * uTexel * uHalfPx;
      vec2 uv1 = vUv + off; float d1 = texture(tDepth, uv1).r;
      if (d1 >= 0.99999) continue;
      float i1 = idAt(uv1);
      if (i1 == i0 || i1 < -0.5) continue;
      float dist1 = length(wpos(uv1, d1) - uCamPos);
      if (abs(dist1 - dist) < 0.05 * dist + 0.35) seam += 0.5;
    }
    seam = min(seam, 1.0) * uSeam;
    if (seam > 0.0) { float ph = fract(dot(wp, vec3(0.071, 0.113, 0.093)) + uTime * 0.11); col = mix(col, col * 0.75 + spectrum(ph) * 0.7, seam * (0.55 + 0.45 * sin(uTime * 3.0 + dist * 0.4))); }
  }
  // 2. the veil: a faint curtain of colour above every realm edge, seen best along its length
  if (uSheet > 0.0) {
    float tmax = d0 < 0.99999 ? min(dist, 120.0) : 120.0, jit = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
    float acc = 0.0; vec3 tint = vec3(0.0);
    const int N = 30; float tmin = 1.5;
    for (int i = 0; i < N; i++) {
      float t = tmin * pow(tmax / tmin, (float(i) + jit) / float(N));
      if (t > tmax) break;
      float stepL = t * (pow(tmax / tmin, 1.0 / float(N)) - 1.0);
      vec3 p = uCamPos + rd * t;
      vec4 w = texelFetch(tWorld, ivec2(mod(floor(p.xz), 1024.0)), 0);
      if (w.g <= 0.0) continue;
      float gh = w.b * 255.0 / 0.75 - 64.0, ay = p.y - gh;
      float v = smoothstep(-2.0, 1.5, ay) * (1.0 - smoothstep(3.0, 22.0, ay));
      float k = w.g * v * stepL;
      acc += k; tint += spectrum(fract(p.y * 0.021 + (p.x + p.z) * 0.019 + uTime * 0.09)) * k;
    }
    if (acc > 0.0) { float a = 1.0 - exp(-acc * 0.16); col += (tint / acc) * a * uSheet * 0.36 * (0.75 + 0.25 * sin(uTime * 1.7 + dist * 0.07)); }
  }
  o = vec4(col, 1.0);
}`, this.su);
  },
  // ---- screen rectangles: where on screen can pixels of one Lens be? ------------------------------
  projectBox(e, x0, y0, z0, x1, y1, z1, r) {
    for (let k = 0; k < 8; k++) {
      const x = k & 1 ? x1 : x0, y = k & 2 ? y1 : y0, z = k & 4 ? z1 : z0;
      const w = e[3] * x + e[7] * y + e[11] * z + e[15];
      if (w < 0.05) return false;
      const nx = (e[0] * x + e[4] * y + e[8] * z + e[12]) / w, ny = (e[1] * x + e[5] * y + e[9] * z + e[13]) / w;
      if (nx < r[0]) r[0] = nx; if (nx > r[2]) r[2] = nx; if (ny < r[1]) r[1] = ny; if (ny > r[3]) r[3] = ny;
    }
    return true;
  },
  // returns [x0,y0,x1,y1] in 0..1 screen space, or null for the whole screen
  lensRect(ctx, bit, lens, padPx) {
    const e = U.uViewProj.value.elements, r = [9, 9, -9, -9], world = ctx.world;
    for (const c of world.chunks.values()) {
      const x0 = c.cx * 16, z0 = c.cz * 16;
      for (let k = 0; k < 6; k++) {
        const m = c.meshes[k]; if (!m || !m.userData.vis || !((k < 3 ? c.nbUp : c.nbDeep) & bit)) continue;
        if (!this.projectBox(e, x0, m.userData.minY - 1, z0, x0 + 16, m.userData.maxY + 2, z0 + 16, r)) return null;
      }
    }
    const b = ctx.boxes;
    if (b && b.mask & bit) { const q = b.lensBox, k = lens * 6; if (!this.projectBox(e, q[k], q[k + 1], q[k + 2], q[k + 3], q[k + 4], q[k + 5], r)) return null; }
    if (r[2] < r[0]) return [0, 0, 0, 0];
    const px = padPx / ctx.w * 2, py = padPx / ctx.h * 2;
    const out = [Math.max(0, (r[0] - px) * 0.5 + 0.5), Math.max(0, (r[1] - py) * 0.5 + 0.5), Math.min(1, (r[2] + px) * 0.5 + 0.5), Math.min(1, (r[3] + py) * 0.5 + 0.5)];
    if (out[2] - out[0] > 0.97 && out[3] - out[1] > 0.97) return null;
    return out;
  },
  // ---- the frame ----------------------------------------------------------------------------------
  render(ctx, out) {
    if (!this.ready) this.init();
    const G_ = ctx.game, world = ctx.world, cam = ctx.camera, r = GFX.r, w = ctx.w, h = ctx.h;
    REALMTEX.process(world, ctx.film || this.manualDrain ? 1e9 : 4); // a film frame must not depend on how many frames came before, so the border data is always complete
    world.computeNbMasks();
    const camLens = ctx.camLens !== undefined ? ctx.camLens : world.lensAtBlock(cam.position.x, cam.position.y, cam.position.z);
    const skyPrev = ctx.skyPrev !== undefined ? ctx.skyPrev : camLens, skyW = ctx.skyBlend !== undefined ? ctx.skyBlend : 1;
    let mask = world.visibleLensMask() | (ctx.boxes ? ctx.boxes.mask : 0) | (1 << camLens);
    if (skyW < 0.999) mask |= 1 << skyPrev;
    const lan = ctx.lantern || null; if (lan) mask |= 1 << lan.lens;
    // a Lens that is still being ground (compiled in the background) is drawn as Classic Pixel until it is ready
    let unready = 0; for (let l = 0; l < 12; l++) if ((mask & (1 << l)) && !LENSES[l].ready) { unready |= 1 << l; LENSES[l].prepare().catch(() => { }); }
    if (unready) mask |= 1 << 1;
    const lensesOn = []; for (let l = 0; l < 12; l++) if (mask & (1 << l) && LENSES[l].ready) lensesOn.push(l);
    this.stats.lenses = lensesOn.length;
    if (lensesOn.length <= 1 || (lensesOn.length === 1 && !lan)) {
      const l = lensesOn.length ? lensesOn[0] : camLens;
      LENSES[LENSES[l].ready ? l : 1].render(ctx, out); this.stats.passes = 1; this.single = true; return;
    }
    this.single = false;
    // 1. the ID pass (its vertex shader animates leaves and water from the shared clocks, which a Lens normally sets only after this point: set them now so the pass never sees the previous frame's time)
    U.uTime.value = ctx.time; U.uAnimTime.value = LENSES[camLens].animTime ? LENSES[camLens].animTime(ctx.time) : ctx.time;
    const idT = this.targets.get('id', w, h, { type: THREE.UnsignedByteType, depth: true, count: 2, filter: THREE.NearestFilter });
    r.setRenderTarget(idT); r.setClearColor(0x000000, 1); r.clear(true, true, false);
    GFX.sc = null;
    const idm = this.idMat;
    const dr = (scene, mat) => { scene.overrideMaterial = mat; r.render(scene, cam); scene.overrideMaterial = null; };
    dr(world.scenes[0], idm.opaque); dr(world.scenes[1], idm.cutout);
    if (ctx.boxes && ctx.boxes.n) dr(ctx.boxes.scene, idm.entity);
    dr(world.scenes[2], idm.trans);
    // 2. one pass per Lens on screen, each limited to its own chunks and the rectangle they cover
    const outs = {}, rects = [];
    for (const l of lensesOn) {
      const bit = 1 << l, lens = LENSES[l];
      const full = l === camLens || (skyW < 0.999 && l === skyPrev);
      const rect = (full || this.noScissor) ? null : this.lensRect(ctx, bit, l, 56);
      rects.push([l, rect]);
      if (rect && rect[2] <= rect[0]) continue;
      GFX.sc = rect;
      const o = this.targets.get('L' + l, w, h, { type: THREE.UnsignedByteType });
      world.setLensFilter(bit);
      lens.render(ctx, o);
      outs[l] = o;
    }
    GFX.sc = null; world.setLensFilter(0);
    this.stats.passes = lensesOn.length; this.stats.rects = rects;
    // 3. composite
    const comp = this.targets.get('comp', w, h, { type: THREE.UnsignedByteType });
    r.setRenderTarget(comp); r.setClearColor(0x000000, 1); r.clear(true, false, false);
    const cu = this.cu; cu.tID.value = idT.textures[0]; cu.tDepth.value = idT.depthTexture; cu.uUnready.value = unready;
    const order = lensesOn.filter(l => outs[l]);
    // the lens the sky is leaving is drawn first, then the camera's lens blends over it
    const seq = []; if (skyW < 0.999 && outs[skyPrev]) seq.push([skyPrev, 1]);
    for (const l of order) seq.push([l, l === camLens ? (skyW < 0.999 ? skyW : 1) : 0]);
    for (const [l, sw] of seq) {
      cu.tL.value = outs[l].texture; cu.uLens.value = l; cu.uSky.value = sw;
      if (lan) { cu.uLanternLens.value = lan.lens; cu.uLanternPos.value.set(lan.x, lan.y, lan.z, lan.r); } else cu.uLanternLens.value = -1;
      GFX.pass(this.compMat, comp);
    }
    // 4. the colour of the sky, then shimmer along the borders
    const hz = this.targets.get('haze', 1, 1, { type: THREE.UnsignedByteType, filter: THREE.NearestFilter });
    this.hu.tComp.value = comp.texture; this.hu.tID.value = idT.textures[0]; GFX.pass(this.hazeMat, hz);
    const su = this.su; su.tComp.value = comp.texture; su.tID.value = idT.textures[0]; su.tDepth.value = idT.depthTexture; su.tWorld.value = REALMTEX.tex;
    su.tHaze.value = hz.texture; su.uHazeNear.value = 0; su.uHazeFar.value = Math.max(32, U.uRenderDist.value - 8); su.uHaze.value = ctx.haze === undefined ? 1 : ctx.haze;
    su.uTime.value = ctx.time; su.uTexel.value.set(1 / w, 1 / h);
    su.uSeam.value = ctx.shimmer === undefined ? 0.5 : ctx.shimmer * 0.5; su.uSheet.value = ctx.veil === undefined ? this.veilAmount(ctx) : ctx.veil;
    su.uHalfPx.value = Math.max(1.0, h / 720); su.uDebug.value = this.debugID ? 1 : 0;
    if (this.noPost) { su.uSeam.value = 0; su.uSheet.value = 0; su.uHaze.value = 0; }
    if (this.dbgOff) { if (this.dbgOff & 1) su.uSeam.value = 0; if (this.dbgOff & 2) su.uSheet.value = 0; if (this.dbgOff & 4) su.uHaze.value = 0; }
    GFX.pass(this.shimMat, out);
  },
  // how strongly the veil should show: only when a realm edge is within about 150 blocks
  veilAmount(ctx) {
    const c = ctx.camera.position, w = ctx.world, pcx = Math.floor(c.x / 16), pcz = Math.floor(c.z / 16); let best = 1e9;
    for (let dz = -10; dz <= 10; dz++) for (let dx = -10; dx <= 10; dx++) { const n = w.chunks.get(CKEY(pcx + dx, pcz + dz)); if (n && n.hasBorder) { const d = Math.hypot((pcx + dx) * 16 + 8 - c.x, (pcz + dz) * 16 + 8 - c.z) - 11; if (d < best) best = d; } }
    return best >= 160 ? 0 : 0.35 + 0.65 * PH.smooth(160, 30, best);
  },
};
G.RR = REALM; G.RT = REALMTEX;
// debug: a render target as a PNG data URL (used by the inspection tools)
G.dumpTarget = function (rt, w, h) {
  w = w || rt.width; h = h || rt.height;
  const data = new Uint8Array(w * h * 4); GFX.r.readRenderTargetPixels(rt, 0, 0, w, h, data);
  const c = document.createElement('canvas'); c.width = w; c.height = h; const img = c.getContext('2d').createImageData(w, h);
  for (let y = 0; y < h; y++) img.data.set(data.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4);
  for (let i = 3; i < img.data.length; i += 4) img.data[i] = 255;
  c.getContext('2d').putImageData(img, 0, 0); return c.toDataURL('image/png');
};
