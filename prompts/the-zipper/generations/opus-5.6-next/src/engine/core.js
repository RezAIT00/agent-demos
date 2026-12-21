import * as THREE from 'three';
import { makeMaterial, makePass, UNPACK } from './material.js';
import { rng, clamp } from './util.js';
import { World } from './world.js';
import { selectLod } from './lod.js';

const HALF = THREE.HalfFloatType, FLT = THREE.FloatType, LIN = THREE.LinearFilter, NEAR = THREE.NearestFilter;
export const halton = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };
export const NOENTRY = new THREE.Vector4(0, 1, 0, 1e9);
export function fixCam() { const c = new THREE.Camera(); c.matrixAutoUpdate = false; c.matrixWorldAutoUpdate = false; c._reversedDepth = true; return c; }

export class Engine {
  constructor(canvas, opt = {}) {
    this.opt = opt; this.film = !!opt.film;
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance', reversedDepthBuffer: true, preserveDrawingBuffer: true });
    r.autoClear = false; r.toneMapping = THREE.NoToneMapping; r.outputColorSpace = THREE.LinearSRGBColorSpace; r.setPixelRatio(1); r.info.autoReset = false; r.shadowMap.enabled = false;
    this.gl = r.getContext(); for (const e of ['EXT_float_blend', 'EXT_color_buffer_float', 'OES_texture_float_linear']) this.gl.getExtension(e);
    this.rev = r.capabilities.reversedDepthBuffer === true;
    const dbg = this.gl.getExtension('WEBGL_debug_renderer_info'); this.gpu = dbg ? this.gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : '?';
    this.worlds = {};
    this.quad = new THREE.Mesh(new THREE.BufferGeometry(), null);
    this.quad.geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    this.quad.frustumCulled = false; this.qs = new THREE.Scene(); this.qs.add(this.quad); this.qs.matrixWorldAutoUpdate = false; this.qc = fixCam();
    this.shRes = opt.shRes || (this.film ? 4096 : 2048); this.vsRes = opt.vsRes || 3072; this.psRes = opt.psRes || (this.film ? 2048 : 1024);
    this.noise3 = this._noise3(); this.hist = 0;
    this.dummySh = this._depthRT(8, 8); r.setRenderTarget(this.dummySh); r.clear(true, true, false); r.setRenderTarget(null);
    this.dummyCube = new THREE.WebGLCubeRenderTarget(4, { depthBuffer: false, type: HALF }).texture;
    this.black = new THREE.DataTexture(new Uint8Array(4), 1, 1); this.black.needsUpdate = true;
  }

  // ---- resources -------------------------------------------------------------------------------
  rt(w, h, o = {}) {
    const t = new THREE.WebGLRenderTarget(w, h, { type: o.type || HALF, format: o.format || THREE.RGBAFormat, minFilter: o.min || (o.mips ? THREE.LinearMipmapLinearFilter : LIN), magFilter: o.mag || LIN, depthBuffer: !!o.depth, generateMipmaps: !!o.mips, count: o.count || 1, wrapS: o.wrap || THREE.ClampToEdgeWrapping, wrapT: o.wrap || THREE.ClampToEdgeWrapping, anisotropy: o.aniso || 1 });
    if (o.depthTexture) t.depthTexture = o.depthTexture;
    return t;
  }
  _depthRT(w, h) {
    const d = new THREE.DepthTexture(w, h, FLT); d.compareFunction = this.rev ? THREE.GreaterEqualCompare : THREE.LessEqualCompare; d.minFilter = d.magFilter = LIN;
    return new THREE.WebGLRenderTarget(w, h, { type: THREE.UnsignedByteType, format: THREE.RedFormat, minFilter: NEAR, magFilter: NEAR, depthBuffer: true, depthTexture: d });
  }
  _noise3() {
    const N = 64, a = new Uint8Array(N * N * N * 4);
    const g = (s, per) => {
      const r = rng(s), G = new Float32Array(per * per * per * 3);
      for (let i = 0; i < G.length; i += 3) { const z = r() * 2 - 1, p = r() * 6.2831853, q = Math.sqrt(1 - z * z); G[i] = q * Math.cos(p); G[i + 1] = q * Math.sin(p); G[i + 2] = z; }
      const f = t => t * t * t * (t * (t * 6 - 15) + 10);
      return (x, y, z) => {
        const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), fx = x - X, fy = y - Y, fz = z - Z, u = f(fx), v = f(fy), w = f(fz); let s = 0;
        for (let k = 0; k < 2; k++) for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) { const c = (((Z + k) % per) * per + ((Y + j) % per)) * per + ((X + i) % per); s += (i ? u : 1 - u) * (j ? v : 1 - v) * (k ? w : 1 - w) * (G[c * 3] * (fx - i) + G[c * 3 + 1] * (fy - j) + G[c * 3 + 2] * (fz - k)); }
        return s;
      };
    };
    const A = g(11, 8), B = g(29, 8), C = g(47, 16), r = rng(5), W = []; for (let i = 0; i < 512; i++) W.push([r(), r(), r()]);
    let o = 0;
    for (let z = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const u = x / 8, v = y / 8, w = z / 8; a[o++] = clamp(.5 + A(u, v, w) * .85) * 255;
      const X = Math.floor(u), Y = Math.floor(v), Z = Math.floor(w); let m = 9;
      for (let k = -1; k < 2; k++) for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const q = W[(((Z + k) & 7) * 8 + ((Y + j) & 7)) * 8 + ((X + i) & 7)]; const dx = X + i + q[0] - u, dy = Y + j + q[1] - v, dz = Z + k + q[2] - w; m = Math.min(m, dx * dx + dy * dy + dz * dz); }
      a[o++] = clamp(1 - Math.sqrt(m)) * 255; a[o++] = clamp(.5 + B(u, v, w) * .85) * 255; a[o++] = clamp(.5 + C(u * 2, v * 2, w * 2) * .85) * 255;
    }
    const t = new THREE.Data3DTexture(a, N, N, N); t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = LIN; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.generateMipmaps = true; t.needsUpdate = true; return t;
  }
  /** Internal render resolution. */
  resize(w, h) {
    if (this.W === w && this.H === h) return; this.W = w; this.H = h;
    for (const k of ['g', 'gp', 'hdr', 'acc', 'hA', 'hB', 'mir', 'mirF', 'vol']) if (this[k]) { this[k].dispose(); this[k] = null; }
    const d = this.gDepth = new THREE.DepthTexture(w, h, FLT); d.minFilter = d.magFilter = NEAR;
    this.g = this.rt(w, h, { count: 3, min: NEAR, mag: NEAR, ...(this.film ? { depth: true, depthTexture: d } : {}) });
    if (!this.film) this.gp = this._packed(w, h, d);
    this.hdr = this.rt(w, h, { depth: true, depthTexture: d });
    this.acc = this.rt(w, h, { type: FLT });
    if (!this.film) { this.hA = this.rt(w, h); this.hB = this.rt(w, h); this.vol = this.rt(Math.ceil(w / 2), Math.ceil(h / 2)); }
    this.hist = 0;
  }
  _packed(w, h, d) { const t = new THREE.WebGLRenderTarget(w, h, { type: THREE.UnsignedIntType, format: THREE.RGBAIntegerFormat, internalFormat: 'RGBA32UI', minFilter: NEAR, magFilter: NEAR, depthBuffer: true, generateMipmaps: false }); if (d) t.depthTexture = d; return t; }
  unpack(src, dst) { if (!this.mUnpack) this.mUnpack = makePass(UNPACK, { a: { value: null } }, { name: 'unpack' }); this.mUnpack.uniforms.a.value = src.texture; this.pass(this.mUnpack, dst); }
  /** Run a fullscreen pass. target null = canvas. */
  pass(mat, target, o = {}) { if (this.dry) return this.start(mat); this.quad.material = mat; this.r.setRenderTarget(target || null, o.layer || 0, o.mip || 0); if (o.clear) this.r.clear(true, true, false); this.r.render(this.qs, this.qc); }
  /** Live: begin compiling a fullscreen pass now, in the background. Equal source later reuses the same program. */
  start(mat) { const S = this._started || (this._started = new Set()); if (this.film || S.has(mat)) return; S.add(mat); if (this.dry) { mat = new THREE.RawShaderMaterial({ glslVersion: mat.glslVersion, name: mat.name, uniforms: mat.uniforms, vertexShader: mat.vertexShader, fragmentShader: mat.fragmentShader, depthTest: false, depthWrite: false }); S.add(mat); } // own copy: bakes dispose theirs
    this.quad.material = mat; this.r.compile(this.qs, this.qc); }
  /** Live: run bake functions without drawing, only to start their shaders. */
  early(...fns) { if (this.film) return; this.dry = true; for (const f of fns) f(this); this.dry = false; }
  envPass(mat, rt, face, mip, size) { this.quad.material = mat; rt.viewport.set(0, 0, size, size); rt.scissor.set(0, 0, size, size); this.r.setRenderTarget(rt, face, mip); this.r.render(this.qs, this.qc); rt.viewport.set(0, 0, rt.width, rt.height); rt.scissor.set(0, 0, rt.width, rt.height); }
  /** Bake a tiling/clamped 2D texture from GLSL `void main(){ ... o=vec4(...); }` with vUv and uPx available. */
  bake2D({ w = 1024, h = w, glsl, uniforms = {}, type = HALF, mips = true, wrap = THREE.RepeatWrapping, format, aniso = 8 }) {
    const t = this.rt(w, h, { type, mips, wrap, format, aniso }); const m = makePass('uniform vec2 uPx; out vec4 o;\n' + glsl, { uN3: { value: this.noise3 }, uPx: { value: new THREE.Vector2(1 / w, 1 / h) }, ...uniforms }, { name: 'bake2D' });
    this.pass(m, t); if (!this.dry) m.dispose(); return t.texture;
  }
  makePass(f, u, o) { return makePass(f, { uN3: { value: this.noise3 }, ...u }, o); }
  readback(rt, w = rt.width, h = rt.height, idx = 0) { const ty = (rt.textures ? rt.textures[idx] : rt.texture).type; const b = ty === HALF ? new Uint16Array(w * h * 4) : ty === FLT ? new Float32Array(w * h * 4) : new Uint8Array(w * h * 4); if (!this.dry) this.r.readRenderTargetPixels(rt, 0, 0, w, h, b, undefined, idx); return b; }

  world(o) { const W = new World(this, o); this.worlds[o.id] = W; return W; }

  // ---- projections -----------------------------------------------------------------------------
  proj(cam, tx, ty, n, f, sx, sy, jx, jy) {
    const e = cam.projectionMatrix.elements; e.fill(0); e[0] = 1 / tx; e[5] = 1 / ty; e[8] = sx / tx + jx; e[9] = sy / ty + jy;
    if (this.rev) { e[10] = n / (f - n); e[14] = f * n / (f - n); } else { e[10] = -(f + n) / (f - n); e[14] = -2 * f * n / (f - n); }
    e[11] = -1; cam._reversedDepth = this.rev; cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
  }
  ortho(cam, r, n, f, jx = 0, jy = 0) {
    const e = cam.projectionMatrix.elements; e.fill(0); e[0] = 1 / r; e[5] = 1 / r; e[12] = jx; e[13] = jy;
    if (this.rev) { e[10] = 1 / (f - n); e[14] = f / (f - n); } else { e[10] = -2 / (f - n); e[14] = -(f + n) / (f - n); }
    e[15] = 1; cam._reversedDepth = this.rev; cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
  }
  _bias() { if (!this.B) { this.B = new THREE.Matrix4(); const s = this.rev ? 1 : .5, o = this.rev ? 0 : .5; this.B.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, s, o, 0, 0, 0, 1); } return this.B; }

  _shadowCam(dir, c, r, dNear, dFar, res, jx, jy, target, scene, outM, bias, minPx) {
    const z = dir.clone().normalize(), up = Math.abs(z.y) > .95 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0), x = up.cross(z).normalize(), y = z.clone().cross(x);
    const cam = this._sc || (this._sc = fixCam()), px = 2 * r / res;
    const cx = Math.round(c.dot(x) / px) * px, cy = Math.round(c.dot(y) / px) * px, cz = c.dot(z);
    const p = x.clone().multiplyScalar(cx).addScaledVector(y, cy).addScaledVector(z, cz + dNear);
    cam.matrixWorld.makeBasis(x, y, z).setPosition(p); cam.matrixWorldInverse.copy(cam.matrixWorld).invert(); this.ortho(cam, r, 0, dNear + dFar, jx * 2 / res, jy * 2 / res);
    if (!this.film) selectLod(scene, { o: c, right: x, up: y, r, k: 1 / px / (this.bias || 1) }, minPx || 3);
    this.r.setRenderTarget(target); this.r.clear(true, true, false); this.r.render(scene, cam);
    const b = this._bias().clone(); b.elements[14] += (this.rev ? 1 : -1) * bias / (dNear + dFar); outM.multiplyMatrices(b, cam.projectionMatrix).multiply(cam.matrixWorldInverse);
  }
  ensureShadow() { if (this.sh) return; this.sh = [0, 1, 2].map(() => this._depthRT(this.shRes, this.shRes)); if (this.film) this.vs = this._depthRT(this.vsRes, this.vsRes); this.ps = this._depthRT(this.psRes, this.psRes); }

  /** Optional GPU profiler: E.prof = {} collects timer queries per pass label. */
  tq(l) { const P = this.prof; if (!P) return; const gl = this.gl, x = this._tx || (this._tx = gl.getExtension('EXT_disjoint_timer_query_webgl2')); if (!x) return; if (P.open) { gl.endQuery(x.TIME_ELAPSED_EXT); P.open = null; } if (l) { const q = gl.createQuery(); gl.beginQuery(x.TIME_ELAPSED_EXT, q); P.open = q; (P.list = P.list || []).push([l, q, this.r.info.render.triangles, this.r.info.render.calls]); } }

  /** Live: start compiling every shader of a world without waiting for it (the browser compiles in parallel). */
  precompile(W) { this.ensureShadow(); const r = this.r, c = fixCam(); c.projectionMatrix.identity(); for (const [sc, t] of [[W.opaque, this.gp || this.g], [W.casters, this.sh[0]], [W.transparent, this.hdr]]) { r.setRenderTarget(t); r.compile(sc, c); } r.setRenderTarget(null); this.start(W.resolveMat()); if (W.mirror) this.start(W.mirrorMat()); if (W.volume) this.start(W.volumeMat()); }
  async compiled(progress) { const n = Math.max(1, this.r.info.programs.length); for (;;) { const k = this.r.info.programs.filter(p => p.isReady()).length; progress && progress(k / n); if (k >= n) return; await new Promise(q => setTimeout(q, 30)); } }

  // ---- one world, one sub-frame ------------------------------------------------------------------
  /** Render a world (shadows, opaque, resolve, transparent, volume) on top of this.hdr.
   *  cam = {pos,right,up,fwd: Vector3 in this world's metres; tx,ty: half-fov tangents; sx,sy: lens shear; jx,jy: pixel jitter (ndc)} */
  renderWorld(W, cam, k, N, first, o = {}) {
    const r = this.r, U = W.U, film = this.film; this.ensureShadow(); this.bias = o.bias || 1; // live: a world still behind the sheet may be simpler
    const j1 = (b, s = 0) => (halton(k + 1, b) + W.id * .37 + s) % 1;
    U.uTime.value = o.t + (o.clock || 0); U.uFilm.value = film ? 1 : 0; U.uJit.value.set(halton(k + 1, 5), halton(k + 1, 7), k, N); U.uCam.value.copy(cam.pos);
    U.uView.value.set(this.W, this.H, 2 * cam.ty / this.H, o.scale || 1); U.uDist.value = this.black; U.uEntry.value.copy(o.entry || NOENTRY); // before the shadow passes: hair and ropes take their thickness from the camera
    const jx = film ? j1(7) - .5 : 0, jy = film ? j1(11) - .5 : 0;
    // sun: jittered over its disc in film mode, so shadows soften with distance like real ones
    const L = W.sunDir.clone();
    if (film && W.sun.size) { const a = 6.2831853 * j1(3), q = Math.sqrt(j1(2)) * W.sun.size, ax = Math.abs(L.y) > .9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0), u = ax.cross(L).normalize(), v = L.clone().cross(u); L.addScaledVector(u, Math.cos(a) * q).addScaledVector(v, Math.sin(a) * q).normalize(); }
    U.uSunDir.value.copy(L);
    const casc = W.sun.off ? [] : (W.shadowFocus ? W.shadowFocus(o.t, cam) : W.defaultFocus(cam)); U.uShP.value.x = casc.length;
    const SH = film ? this.sh : (W.sh = W.sh || [0, 1, 2].map(() => this._depthRT(this.shRes, this.shRes))), st = W._shT = W._shT || []; const tick = W._tick = (W._tick || 0) + 1; // live: the far cascades take turns
    casc.forEach((c, i) => { if (!film && i && st[i] !== undefined && Math.abs(o.t - st[i]) < .12 && (tick + i) % (i + 1)) return; st[i] = o.t; this.tq(W.chain + ':sh' + i); this._shadowCam(L, new THREE.Vector3(...c.c), c.r, c.near || W.shadowDepth, c.far || W.shadowDepth, this.shRes, jx, jy, SH[i], W.casters, U.uShM.value[i], (c.bias || 1.5) * 2 * c.r / this.shRes, i === 2 ? 9 : i ? 5 : 3); U['uSh' + i].value = SH[i].depthTexture; U.uShP.value.setComponent(i + 1, 2 * c.r / this.shRes); });
    // film: one stratified sky direction per sub-frame -> true, shadowed sky light
    if (film && W.vis) {
      const f = W.visFocus ? W.visFocus(o.t, cam) : W.defaultVis(cam);
      const perm = (((k * 7) % N) + j1(13)) / N, ph = 6.2831853 * j1(3, .13), cz = Math.sqrt(1 - perm * .985), sr = Math.sqrt(1 - cz * cz);
      const d = new THREE.Vector3(sr * Math.cos(ph), cz, sr * Math.sin(ph)); // pdf = cz / PI
      const col = W.skyRad(d), w = 1 / Math.max(cz, .06);
      U.uVsDir.value.set(d.x, d.y, d.z, 1); U.uVsCol.value.set(col[0] * w, col[1] * w, col[2] * w, 2 * f.r / this.vsRes);
      this._shadowCam(d, new THREE.Vector3(...f.c), f.r, f.near || f.r * 2, f.far || f.r * 2, this.vsRes, jx, jy, this.vs, W.casters, U.uVsM.value, 4 * f.r / this.vsRes); U.uVs.value = this.vs.depthTexture;
    } else { U.uVsDir.value.w = 0; U.uVs.value = this.dummySh.depthTexture; }
    this.tq(W.chain + ':portal');
    // light of the next world through the opening, with its own shadow map from a random point on the opening
    const P = W.portal ? W.portal(o.t) : null; U.uPsP.value.x = 0; U.uPs.value = this.dummySh.depthTexture;
    if (P && P.strips && P.strips.length) {
      for (let i = 0; i < 10; i++) { const s = P.strips[i]; if (s) { U.uPortA.value[i].set(...s.c, s.area); U.uPortB.value[i].set(...s.n, s.w || 1); } else U.uPortA.value[i].set(0, 0, 0, 0); }
      U.uPortCol.value.set(...P.color);
      const ps = film ? this.ps : (W.ps = W.ps || this._depthRT(this.psRes, this.psRes)), fresh = film || W._psT === undefined || Math.abs(o.t - W._psT) > .12 || (tick & 1); U.uPsP.value.x = P.shadow !== false ? 1 : 0; U.uPs.value = ps.depthTexture; // live: every other frame
      if (P.shadow !== false && fresh) { W._psT = o.t;
        const tot = P.strips.reduce((a, s) => a + s.area, 0); let q = (film ? j1(17) : .5) * tot, i = 0; while (i < P.strips.length - 1 && q > P.strips[i].area) { q -= P.strips[i].area; i++; }
        const s = P.strips[i], n = new THREE.Vector3(...s.n).normalize(), p = new THREE.Vector3(...s.c); if (film && s.ax) p.addScaledVector(new THREE.Vector3(...s.ax), (j1(19) - .5) * s.len); p.addScaledVector(n, P.offset || 0);
        const c = this._pc || (this._pc = fixCam()), z = n.clone().negate(), up = Math.abs(z.y) > .95 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0), x = up.cross(z).normalize(), y = z.clone().cross(x);
        c.matrixWorld.makeBasis(x, y, z).setPosition(p); c.matrixWorldInverse.copy(c.matrixWorld).invert(); const tn = P.tan || 2.2; this.proj(c, tn, tn, P.near || 1, P.far || 3000, 0, 0, jx * 2 / this.psRes, jy * 2 / this.psRes);
        if (!film) selectLod(W.casters, { persp: true, o: p, right: x, up: y, fwd: n, tx: tn, ty: tn, k: this.psRes / (2 * tn) / this.bias }, 4);
        r.setRenderTarget(ps); r.clear(true, true, false); r.render(W.casters, c); U.uPsM.value.multiplyMatrices(this._bias(), c.projectionMatrix).multiply(c.matrixWorldInverse); U.uPs.value = ps.depthTexture; U.uPsP.value.set(1, p.x, p.y, p.z);
      }
    } else U.uPortCol.value.set(0, 0, 0);
    U.uMirP.value.x = 0; this.tq(W.chain + ':mirror'); const M = W.mirror ? W.mirror(o.t) : null; if (M) this._mirror(W, cam, M, o);
    // live: remember how far away the worlds behind this one are, so that the averaging over time can follow what is seen through the opening
    { if (first) this.farN = 0; else {
      if (!this.mFar) this.mFar = makePass('uniform sampler2D a; uniform float s; out vec4 o; void main(){ float d=texture(a,vUv).a; if(d<=0.) discard; o=vec4(min(d*s,6e4)); }', { a: { value: null }, s: { value: 1 } }, { name: 'far' });
      if (!this.far || this.far.width !== this.W || this.far.height !== this.H) { if (this.far) this.far.dispose(); this.far = this.rt(this.W, this.H, { linear: false }); }
      if (!this.farN++) { r.setRenderTarget(this.far); r.setClearColor(0, 0); r.clear(true, false, false); } this.mFar.uniforms.a.value = this.g.textures[1]; this.mFar.uniforms.s.value = 1 / this.farS; this.pass(this.mFar, this.far); }
      this.farS = o.scale || 1; this.farIn = o.inside ? 1 : 0; }
    // opaque geometry
    this.tq(W.chain + ':opaque');
    const C = this._cam || (this._cam = fixCam()); this._setCam(C, cam, W); U.uView.value.set(this.W, this.H, 2 * cam.ty / this.H, o.scale || 1); U.uDist.value = this.black; U.uEntry.value.copy(o.entry || NOENTRY);
    if (!film) selectLod(W.opaque, { persp: true, o: cam.pos, right: cam.right, up: cam.up, fwd: cam.fwd, tx: cam.tx * 1.02, ty: cam.ty * 1.02, k: this.H / (2 * cam.ty) / this.bias }, 1.5);
    r.setRenderTarget(film ? this.g : this.gp); r.setClearColor(0, 0); r.clear(true, true, false); if (!o.skyOnly) r.render(W.opaque, C); if (!film) this.unpack(this.gp, this.g);
    this.tq(W.chain + ':resolve');
    // resolve: ambient occlusion, sky, and what is seen through the opening
    const m = W.resolveMat(), u = m.uniforms; u.gC.value = this.g.textures[0]; u.gA.value = this.g.textures[1]; u.gN.value = this.g.textures[2]; this._ray(u, cam);
    u.uAO.value.set(W.ao.radius, W.ao.strength, W.ao.max || .12, film ? 10 : 12); u.uMode.value.set(o.behind ? 1 : 0, o.inside ? 1 : 0); this.pass(m, this.hdr);
    U.uDist.value = this.g.textures[1]; this.tq(W.chain + ':transparent');
    if (W.transparent.children.length) { r.setRenderTarget(this.hdr); r.render(W.transparent, C); }
    this.tq(W.chain + ':volume');
    if (W.volume && (!W.volume.when || W.volume.when(o.t))) {
      const v = W.volumeMat(); this._ray(v.uniforms, cam); v.uniforms.uMode.value.copy(u.uMode.value);
      if (film) this.pass(v, this.hdr);
      else { // half resolution when live
        const bl = v.blending; v.blending = THREE.NoBlending; this.pass(v, this.vol); v.blending = bl;
        if (!this.volUp) this.volUp = makePass('uniform sampler2D a; out vec4 o; void main(){ o=texture(a,vUv); }', { a: { value: null } }, { name: 'volUp', mat: { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.SrcAlphaFactor } });
        this.volUp.uniforms.a.value = this.vol.texture; this.pass(this.volUp, this.hdr);
      }
    }
    this.tq('rest');
  }
  _ray(u, cam) { u.uR.value.copy(cam.right); u.uUp.value.copy(cam.up); u.uF.value.copy(cam.fwd); u.uT.value.set(cam.tx, cam.ty, cam.sx || 0, cam.sy || 0); u.uJ.value.set(cam.jx || 0, cam.jy || 0); }
  _setCam(C, cam, W) { C.matrixWorld.makeBasis(cam.right, cam.up, cam.fwd.clone().negate()).setPosition(cam.pos); C.matrixWorldInverse.copy(C.matrixWorld).invert(); this.proj(C, cam.tx, cam.ty, cam.near || W.near, W.far, cam.sx || 0, cam.sy || 0, cam.jx || 0, cam.jy || 0); }

  /** Planar reflection of the opaque scene about n.x + d = 0 (wet street, ice, still water). */
  _mirror(W, cam, M, o) {
    const s = M.res || .5, w = Math.ceil(this.W * s), h = Math.ceil(this.H * s), r = this.r, U = W.U;
    if (!this.mir || this.mir.width !== w || this.mir.height !== h) { if (this.mir) { this.mir.dispose(); this.mirF.dispose(); if (this.mirP) this.mirP.dispose(); } this.mir = this.rt(w, h, { count: 3, depth: this.film }); if (!this.film) this.mirP = this._packed(w, h); this.mirF = this.rt(w, h, { mips: true }); }
    const n = new THREE.Vector3(...M.n), R = v => v.clone().addScaledVector(n, -2 * v.dot(n));
    const mc = { ...cam, pos: cam.pos.clone().addScaledVector(n, -2 * (cam.pos.dot(n) + M.d)), right: R(cam.right), up: R(cam.up), fwd: R(cam.fwd) };
    const C = this._mcam || (this._mcam = fixCam()), a = mc.right, b = mc.up, c = mc.fwd, p = mc.pos;
    C.matrixWorldInverse.set(a.x, a.y, a.z, -a.dot(p), b.x, b.y, b.z, -b.dot(p), -c.x, -c.y, -c.z, c.dot(p), 0, 0, 0, 1); C.matrixWorld.copy(C.matrixWorldInverse).invert();
    this.proj(C, cam.tx, cam.ty, cam.near || W.near, W.far, cam.sx || 0, cam.sy || 0, cam.jx || 0, cam.jy || 0);
    U.uCam.value.copy(p); U.uView.value.set(w, h, 2 * cam.ty / h, o.scale || 1); U.uEntry.value.copy(o.entry || NOENTRY); U.uMir.value = this.black; U.uDist.value = this.black;
    const hidden = []; for (const q of W.opaque.children) if (q.userData.noMirror && q.visible) { q.visible = false; hidden.push(q); }
    if (!this.film) selectLod(W.opaque, { persp: true, o: p, right: mc.right, up: mc.up, fwd: mc.fwd, tx: cam.tx * 1.02, ty: cam.ty * 1.02, k: h / (2 * cam.ty) / this.bias }, 2);
    r.setRenderTarget(this.film ? this.mir : this.mirP); r.setClearColor(0, 0); r.clear(true, true, false); r.render(W.opaque, C); if (!this.film) this.unpack(this.mirP, this.mir); for (const q of hidden) q.visible = true;
    const m = W.mirrorMat(); m.uniforms.gC.value = this.mir.textures[0]; m.uniforms.gA.value = this.mir.textures[1]; this._ray(m.uniforms, mc); this.pass(m, this.mirF);
    U.uMir.value = this.mirF.texture; U.uMirP.value.set(1, 1 / this.W, 1 / this.H, 0); U.uCam.value.copy(cam.pos);
  }
}
export { makeMaterial };
