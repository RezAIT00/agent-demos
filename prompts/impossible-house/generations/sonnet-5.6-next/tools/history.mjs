// Does a frame depend on what was rendered before it? For 120 times t, render t after two very different
// histories and compare, at every draw and clear, the GPU state that draw sees: every uniform, texture
// and vertex buffer binding and fixed-function setting. This test does not depend on pixels, so the
// GPU's own last-bit variation cannot disturb it. Also lists any room drawn without this frame's shadows.
import fs from 'node:fs';
import path from 'node:path';
import { launch, startServer, ROOT } from './browser.mjs';
const { srv, url } = await startServer();
const { browser, page } = await launch({ width: 1920, height: 1080 });
await page.goto(url + 'house.html');
await page.waitForFunction('window.__audioReady || window.__error', null, { timeout: 240000 });
const res = await page.evaluate(async () => {
  const E = window.engine, gl = E.r.getContext();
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
  // shadow maps are textures drawn during the frame: note which ones this frame drew, and which it reads
  const shadowTex = new Map();                          // texture id -> room name
  let drawnShadows = new Set(); const stale = new Set(); let shadowReads = 0;
  for (const c of Object.values(E.cells)) {
    const real = c.renderShadow.bind(c);
    c.renderShadow = (r) => { drawnShadows.add(c.name); real(r); };
  }
  const snapshot = (kind, args) => {
    const s = { command: kind + ' ' + args.join(' '), framebuffer: id(gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING)) };
    for (const n of FIXED) { const v = gl.getParameter(gl[n]); s[n] = v && v.length !== undefined ? Array.from(v).join(' ') : String(v); }
    s.caps = CAPS.filter((c) => gl.isEnabled(gl[c])).join(' ');
    if (!gl.isEnabled(gl.BLEND)) for (const n of FIXED) if (n.startsWith('BLEND_')) delete s[n];   // unused while blending is off
    if (kind === 'clear') return s;
    const p = gl.getParameter(gl.CURRENT_PROGRAM), l = layout(p), unit0 = gl.getParameter(gl.ACTIVE_TEXTURE);
    s.program = id(p);
    for (const u of l.uniforms) {
      const v = gl.getUniform(p, u.loc);
      if (SAMPLER.has(u.type)) {
        gl.activeTexture(gl.TEXTURE0 + v);
        const tex = gl.getParameter(SAMPLER.get(u.type));
        s['u ' + u.name] = `unit ${v} texture ${id(tex)}`;
        if (u.name === 'uShadowMap') {
          const room = Object.values(E.cells).find((c) => E.r.properties.get(c.shadowRT.depthTexture).__webglTexture === tex);
          if (room) { shadowReads++; if (!drawnShadows.has(room.name)) stale.add(room.name); }
        }
      } else s['u ' + u.name] = String(bits(v));
    }
    gl.activeTexture(unit0);
    for (const a of l.attribs) {
      const on = gl.getVertexAttrib(a.loc, gl.VERTEX_ATTRIB_ARRAY_ENABLED);
      s['a ' + a.name] = on ? [buf(gl.getVertexAttrib(a.loc, gl.VERTEX_ATTRIB_ARRAY_BUFFER_BINDING)), gl.getVertexAttrib(a.loc, gl.VERTEX_ATTRIB_ARRAY_SIZE), gl.getVertexAttrib(a.loc, gl.VERTEX_ATTRIB_ARRAY_STRIDE), gl.getVertexAttribOffset(a.loc, gl.VERTEX_ATTRIB_ARRAY_POINTER), gl.getVertexAttrib(a.loc, gl.VERTEX_ATTRIB_ARRAY_DIVISOR)].join(' ') : 'constant ' + bits(gl.getVertexAttrib(a.loc, gl.CURRENT_VERTEX_ATTRIB));
    }
    if (kind.startsWith('drawElements')) s.indices = buf(gl.getParameter(gl.ELEMENT_ARRAY_BUFFER_BINDING));
    return s;
  };
  let log = null;
  for (const n of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced', 'clear']) {
    const real = gl[n].bind(gl);
    gl[n] = (...a) => { if (log) log.push(snapshot(n, a)); return real(...a); };
  }
  const times = [];
  for (let k = 0; k < 80; k++) times.push(Math.round((k * 0.5 + 0.0833) * 60) / 60);
  for (let k = 0; k < 40; k++) times.push(Math.round((19.6 + k * 0.1) * 60) / 60);      // the aqueduct, densely
  for (const t of times) window.renderAt(t);            // so that every per-frame buffer has a content hash
  const histories = [(t) => [t + 13.7, t + 1.3, t - 0.9], (t) => [t + 27.3, 20.75, 5.6, 35.4, t - 0.25]];
  const fieldNames = {}, examples = [], staleRooms = {};
  let timesDiffering = 0, compared = 0;
  const started = performance.now();
  let done = 0;
  for (const t of times) {
    const logs = [];
    for (const h of histories) {
      for (const p of h(t)) window.renderAt(p);
      log = []; drawnShadows = new Set(); stale.clear();
      window.renderAt(t);
      logs.push(log); log = null;
      for (const r of stale) staleRooms[r] = (staleRooms[r] || 0) + 1;
    }
    const [a, b] = logs;
    let bad = 0;
    for (let i = 0; i < Math.max(a.length, b.length); i++) {
      const x = a[i] || {}, y = b[i] || {};
      for (const key of new Set([...Object.keys(x), ...Object.keys(y)])) {
        compared++;
        if (x[key] !== y[key]) { bad++; fieldNames[key] = (fieldNames[key] || 0) + 1; if (examples.length < 10) examples.push({ t, draw: i, of: [a.length, b.length], key, a: String(x[key]).slice(0, 90), b: String(y[key]).slice(0, 90) }); }
      }
    }
    if (bad) timesDiffering++;
    done++;
    if (done % 10 === 0) await new Promise((r) => setTimeout(r, 0));
    if (performance.now() - started > 480000) break;
  }
  return { timesTested: done, shadowMapReadsIdentified: shadowReads, stateFieldsCompared: compared, timesWhoseStateDependsOnHistory: timesDiffering, differingFieldNames: fieldNames, rendersReadingAShadowMapNotDrawnThatFrame: staleRooms, examples };
});
fs.writeFileSync(path.join(ROOT, 'checks', 'verify', 'history.json'), JSON.stringify(res, null, 1));
console.log(JSON.stringify(res));
await browser.close(); srv.close();
