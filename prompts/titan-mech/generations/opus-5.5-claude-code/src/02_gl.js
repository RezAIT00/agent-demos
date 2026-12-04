// ===================================================================================
// 02 GL — WebGL2 helpers: programs, textures, framebuffers, meshes
// ===================================================================================
let gl = null;
const GLX = {};
function initGL(canvas, preserve) {
  gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false, stencil: false, premultipliedAlpha: false, preserveDrawingBuffer: !!preserve, powerPreference: 'high-performance' });
  if (!gl) throw new Error('WebGL2 not available');
  GLX.cbf = gl.getExtension('EXT_color_buffer_float');
  GLX.fl = gl.getExtension('OES_texture_float_linear');
  GLX.cbhf = gl.getExtension('EXT_color_buffer_half_float');
  GLX.dbg = gl.getExtension('WEBGL_debug_renderer_info');
  GLX.aniso = gl.getExtension('EXT_texture_filter_anisotropic');
  return gl;
}
function rendererInfo() {
  if (!GLX.dbg) return 'unknown';
  return gl.getParameter(GLX.dbg.UNMASKED_RENDERER_WEBGL) + ' | ' + gl.getParameter(GLX.dbg.UNMASKED_VENDOR_WEBGL);
}

const SHADER_HEADER = '#version 300 es\nprecision highp float;\nprecision highp int;\nprecision highp sampler3D;\nprecision highp sampler2DShadow;\n';
function compileShader(type, src, name) {
  const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(s); const lines = src.split('\n');
    const m = /ERROR: \d+:(\d+)/.exec(log); let ctx = '';
    if (m) { const ln = +m[1]; for (let i = Math.max(0, ln - 4); i < Math.min(lines.length, ln + 3); i++) ctx += (i + 1) + ': ' + lines[i] + '\n'; }
    throw new Error('Shader ' + name + ' failed:\n' + log + '\n' + ctx);
  }
  return s;
}
class Program {
  constructor(name, vs, fs, defines = '') {
    const d = defines ? defines + '\n' : '';
    const v = compileShader(gl.VERTEX_SHADER, SHADER_HEADER + d + vs, name + '.vs');
    const f = compileShader(gl.FRAGMENT_SHADER, SHADER_HEADER + d + fs, name + '.fs');
    const p = gl.createProgram(); gl.attachShader(p, v); gl.attachShader(p, f); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('Link ' + name + ': ' + gl.getProgramInfoLog(p));
    this.p = p; this.name = name; this.u = {}; this.texUnits = {};
    const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); let unit = 0;
    for (let i = 0; i < n; i++) {
      const info = gl.getActiveUniform(p, i); let nm = info.name; const isArr = nm.endsWith('[0]'); if (isArr) nm = nm.slice(0, -3);
      const loc = gl.getUniformLocation(p, info.name);
      const isSampler = [gl.SAMPLER_2D, gl.SAMPLER_3D, gl.SAMPLER_CUBE, gl.SAMPLER_2D_SHADOW, gl.SAMPLER_2D_ARRAY, gl.INT_SAMPLER_2D, gl.UNSIGNED_INT_SAMPLER_2D].includes(info.type);
      this.u[nm] = { loc, type: info.type, size: info.size, sampler: isSampler, unit: isSampler ? unit : -1 };
      if (isSampler) unit++;
    }
    gl.useProgram(p);
    for (const k in this.u) if (this.u[k].sampler) gl.uniform1i(this.u[k].loc, this.u[k].unit);
  }
  use() { if (Program.cur && Program.cur !== this && Program.audit) Program.cur.audit(); Program.cur = this; this.setS = {}; gl.useProgram(this.p); return this; }
  audit() { for (const k in this.u) if (this.u[k].sampler && !this.setS[k]) { const key = this.name + '.' + k; if (!Program.warned[key]) { Program.warned[key] = 1; console.log('[audit] sampler not set: ' + key); } } }
  set(name, v) {
    const u = this.u[name]; if (!u) return this; const l = u.loc;
    switch (u.type) {
      case gl.FLOAT: if (u.size > 1) gl.uniform1fv(l, v); else gl.uniform1f(l, v); break;
      case gl.FLOAT_VEC2: gl.uniform2fv(l, v); break;
      case gl.FLOAT_VEC3: gl.uniform3fv(l, v); break;
      case gl.FLOAT_VEC4: gl.uniform4fv(l, v); break;
      case gl.INT: case gl.BOOL: if (u.size > 1) gl.uniform1iv(l, v); else gl.uniform1i(l, v); break;
      case gl.INT_VEC2: gl.uniform2iv(l, v); break;
      case gl.FLOAT_MAT4: gl.uniformMatrix4fv(l, false, v); break;
      case gl.FLOAT_MAT3: gl.uniformMatrix3fv(l, false, v); break;
      default: if (u.sampler) { if (this.setS) this.setS[name] = 1; gl.activeTexture(gl.TEXTURE0 + u.unit); bindAnyTex(v, u.type); }
    }
    return this;
  }
  setAll(obj) { for (const k in obj) this.set(k, obj[k]); return this; }
}
Program.warned = {}; Program.audit = false;
function bindAnyTex(t, type) {
  if (type === gl.SAMPLER_3D) gl.bindTexture(gl.TEXTURE_3D, t ? (t.tex || t) : null);
  else if (type === gl.SAMPLER_CUBE) gl.bindTexture(gl.TEXTURE_CUBE_MAP, t ? (t.tex || t) : null);
  else gl.bindTexture(gl.TEXTURE_2D, t ? (t.tex || t) : null);
}

// texture formats
const FMT = {};
function initFormats() {
  FMT.rgba8 = [gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE];
  FMT.rgba16f = [gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT];
  FMT.rgba32f = [gl.RGBA32F, gl.RGBA, gl.FLOAT];
  FMT.r32f = [gl.R32F, gl.RED, gl.FLOAT];
  FMT.r16f = [gl.R16F, gl.RED, gl.HALF_FLOAT];
  FMT.rg16f = [gl.RG16F, gl.RG, gl.HALF_FLOAT];
  FMT.r8 = [gl.R8, gl.RED, gl.UNSIGNED_BYTE];
  FMT.rg8 = [gl.RG8, gl.RG, gl.UNSIGNED_BYTE];
  FMT.r11g11b10 = [gl.R11F_G11F_B10F, gl.RGB, gl.HALF_FLOAT];
  FMT.depth32 = [gl.DEPTH_COMPONENT32F, gl.DEPTH_COMPONENT, gl.FLOAT];
  FMT.depth24 = [gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT];
}
function makeTex(w, h, fmt, opts = {}) {
  const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
  const filter = opts.filter || gl.LINEAR, wrap = opts.wrap || gl.CLAMP_TO_EDGE;
  const levels = opts.mips ? Math.floor(Math.log2(Math.max(w, h))) + 1 : 1;
  gl.texStorage2D(gl.TEXTURE_2D, levels, fmt[0], w, h);
  if (opts.data) gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, w, h, fmt[1], fmt[2], opts.data);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, opts.mips ? gl.LINEAR_MIPMAP_LINEAR : filter);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
  if (opts.compare) { gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL); }
  if (opts.mips && opts.data) gl.generateMipmap(gl.TEXTURE_2D);
  if (opts.aniso && GLX.aniso) gl.texParameterf(gl.TEXTURE_2D, GLX.aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8);
  return { tex: t, w, h, fmt, levels };
}
function makeFBO(colors, depth) {
  const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f);
  const bufs = [];
  colors.forEach((c, i) => { gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, c.tex, c.level || 0); bufs.push(gl.COLOR_ATTACHMENT0 + i); });
  if (depth) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, depth.tex, 0);
  if (bufs.length) gl.drawBuffers(bufs); else { gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); }
  const st = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
  if (st !== gl.FRAMEBUFFER_COMPLETE) throw new Error('FBO incomplete ' + st);
  const w = colors.length ? colors[0].w : depth.w, h = colors.length ? colors[0].h : depth.h;
  return { fbo: f, w, h, colors, depth };
}
function bindFBO(f, vp) {
  if (!f) { gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight); return; }
  gl.bindFramebuffer(gl.FRAMEBUFFER, f.fbo); if (vp) gl.viewport(vp[0], vp[1], vp[2], vp[3]); else gl.viewport(0, 0, f.w, f.h);
}

// ---- meshes ----
// attribs: {name: {data: TypedArray, size, type?, divisor?, int?}}, index: Uint32Array
const ATTR_LOC = { aPos: 0, aNrm: 1, aUV: 2, aMatA: 3, aMatB: 4, aBone: 5, aIPos: 6, aIRot: 7, aIScl: 8, aIExtra: 9, aP0: 10, aP1: 11 };
function makeVAO(attribs, index) {
  const vao = gl.createVertexArray(); gl.bindVertexArray(vao); const bufs = {};
  for (const name in attribs) {
    const a = attribs[name]; const loc = ATTR_LOC[name]; if (loc === undefined) throw new Error('unknown attr ' + name);
    const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, a.data, a.dynamic ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW);
    gl.enableVertexAttribArray(loc);
    const type = a.data instanceof Float32Array ? gl.FLOAT : a.data instanceof Uint8Array ? gl.UNSIGNED_BYTE : a.data instanceof Uint16Array ? gl.UNSIGNED_SHORT : gl.FLOAT;
    if (a.int) gl.vertexAttribIPointer(loc, a.size, type, 0, 0); else gl.vertexAttribPointer(loc, a.size, type, !!a.normalized, 0, 0);
    if (a.divisor) gl.vertexAttribDivisor(loc, a.divisor);
    bufs[name] = b;
  }
  let ib = null; if (index) { ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, index, gl.STATIC_DRAW); }
  gl.bindVertexArray(null);
  return { vao, bufs, ib, count: index ? index.length : 0, indexType: index instanceof Uint16Array ? gl.UNSIGNED_SHORT : gl.UNSIGNED_INT };
}
function updateBuf(buf, data, len) { gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, len); }
function drawMesh(m, count, instances) {
  gl.bindVertexArray(m.vao);
  if (instances !== undefined) gl.drawElementsInstanced(gl.TRIANGLES, count || m.count, m.indexType, 0, instances);
  else gl.drawElements(gl.TRIANGLES, count || m.count, m.indexType, 0);
}
let FSQ = null;
function drawFSQ() { if (!FSQ) { FSQ = gl.createVertexArray(); } gl.bindVertexArray(FSQ); gl.drawArrays(gl.TRIANGLES, 0, 3); }
