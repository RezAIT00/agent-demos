// Diagnostic: catch two different pictures of one t and compare the GPU state at every draw and clear.
// node tools/statecmp.mjs 20.6 22.3
import { launch, startServer } from './browser.mjs';
const { srv, url } = await startServer();
const { browser, page } = await launch({ width: 1920, height: 1080 });
await page.goto(url + 'house.html');
await page.waitForFunction('window.__audioReady || window.__error', null, { timeout: 240000 });
const res = await page.evaluate(async (targets) => {
  const gl = window.engine.r.getContext();
  const ids = new WeakMap(); let nextId = 1;
  const id = (o) => (o ? ids.get(o) || (ids.set(o, nextId), nextId++) : 0);
  const fnv = (a) => { const u = new Uint8Array(a.buffer || a, a.byteOffset || 0, a.byteLength); let h = 2166136261; for (let i = 0; i < u.length; i++) h = Math.imul(h ^ u[i], 16777619) >>> 0; return h; };
  const content = new WeakMap();                       // buffer -> hash of what was last uploaded to it
  const bound = (target) => gl.getParameter(target === gl.ELEMENT_ARRAY_BUFFER ? gl.ELEMENT_ARRAY_BUFFER_BINDING : target === gl.ARRAY_BUFFER ? gl.ARRAY_BUFFER_BINDING : gl.UNIFORM_BUFFER_BINDING);
  for (const n of ['bufferData', 'bufferSubData']) {
    const real = gl[n].bind(gl);
    gl[n] = (...a) => {
      real(...a);
      const b = bound(a[0]), data = n === 'bufferData' ? a[1] : a[2];
      if (b && data && typeof data !== 'number') content.set(b, (n === 'bufferData' ? '' : (content.get(b) || 'old') + '+' + a[1] + ':') + fnv(data));
    };
  }
  const buf = (b) => (b ? (content.has(b) ? 'data ' + content.get(b) : 'buffer ' + id(b)) : 'none');
  const f32 = new Float32Array(1), i32 = new Int32Array(f32.buffer);
  const bits = (v) => (typeof v === 'number' ? ((f32[0] = v), i32[0]) : typeof v === 'boolean' ? +v : Array.from(v, (x) => ((f32[0] = x), i32[0])).join(' '));
  const SAMPLER = new Map([[gl.SAMPLER_2D, gl.TEXTURE_BINDING_2D], [gl.SAMPLER_2D_SHADOW, gl.TEXTURE_BINDING_2D], [gl.SAMPLER_CUBE, gl.TEXTURE_BINDING_CUBE_MAP], [gl.SAMPLER_3D, gl.TEXTURE_BINDING_3D], [gl.SAMPLER_2D_ARRAY, gl.TEXTURE_BINDING_2D_ARRAY]]);
  const layouts = new WeakMap();
  const layout = (p) => {
    let l = layouts.get(p);
    if (l) return l;
    l = { uniforms: [], attribs: [] };
    for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) {
      const u = gl.getActiveUniform(p, i), base = u.name.replace(/\[0\]$/, '');
      for (let k = 0; k < u.size; k++) { const name = u.size > 1 ? `${base}[${k}]` : u.name; const loc = gl.getUniformLocation(p, name); if (loc) l.uniforms.push({ name, loc, type: u.type }); }
    }
    for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_ATTRIBUTES); i++) { const a = gl.getActiveAttrib(p, i); const loc = gl.getAttribLocation(p, a.name); if (loc >= 0) l.attribs.push({ name: a.name, loc }); }
    layouts.set(p, l);
    return l;
  };
  const FIXED = ['VIEWPORT', 'SCISSOR_BOX', 'COLOR_WRITEMASK', 'DEPTH_FUNC', 'DEPTH_WRITEMASK', 'DEPTH_CLEAR_VALUE', 'COLOR_CLEAR_VALUE', 'STENCIL_CLEAR_VALUE', 'STENCIL_FUNC', 'STENCIL_REF', 'STENCIL_VALUE_MASK', 'STENCIL_WRITEMASK', 'STENCIL_FAIL', 'STENCIL_PASS_DEPTH_FAIL', 'STENCIL_PASS_DEPTH_PASS', 'BLEND_SRC_RGB', 'BLEND_DST_RGB', 'BLEND_SRC_ALPHA', 'BLEND_DST_ALPHA', 'BLEND_EQUATION_RGB', 'BLEND_EQUATION_ALPHA', 'CULL_FACE_MODE', 'FRONT_FACE', 'POLYGON_OFFSET_FACTOR', 'POLYGON_OFFSET_UNITS', 'DEPTH_RANGE'];
  const CAPS = ['BLEND', 'DEPTH_TEST', 'STENCIL_TEST', 'SCISSOR_TEST', 'CULL_FACE', 'POLYGON_OFFSET_FILL', 'DITHER', 'SAMPLE_ALPHA_TO_COVERAGE'];
  const snapshot = (kind, args) => {
    const s = { command: kind + ' ' + args.join(' '), framebuffer: id(gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING)) };
    for (const n of FIXED) { const v = gl.getParameter(gl[n]); s[n] = v && v.length !== undefined ? Array.from(v).join(' ') : String(v); }
    s.caps = CAPS.filter((c) => gl.isEnabled(gl[c])).join(' ');
    if (kind === 'clear') return s;
    const p = gl.getParameter(gl.CURRENT_PROGRAM), l = layout(p), unit0 = gl.getParameter(gl.ACTIVE_TEXTURE);
    s.program = id(p);
    for (const u of l.uniforms) {
      const v = gl.getUniform(p, u.loc);
      if (SAMPLER.has(u.type)) { gl.activeTexture(gl.TEXTURE0 + v); s['u ' + u.name] = `unit ${v} texture ${id(gl.getParameter(SAMPLER.get(u.type)))}`; } else s['u ' + u.name] = String(bits(v));
    }
    gl.activeTexture(unit0);
    for (const a of l.attribs) s['a ' + a.name] = [buf(gl.getVertexAttrib(a.loc, gl.VERTEX_ATTRIB_ARRAY_BUFFER_BINDING)), gl.getVertexAttrib(a.loc, gl.VERTEX_ATTRIB_ARRAY_ENABLED), gl.getVertexAttrib(a.loc, gl.VERTEX_ATTRIB_ARRAY_SIZE), gl.getVertexAttrib(a.loc, gl.VERTEX_ATTRIB_ARRAY_STRIDE), gl.getVertexAttribOffset(a.loc, gl.VERTEX_ATTRIB_ARRAY_POINTER), gl.getVertexAttrib(a.loc, gl.VERTEX_ATTRIB_ARRAY_DIVISOR), gl.getVertexAttrib(a.loc, gl.VERTEX_ATTRIB_ARRAY_ENABLED) ? '' : String(bits(gl.getVertexAttrib(a.loc, gl.CURRENT_VERTEX_ATTRIB)))].join(' ');
    if (kind.startsWith('drawElements')) s.indices = buf(gl.getParameter(gl.ELEMENT_ARRAY_BUFFER_BINDING));
    return s;
  };
  let log = null;
  for (const n of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced', 'clear']) {
    const real = gl[n].bind(gl);
    gl[n] = (...a) => { if (log) log.push(snapshot(n, a)); return real(...a); };
  }
  // one pass with the upload hook in place, so every per-frame buffer has a known content hash
  for (const t of [0.4, 6.6, 12, 17.8, 20.6, 22.3, 28.6]) window.renderAt(t);
  const grab = () => { const p = new Uint8Array(1920 * 1080 * 4); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, 1920, 1080, gl.RGBA, gl.UNSIGNED_BYTE, p); return p; };
  const others = [0.4, 2.1, 5.6, 9.9, 12, 15.2, 17.8, 20.9, 23.6, 26.2, 29.9, 32.66, 34.5, 35.5, 37.6, 38.6, 39.7, 6.6, 28.6];
  const out = [];
  const started = performance.now();
  for (const t of targets) {
    const run = () => { window.renderAt(0.4); log = []; window.renderAt(t); const l = log; log = null; return { l, p: grab() }; };
    let a = null, b = null, tries = 0;
    const t0 = performance.now();
    for (let i = 0; i < 200 && !b && performance.now() - t0 < 100000 && performance.now() - started < 430000; i++) {
      for (let k = 0; k < 3; k++) window.renderAt(others[(i * 7 + k) % others.length]);
      const cur = run(); tries++;
      if (!a) a = cur; else if (!cur.p.every((v, k) => v === a.p[k])) b = cur;
      if (i % 10 === 9) await new Promise((r) => setTimeout(r, 0));
    }
    if (!b) { out.push({ t, onlyOnePicture: true, tries, draws: a.l.length }); continue; }
    let bytes = 0; for (let k = 0; k < a.p.length; k++) if (a.p[k] !== b.p[k]) bytes++;
    const diffs = []; let fields = 0, compared = 0;
    for (let i = 0; i < Math.max(a.l.length, b.l.length); i++) {
      const x = a.l[i] || {}, y = b.l[i] || {};
      for (const key of new Set([...Object.keys(x), ...Object.keys(y)])) { compared++; if (x[key] !== y[key]) { fields++; if (diffs.length < 14) diffs.push({ draw: i, key, a: String(x[key]).slice(0, 110), b: String(y[key]).slice(0, 110) }); } }
    }
    out.push({ t, bytesBetweenPictures: bytes, tries, drawsAndClears: [a.l.length, b.l.length], stateFieldsCompared: compared, stateFieldsDiffering: fields, diffs });
  }
  return out;
}, process.argv.slice(2).map(Number));
console.log(JSON.stringify(res, null, 1));
await browser.close(); srv.close();
