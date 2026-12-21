// ---------------------------------------------------------------------------
// engine.js  -  WebGL2, no libraries.
// ---------------------------------------------------------------------------
const M4 = {
  mul(a, b) { const o = new Float64Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; } return o; },
  view(e, x, y, z) { return new Float64Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, e), -dot(y, e), -dot(z, e), 1]); },
  persp(f, asp, n, fr, jx, jy) { return new Float64Array([f / asp, 0, 0, 0, 0, f, 0, 0, -jx, -jy, (fr + n) / (n - fr), -1, 0, 0, 2 * fr * n / (n - fr), 0]); },
  ortho(r, n, f) { return new Float64Array([1 / r, 0, 0, 0, 0, 1 / r, 0, 0, 0, 0, -2 / (f - n), 0, 0, 0, -(f + n) / (f - n), 1]); },
  inv(m) { const a = Array.from(m), n = 4, I = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]; const g = (M, r, c) => M[c * 4 + r], s = (M, r, c, v) => { M[c * 4 + r] = v; }; for (let i = 0; i < n; i++) { let p = i; for (let r = i + 1; r < n; r++) if (abs(g(a, r, i)) > abs(g(a, p, i))) p = r; for (let c = 0; c < n; c++) { let t = g(a, i, c); s(a, i, c, g(a, p, c)); s(a, p, c, t); t = g(I, i, c); s(I, i, c, g(I, p, c)); s(I, p, c, t); } const d = g(a, i, i) || 1e-12; for (let c = 0; c < n; c++) { s(a, i, c, g(a, i, c) / d); s(I, i, c, g(I, i, c) / d); } for (let r = 0; r < n; r++) if (r !== i) { const f = g(a, r, i); for (let c = 0; c < n; c++) { s(a, r, c, g(a, r, c) - f * g(a, i, c)); s(I, r, c, g(I, r, c) - f * g(I, i, c)); } } } return I; },
  ident: () => new Float64Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1])
};
function basisLook(eye, tgt, roll, up) { const z = norm(sub(eye, tgt)); let x = norm(cross(up || (abs(z[1]) > .9995 ? [0, 0, -1] : [0, 1, 0]), z)), y = cross(z, x); if (roll) { const c = cos(roll), s = sin(roll), X = add(mul(x, c), mul(y, s)); y = sub(mul(y, c), mul(x, s)); x = X; } return { x, y, z }; }

class Engine {
  constructor(canvas) {
    const gl = this.gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false, stencil: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
    if (!gl) throw new Error('WebGL2 is not available'); this.canvas = canvas;
    if (!gl.getExtension('EXT_color_buffer_float')) throw new Error('float targets are not available'); this.fb = !!gl.getExtension('EXT_float_blend'); gl.getExtension('OES_texture_float_linear');
    const di = gl.getExtension('WEBGL_debug_renderer_info'); this.renderer = di ? gl.getParameter(di.UNMASKED_RENDERER_WEBGL) : '?';
    this.vao = gl.createVertexArray(); gl.bindVertexArray(this.vao); this.prog = {}; this.forms = []; this.stats = {};
    gl.disable(gl.DITHER); this.lut = {};
  }
  sh(type, src) { const gl = this.gl, s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; }
  program(name, vs, fs) { const gl = this.gl, p = gl.createProgram(), a = this.sh(gl.VERTEX_SHADER, vs), b = this.sh(gl.FRAGMENT_SHADER, fs); gl.attachShader(p, a); gl.attachShader(p, b); gl.linkProgram(p); this.prog[name] = { p, a, b, u: {}, unit: 0 }; }
  ready(name) { const gl = this.gl, P = this.prog[name]; if (P.ok) return; if (!gl.getProgramParameter(P.p, gl.LINK_STATUS)) { const m = name + '\n' + gl.getShaderInfoLog(P.a) + '\n' + gl.getShaderInfoLog(P.b) + '\n' + gl.getProgramInfoLog(P.p); throw new Error(m); } P.ok = true; const n = gl.getProgramParameter(P.p, gl.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) { const u = gl.getActiveUniform(P.p, i), nm = u.name.replace('[0]', ''); P.u[nm] = { l: gl.getUniformLocation(P.p, u.name), t: u.type, unit: -1 }; } let k = 0; for (const nm in P.u) { const t = P.u[nm].t; if (t === gl.SAMPLER_2D || t === gl.SAMPLER_2D_SHADOW) P.u[nm].unit = k++; } }
  use(name, U) { this.ready(name); const gl = this.gl, P = this.prog[name]; gl.useProgram(P.p); this.cur = P; if (U) this.set(U); }
  set(U) {
    const gl = this.gl, P = this.cur; for (const k in U) {
      const u = P.u[k]; if (!u) continue; const v = U[k]; switch (u.t) {
        case gl.FLOAT: gl.uniform1f(u.l, v); break; case gl.INT: case gl.BOOL: gl.uniform1i(u.l, v); break;
        case gl.FLOAT_VEC2: gl.uniform2fv(u.l, v); break; case gl.FLOAT_VEC3: gl.uniform3fv(u.l, v); break; case gl.FLOAT_VEC4: gl.uniform4fv(u.l, v); break; case gl.FLOAT_MAT4: gl.uniformMatrix4fv(u.l, false, v instanceof Float32Array ? v : new Float32Array(v)); break;
        case gl.SAMPLER_2D: case gl.SAMPLER_2D_SHADOW: gl.uniform1i(u.l, u.unit); gl.activeTexture(gl.TEXTURE0 + u.unit); gl.bindTexture(gl.TEXTURE_2D, v); break;
      }
    }
  }
  tex(w, h, ifmt, filt, data, fmt, type) { const gl = this.gl, t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t); if (data === undefined) gl.texStorage2D(gl.TEXTURE_2D, 1, ifmt, w, h); else gl.texImage2D(gl.TEXTURE_2D, 0, ifmt, w, h, 0, fmt, type, data); const f = filt || gl.NEAREST; gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, f); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, f); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t; }
  fbo(cols, depth, dr) { const gl = this.gl, f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); cols.forEach((c, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, c, 0)); if (depth) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, depth, 0); if (dr) gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, dr); gl.drawBuffers(cols.length ? cols.map((_, i) => gl.COLOR_ATTACHMENT0 + i) : [gl.NONE]); const s = gl.checkFramebufferStatus(gl.FRAMEBUFFER); if (s !== gl.FRAMEBUFFER_COMPLETE) throw new Error('fbo ' + s); return f; }
  init(W, H, o = {}) {
    const gl = this.gl; this.W = W; this.H = H; this.o = Object.assign({ keyRes: 4096, domRes: 2048, msaa: 0 }, o);
    // where the thread is right now
    this.tP = this.tex(TW, TW, gl.RGBA32F); this.tQ = this.tex(TW, TW, gl.RGBA32F); this.tC = this.tex(TW, TW, gl.RGBA16F); this.fLay = this.fbo([this.tP, this.tQ, this.tC]);
    this.tKey = this.shadowTex(this.o.keyRes); this.fKey = this.fbo([], this.tKey);
    this.tDomC = this.tex(this.o.domRes, this.o.domRes, gl.RGBA8, gl.LINEAR); this.tDomD = this.shadowTex(this.o.domRes); this.fDom = this.fbo([this.tDomC], this.tDomD);
    this.size(W, H);
    const lay = FS_LAY.replace('//@DEFORM', GLSL_DEFORM).replace('//@FLY', GLSL_FLY); for (let k = 0; k < 6; k++) this.program('lay' + k, VS_FULL, lay.replace('@FLYK', k)); // one small program per kind of flight: they compile side by side
    this.program('depth', VS_STRIP, FS_DEPTH); this.program('dome', VS_STRIP, FS_DOME); this.program('silk', VS_STRIP, FS_SILK); this.program('back', VS_FULL, FS_BACK); this.program('copy', VS_FULL, FS_COPY); this.program('down', VS_FULL, FS_DOWN); this.program('grade', VS_FULL, FS_GRADE);
  }
  shadowTex(r) { const gl = this.gl, t = this.tex(r, r, gl.DEPTH_COMPONENT24, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL); return t; }
  size(W, H) {
    const gl = this.gl; for (const t of this._sz || []) t(); const T = [], F = [], R = []; this.W = W; this.H = H; this.canvas.width = W; this.canvas.height = H;
    const t = (...a) => { const x = this.tex(...a); T.push(x); return x; }, f = (...a) => { const x = this.fbo(...a); F.push(x); return x; };
    this.tScn = t(W, H, gl.RGBA16F); this.tAcc = t(W, H, this.fb ? gl.RGBA32F : gl.RGBA16F, gl.NEAREST); this.fAcc = f([this.tAcc]);
    const rb = gl.createRenderbuffer(); R.push(rb); gl.bindRenderbuffer(gl.RENDERBUFFER, rb); const ms = this.o.msaa;
    if (ms) { gl.renderbufferStorageMultisample(gl.RENDERBUFFER, ms, gl.DEPTH_COMPONENT24, W, H); const rc = gl.createRenderbuffer(); R.push(rc); gl.bindRenderbuffer(gl.RENDERBUFFER, rc); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, ms, gl.RGBA16F, W, H); const fm = gl.createFramebuffer(); F.push(fm); gl.bindFramebuffer(gl.FRAMEBUFFER, fm); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, rc); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rb); this.fScn = fm; this.fRes = f([this.tScn]); }
    else { gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, W, H); this.fScn = f([this.tScn], null, rb); this.fRes = null; }
    this.bl = []; let w = W, h = H; for (let i = 0; i < 6; i++) { w = max(1, w >> 1); h = max(1, h >> 1); const x = t(w, h, gl.RGBA16F, gl.LINEAR); this.bl.push({ t: x, f: f([x]), w, h }); }
    this._sz = [() => { T.forEach(x => gl.deleteTexture(x)); F.forEach(x => gl.deleteFramebuffer(x)); R.forEach(x => gl.deleteRenderbuffer(x)); }];
  }
  setForm(k, d) { const gl = this.gl; const f = this.forms[k] || (this.forms[k] = {}); f.P = this.tex(TW, TW, gl.RGBA32F, 0, d.P, gl.RGBA, gl.FLOAT); f.C = this.tex(TW, TW, gl.RGBA8, 0, d.C, gl.RGBA, gl.UNSIGNED_BYTE); f.M = this.tex(TW, TW, gl.RGBA8, 0, d.M, gl.RGBA, gl.UNSIGNED_BYTE); f.g = new Float32Array(5 * 1024 * 4); for (let i = 0; i < 1024; i++) { f.g[i * 20] = 1; f.g[i * 20 + 5] = 1; f.g[i * 20 + 10] = 1; } f.G = this.tex(5, 1024, gl.RGBA32F, 0, f.g, gl.RGBA, gl.FLOAT); f.marks = d.marks; f.info = d.info || {}; const L = f.lo = new Float32Array(65536 * 4); for (let i = 0; i < 65536; i++) for (let e = 0; e < 4; e++) L[i * 4 + e] = d.P[i * 256 + e]; }
  setLut(k, arr) { const gl = this.gl; if (this.lut[k]) gl.deleteTexture(this.lut[k]); this.lut[k] = this.tex(256, 256, gl.RG32F, 0, arr, gl.RG, gl.FLOAT); }
  tri() { this.gl.drawArrays(this.gl.TRIANGLES, 0, 3); }
  thread(n) { this.gl.drawArrays(this.gl.TRIANGLE_STRIP, 0, n * 2); }      // <- the whole film
  lay(s, stride) { // write every point's position for this instant
    const gl = this.gl, fa = this.forms[s.a], two = s.b >= 0, fb = two ? this.forms[s.b] : fa;
    gl.activeTexture(gl.TEXTURE0); for (const f of two && fa !== fb ? [fa, fb] : [fa]) { gl.bindTexture(gl.TEXTURE_2D, f.G); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 5, 1024, gl.RGBA, gl.FLOAT, f.g); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fLay); gl.viewport(0, 0, TW, TW / stride); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
    this.use('lay' + (s.fly || 0), { uPA: fa.P, uCA: fa.C, uMA: fa.M, uGA: fa.G, uPB: fb.P, uCB: fb.C, uMB: fb.M, uGB: fb.G, uTL: this.lut[s.lut] || this.lut.none, uKA: s.a, uKB: s.b, uStride: stride, uT: s.t, uRad: s.rad, uSA: s.simA || M4.ident(), uSB: s.simB || M4.ident(), uSAr: s.simAr || 1, uSBr: s.simBr || 1, uK: s.K || new Float32Array(56), uW: s.W || [40, 1, .3, .7], uF: s.F || new Float32Array(32), uHero: s.hero || [1e9, 1e9, 0, 0], uL: s.lens || new Float32Array(20), uGrab: s.grab || [0, 0, 0, 0], uHand: s.hand || [0, 0, 0, 0], uHandN: s.handN || [0, 0, 1, 1] });
    this.tri(); gl.viewport(0, 0, this.W, this.H);
  }
  // one finished frame = K complete renders, each with its own instant, lens point, pixel offset, sun point and sky direction
  frame(film, t, o) {
    const gl = this.gl, K = o.samples, stride = o.stride || 1, n = floor(N / stride), W = this.W, H = this.H; const G = 1.0812; const al = []; { let g = 1.0; for (let i = 0; i < 30; i++) g = pow(1 + g, 1 / 9); for (let k = 0; k < 8; k++) al.push(1 / pow(g, k + 1)); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fAcc); gl.clearColor(0, 0, 0, 0); if (!o.keep) gl.clear(gl.COLOR_BUFFER_BIT); const off = o.offset || 0, KT = o.of || K; let S;
    for (let j = 0; j < K; j++) {
      const q = al.map(a => fract(.5 + (j + 1 + off) * a)); const tj = o.still ? t : t + ((K === 1 ? .5 : (((j + off) * 0.61803398875 + .31) % 1)) - .5) * (o.shutter || .55) / 60;
      const s = S = film.state(o.freeT !== undefined ? o.freeT : tj, o); if (o.cam) s.cam = Object.assign(s.cam, o.cam); if (o.patch) o.patch(s);
      const c = s.cam, B = basisLook(c.eye, c.target, c.roll || 0, c.up), f = 1 / Math.tan(c.fov * PI / 360), asp = W / H;
      const near = c.near || .02, far = c.far || 400, ang = q[2] * TAU, lr = sqrt(q[3]) * (o.nolens ? 0 : c.ap || 0) * (o.apk === undefined ? 1 : o.apk), lx = cos(ang) * lr, ly = sin(ang) * lr, fd = c.focus || len(sub(c.target, c.eye));
      const jx = K === 1 && !o.jit ? 0 : (q[0] - .5) * 2.1 / W, jy = K === 1 && !o.jit ? 0 : (q[1] - .5) * 2.1 / H; // slightly wider than one pixel
      const V = M4.view(c.eye, B.x, B.y, B.z), shear = new Float64Array([1, 0, 0, 0, 0, 1, 0, 0, -lx / fd, -ly / fd, 1, 0, -lx, -ly, 0, 1]); const VP = M4.mul(M4.persp(f, asp, near, far, jx, jy), M4.mul(shear, V)); const eye = add(c.eye, add(mul(B.x, lx), mul(B.y, ly)));
      const useDome = !(o.nodome); this.lay(s, stride);
      const L = s.look, strip = { uP: this.tP, uQ: this.tQ, uC: this.tC, uLast: n - 1, uFat: 1, uMinPx: 0 };
      // which of the two lights does this sample carry?
      const rimN = L.rimC ? (K === 1 && !o.of ? 0 : L.rimS || .3) : 0, isRim = fract((j + off) * .61803398875 + .11) < rimN; let wl = isRim ? 1 / rimN : 1 / (1 - rimN); if (!o.of && K > 1 && K < 24 && rimN) { let n = 0; for (let k = 0; k < K; k++) n += fract((k + off) * .61803398875 + .11) < rimN ? 1 : 0; wl = isRim ? K / n : K / (K - n); }
      let kd = norm(isRim ? L.rimD : L.keyD); { const r = (isRim ? .05 : L.keyR || .05) * sqrt(q[4]), a = q[5] * TAU, X = norm(cross(kd, [.3, .9, .2])), Y = cross(kd, X); if (K > 1 || o.of) kd = norm(add(kd, add(mul(X, cos(a) * r), mul(Y, sin(a) * r)))); }
      const kc = mul(isRim ? L.rimC : L.keyC, wl), sc = L.shC, sr = L.shR, wp = L.shW || 0; const mk = (d, r, cen) => { const b = basisLook(add(cen, mul(d, r * 3)), cen, 0); return M4.mul(M4.ortho(r, .0, r * 6), M4.view(add(cen, mul(d, r * 3)), b.x, b.y, b.z)); };
      const kVP = mk(kd, sr, sc), thick = L.thick || s.rad;
      gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LESS); gl.disable(gl.BLEND); gl.colorMask(true, true, true, true);
      const kr = this.o.keyRes; gl.bindFramebuffer(gl.FRAMEBUFFER, this.fKey); gl.viewport(0, 0, kr, kr); gl.clear(gl.DEPTH_BUFFER_BIT); this.use('depth', Object.assign({ uVP: kVP, uEye: kd, uOrtho: 1, uPx: 1, uFuzz: 0, uWarp: [wp, 0, 0, 0] }, strip)); this.thread(n);
      const kw = [wp, max(thick * 1.1, sr * 2.2 / kr * (1 - wp * .6)) / (sr * 6), thick * 1.0, 0];
      // sky direction for this sample: spherical Fibonacci over everything above a little below the horizon
      const J = j + off, di = o.of ? fract((J + .5) * .7548776662) : ((J * 7 + 3) % KT + .5) / KT, one = K === 1 && !o.of, dy = one ? .85 : 1 - di * 1.35, dph = J * 2.39996323, dr = sqrt(max(0, 1 - dy * dy)); let dd = one ? norm([.25, .9, .35]) : [cos(dph) * dr, dy, sin(dph) * dr]; if (L.domeUp) { const u = norm(L.domeUp), x = L.domeX || norm(cross(u, [.2, .1, 1])), z = cross(x, u); dd = add(add(mul(x, dd[0]), mul(u, dd[1])), mul(z, dd[2])); }
      const dc = lerp3(envCPU(L, dd), L.ambT || [1, 1, 1], L.ambK === undefined ? .6 : L.ambK), dw = L.domW === undefined ? wp : L.domW, dR = L.domR || sr, dVP = mk(dd, dR, sc), dRes = this.o.domRes;
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.fDom); gl.viewport(0, 0, dRes, dRes); gl.clearColor(0, 0, 0, 0); gl.clear(gl.DEPTH_BUFFER_BIT | gl.COLOR_BUFFER_BIT);
      if (useDome) { this.use('dome', Object.assign({ uVP: dVP, uEye: dd, uOrtho: 1, uPx: 1, uFuzz: 0, uWarp: [dw, 0, 0, 0], kDir: kd, kCol: L.keyC, uAmb: mul(L.amb || [.3, .3, .3], 1), sKey: this.tKey, uKeyVP: kVP, uKeyW: kw }, strip)); this.thread(n); }
      const dwv = [dw, max(thick * 1.6, dR * 2.6 / dRes * (1 - dw * .6)) / (dR * 6), thick * 1.6, 0];
      // the picture
      const eu = { eZen: L.zen, eMid: L.mid, eHor: L.hor, eGnd: L.gnd, eSide: L.side, eGlow: L.glow, eGlowD: norm(L.glowD), eSideD: norm(L.sideD), eP: L.eP, eUp: L.up || [0, 1, 0] };
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.fScn); gl.viewport(0, 0, W, H); gl.clear(gl.DEPTH_BUFFER_BIT); gl.disable(gl.DEPTH_TEST);
      this.use('back', Object.assign({ uIVP: M4.inv(VP), uCam: eye }, eu)); this.tri(); gl.enable(gl.DEPTH_TEST);
      this.use('silk', Object.assign({ uVP: VP, uEye: eye, uOrtho: 0, uPx: H * .5 * f, uFuzz: 1, uWarp: [0, 0, 0, 0], uCam: eye, kDir: kd, kCol: kc, dDir: dd, dCol: dc, sKey: this.tKey, sDomeC: this.tDomC, sDomeD: this.tDomD, uKeyVP: kVP, uDomVP: dVP, uKeyW: kw, uDomW: dwv, uFog: L.fog || 0, uFogS: L.fogS === undefined ? 1 : L.fogS, uIrid: L.irid || 0, uAO: (L.sky || 1) * 2, uSpec: L.spec === undefined ? 1 : L.spec, uBack: [0, 0, 0] }, eu, strip, o.minPx ? { uMinPx: o.minPx } : {})); this.thread(n);
      if (this.fRes) { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.fScn); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.fRes); gl.blitFramebuffer(0, 0, W, H, 0, 0, W, H, gl.COLOR_BUFFER_BIT, gl.NEAREST); }
      gl.disable(gl.DEPTH_TEST); gl.bindFramebuffer(gl.FRAMEBUFFER, this.fAcc); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); this.use('copy', { uS: this.tScn, uW: 1 }); this.tri(); gl.disable(gl.BLEND);
      if (o.sync) { if (j % o.sync === o.sync - 1) gl.finish(); } gl.flush();
    }
    if (!o.noresolve) this.resolve(K === 1 || o.test ? S.look : film.state(o.freeT !== undefined ? o.freeT : t, o).look, t, (o.total || K)); return S;
  }
  resolve(L, t, tot) {
    const gl = this.gl; let src = this.tAcc, sw = this.W, sh = this.H; gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST);
    this.bl.forEach((b, i) => { gl.bindFramebuffer(gl.FRAMEBUFFER, b.f); gl.viewport(0, 0, b.w, b.h); this.use('down', { uS: src, uD: [1 / sw * (i ? 1 : 1), 1 / sh], uW: i ? 1 : 1 / tot }); this.tri(); src = b.t; sw = b.w; sh = b.h; });
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, this.W, this.H); this.use('grade', { uS: this.tAcc, uB0: this.bl[1].t, uB1: this.bl[2].t, uB2: this.bl[4].t, uB3: this.bl[5].t, uExp: L.exp || 1, uBloom: L.bloom === undefined ? .12 : L.bloom, uSat: L.sat || 1, uVig: L.vig === undefined ? .35 : L.vig, uSeed: 0, uRes: [this.W, this.H] }); this.tri();
  }
  // the honest check: read back where every point is
  walk(film, t) {
    const gl = this.gl, s = film.state(t, {}); this.lay(s, 1); const f = this.fbo([this.tP]); const a = new Float32Array(N * 4); gl.readPixels(0, 0, TW, TW, gl.RGBA, gl.FLOAT, a); gl.deleteFramebuffer(f); return { a, s };
  }
}
function envCPU(L, d) { const p = (x, e) => pow(sat(x * .5 + .5), e), e = L.eP, y = dot(d, L.up || [0, 1, 0]) + e[3]; const ya = 1 - Math.exp(-max(y, 0) * e[0]); let c = y > 0 ? lerp3(lerp3(L.hor, L.mid, smooth(0, .55, ya)), L.zen, smooth(.4, 1, ya)) : lerp3(L.hor, L.gnd, 1 - Math.exp(y * e[0] * 4)); c = lerp3(c, L.side, p(dot(d, norm(L.sideD)), e[1]) * .75); const g = p(dot(d, norm(L.glowD)), e[2]) + .35 * p(dot(d, norm(L.glowD)), e[2] * .18); c = mad(c, L.glow, g); const M = max(...c), s = 1 - min(...c) / max(M, 1e-4), k = clamp(mix(s, .88, .75) / max(s, .05), 1, 2.2); return c.map(v => max(0, M - (M - v) * k)); }
