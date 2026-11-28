// Perf overlay (WP-A). F3 toggles it (also engine.perf.toggle()). Costs nothing while hidden.
// Shows: FPS, frame CPU ms (step incl. render submit), GPU ms (EXT_disjoint_timer_query_webgl2 when the browser exposes it), scene draw calls / triangles,
// post-stack draws, geometries/textures, and a per-system update+sync ms table + a frame-time graph.
// performance.now() is used ONLY here (diagnostics) - never in simulation or visuals.
export class PerfOverlay {
  constructor(engine) {
    this.engine = engine;
    this.visible = false;
    this.el = null; this.cv = null; this.ctx = null;
    this.cpu = 0; this.gpu = -1; this.fps = 0; this.frameMs = 0; this.gpuSegs = {};
    this._hist = new Float32Array(120); this._hi = 0;
    this._sys = new Map();           // system -> { u, s } smoothed ms
    this._lastNow = 0; this._lastText = 0; this._t0 = 0;
    this._qCur = null; this._ext = null; this._pending = []; this._segName = null;
    if (typeof window !== 'undefined') {
      this._onKey = (e) => { if (e.code === 'F3') { e.preventDefault(); this.toggle(); } };
      window.addEventListener('keydown', this._onKey);
    }
  }
  toggle(v) {
    this.visible = v === undefined ? !this.visible : !!v;
    if (this.visible && !this.el) this._build();
    if (this.el) this.el.style.display = this.visible ? 'block' : 'none';
    return this.visible;
  }
  _build() {
    const el = (this.el = document.createElement('div'));
    el.style.cssText = 'position:fixed;left:8px;top:8px;z-index:99999;font:11px/1.35 ui-monospace,Consolas,monospace;color:#bdf;background:rgba(4,10,20,.72);' +
      'border:1px solid rgba(120,180,255,.35);padding:6px 8px;border-radius:4px;pointer-events:none;white-space:pre;min-width:250px';
    this.txt = document.createElement('div'); el.appendChild(this.txt);
    const cv = (this.cv = document.createElement('canvas')); cv.width = 240; cv.height = 40; cv.style.cssText = 'display:block;margin-top:4px;width:240px;height:40px';
    el.appendChild(cv); this.ctx = cv.getContext('2d');
    document.body.appendChild(el);
    const gl = this.engine.renderer.getContext();
    this._gl = gl; this._ext = gl.getExtension('EXT_disjoint_timer_query_webgl2');
  }

  // ---- hooks called by Engine.step/render only when visible -------------------------------------------------------------------
  begin() { this._t0 = performance.now(); }
  system(sys, phase, ms) {
    let r = this._sys.get(sys); if (!r) this._sys.set(sys, (r = { u: 0, s: 0 }));
    r[phase] = r[phase] * 0.9 + ms * 0.1;
  }
  // GPU time via EXT_disjoint_timer_query_webgl2, as SEQUENTIAL segments (queries cannot nest): far / mid / near depth passes and the post stack.
  gpuBegin() { this._segName = null; }
  gpuSeg(name) {
    if (!this._ext) return;
    const gl = this._gl;
    if (this._qCur) { gl.endQuery(this._ext.TIME_ELAPSED_EXT); this._pending.push({ q: this._qCur, name: this._segName }); this._qCur = null; }
    if (name) { this._qCur = gl.createQuery(); this._segName = name; gl.beginQuery(this._ext.TIME_ELAPSED_EXT, this._qCur); }
  }
  gpuEnd() {
    if (!this._ext) return;
    this.gpuSeg(null);
    const gl = this._gl;
    while (this._pending.length) {
      const it = this._pending[0];
      if (!gl.getQueryParameter(it.q, gl.QUERY_RESULT_AVAILABLE)) break;
      if (!gl.getParameter(this._ext.GPU_DISJOINT_EXT)) { const ms = gl.getQueryParameter(it.q, gl.QUERY_RESULT) / 1e6; const o = this.gpuSegs[it.name]; this.gpuSegs[it.name] = o === undefined ? ms : o * 0.9 + ms * 0.1; }
      gl.deleteQuery(it.q); this._pending.shift();
    }
    let sum = 0, any = false; for (const k in this.gpuSegs) { sum += this.gpuSegs[k]; any = true; }
    this.gpu = any ? sum : -1;
    if (this._pending.length > 12) { for (const it of this._pending) gl.deleteQuery(it.q); this._pending.length = 0; }   // results never arrived: drop
  }
  end() {
    const now = performance.now();
    const cpu = now - this._t0;
    this.cpu = this.cpu * 0.9 + cpu * 0.1;
    if (this._lastNow) { const d = now - this._lastNow; this.frameMs = this.frameMs * 0.9 + d * 0.1; this.fps = 1000 / Math.max(0.01, this.frameMs); this._hist[this._hi = (this._hi + 1) % this._hist.length] = d; }
    this._lastNow = now;
    if (now - this._lastText > 250) { this._lastText = now; this._draw(); }
  }
  _draw() {
    const e = this.engine, s = e.stats();
    let lines = `FPS ${this.fps.toFixed(0).padStart(4)}   frame ${this.frameMs.toFixed(2)} ms\n` +
      `CPU ${this.cpu.toFixed(2)} ms   GPU ${this.gpu >= 0 ? this.gpu.toFixed(2) + ' ms  (' + Object.keys(this.gpuSegs).map((k) => k + ' ' + this.gpuSegs[k].toFixed(1)).join(' / ') + ')' : 'n/a (no timer query)'}\n` +
      `draws ${s.drawCalls}   tris ${(s.triangles / 1000).toFixed(1)}k   post ${s.postCalls}\n` +
      `geo ${s.geometries}  tex ${s.textures}  sys ${s.systems}  q:${e.quality}  ${e.width}x${e.height}\n`;
    const rows = [];
    let i = 0;
    for (const sys of e.systems) { const r = this._sys.get(sys); if (r) rows.push([(sys.name || (sys.constructor && sys.constructor.name !== 'Object' ? sys.constructor.name : 'sys' + i)), r.u, r.s, sys.order]); i++; }
    rows.sort((a, b) => b[1] + b[2] - a[1] - a[2]);
    for (const r of rows.slice(0, 7)) lines += `  ${String(r[0]).slice(0, 18).padEnd(18)} u ${r[1].toFixed(2)}  s ${r[2].toFixed(2)}  [${r[3]}]\n`;
    this.txt.textContent = lines.trimEnd();
    const c = this.ctx, w = this.cv.width, h = this.cv.height;
    c.clearRect(0, 0, w, h);
    c.fillStyle = 'rgba(255,255,255,.08)'; c.fillRect(0, h - (16.7 / 40) * h, w, 1);
    c.fillStyle = '#7cf';
    const n = this._hist.length;
    for (let k = 0; k < n; k++) { const v = this._hist[(this._hi + 1 + k) % n]; const bh = Math.min(h, (v / 40) * h); c.fillRect(k * (w / n), h - bh, Math.max(1, w / n - 0.5), bh); }
  }
  dispose() { if (this._onKey) window.removeEventListener('keydown', this._onKey); if (this.el) this.el.remove(); }
}
