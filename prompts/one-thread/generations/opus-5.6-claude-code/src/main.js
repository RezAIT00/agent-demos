// main.js - load, build the forms in workers, then either serve renderAt() or play live.
const Q = new URLSearchParams(location.search), RENDER = Q.get('render') === '1';
const BUILD = ['buildPeacock', 'buildTiger', 'buildReef', 'buildBalloons', 'buildCity'];
let eng;
function sew(k) { return new Promise((ok, no) => { const src = document.getElementById('sew').textContent + `\nconst __r=${BUILD[k]}();postMessage(__r,[__r.P.buffer,__r.C.buffer,__r.M.buffer]);`; const w = new Worker(URL.createObjectURL(new Blob([src], { type: 'text/javascript' }))); w.onmessage = e => { ok(e.data); w.terminate(); }; w.onerror = e => no(new Error(BUILD[k] + ': ' + e.message + ' @' + e.lineno)); }); }
async function boot() {
  document.body.className = RENDER ? 'render' : 'live';
  const cv = document.getElementById('c'); eng = new Engine(cv); const W = +(Q.get('w') || 1080), H = +(Q.get('h') || 1350); eng.init(W, H, RENDER ? { keyRes: 4096, domRes: 2048, msaa: 4 } : { keyRes: 2048, domRes: 1024, msaa: 4 }); eng.setLut('none', new Float32Array(131072));
  const t0 = performance.now(); const only = Q.get('forms'); await Promise.all(BUILD.map(async (_, k) => { if (only && !only.split(',').includes('' + k)) return; const d = await sew(k); eng.stats[k] = { used: d.used, cost: d.cost, over: d.over, ms: performance.now() - t0 | 0 }; eng.setForm(k, d); }));
  buildLuts(eng);
  const SPF = +(Q.get('spp') || 48);
  window.renderAt = (t, o = {}) => { eng.frame(Film, t, Object.assign({ samples: SPF, stride: 1, sync: 8 }, o)); eng.gl.finish(); return t; };
  // the honest check: read every point back from the GPU and walk the thread from its first point to its last
  window.walk = t => { const { a, s } = eng.walk(Film, t), n = a.length / 4, d = new Float32Array(n - 1), r = new Float32Array(n - 1); let L = 0, bad = 0, mx = 0, mi = 0, mr = 0, mri = 0; for (let i = 0; i < n - 1; i++) { const o = i * 4, q = Math.hypot(a[o + 4] - a[o], a[o + 5] - a[o + 1], a[o + 6] - a[o + 2]); if (!(q >= 0)) bad++; d[i] = q; r[i] = q / Math.max(a[o + 3], 1e-9); L += q; if (q > mx) { mx = q; mi = i; } if (r[i] > mr) { mr = r[i]; mri = i; } } const u = s.frame === 'x' ? 1 : 1, sd = Float32Array.from(d).sort(), sr = Float32Array.from(r).sort(), Q = (z, p) => z[Math.floor(p * (z.length - 1))]; return { t, points: n, segments: n - 1, notANumber: bad, length: L, median: Q(sd, .5), p999: Q(sd, .999), max: mx, maxAt: mi, over: [.03, .06, .1, .2, .5].map(z => d.filter(q => q > z).length), ratioMedian: Q(sr, .5), ratioMax: mr, ratioAt: mri, worst: (() => { const w = []; for (let i = 0; i < n - 1; i++) if (d[i] > .1) { const l = w[w.length - 1]; if (l && i - l[1] < 400) { l[1] = i; l[2]++; l[3] = Math.max(l[3], d[i]); } else w.push([i, i, 1, d[i]]); } return w.sort((a, b) => b[3] - a[3]).slice(0, 6); })() }; };
  window.info = () => ({ renderer: eng.renderer, stats: eng.stats, marks: eng.forms.map(f => f.marks) });
  { // let the shaders finish compiling side by side while the thread on the loading screen keeps winding
    const gl = eng.gl, px = gl.getExtension('KHR_parallel_shader_compile'); if (px && !RENDER) while (Object.values(eng.prog).some(p => !gl.getProgramParameter(p.p, px.COMPLETION_STATUS_KHR))) await new Promise(r => setTimeout(r, 30)); }
  if (!RENDER) { // draw one coarse frame with every program once, so that nothing has to be compiled in mid-film
    for (const t of [0, 4.4, 7.8, 13.2, 18.2, 24.6]) { eng.frame(Film, t, { samples: 1, stride: 16 }); eng.gl.flush(); await new Promise(r => setTimeout(r, 0)); } eng.gl.finish(); goLive(eng); }
  window.ready = true;
}
boot().catch(e => { console.error(e); window.failed = '' + (e.stack || e); });
