// ---------------------------------------------------------------------------
// ui.js - the film, live: play, pause, look around, take hold of the thread and pull.
// ---------------------------------------------------------------------------
function goLive(eng) {
  const gl = eng.gl, cv = eng.canvas, $ = id => document.getElementById(id), body = document.body;
  // quality ladder: every step is the same film, drawn with more points of the thread, more light samples and more pixels
  const LV = [[8, 1, .45], [8, 2, .5], [4, 2, .6], [4, 2, .75], [2, 2, .75], [2, 3, .85], [2, 4, 1], [1, 4, 1], [1, 6, 1], [1, 8, 1], [1, 12, 1]];
  let lv = 4, ceil = LV.length - 1, T = 0, playing = !matchMedia('(prefers-reduced-motion:reduce)').matches, last = 0, acc = 0, dirty = true, size = [0, 0], S = null, idleAt = 0, hidden = false;
  if (Q.get('q')) lv = ceil = clamp(+Q.get('q'), 0, LV.length - 1);
  if (Q.get('t')) { T = +Q.get('t'); }
  const view = { yaw: 0, pitch: 0, zoom: 1 }, want = { yaw: 0, pitch: 0, zoom: 1 };
  const fit = () => { const r = min(innerWidth / 4, innerHeight / 5), cw = Math.floor(r * 4), ch = Math.floor(r * 5); cv.style.width = cw + 'px'; cv.style.height = ch + 'px'; const k = min(1, 1080 / (cw * devicePixelRatio)) * devicePixelRatio * LV[lv][2], w = max(160, Math.round(cw * k / 2) * 2), h = max(200, Math.round(ch * k / 2) * 2); if (w !== size[0] || h !== size[1]) { size = [w, h]; eng.size(w, h); dirty = true; } };
  addEventListener('resize', () => { fit(); });

  // ---- how long does the graphics card take? (timer query where there is one, otherwise the pace of the frames)
  const tq = gl.getExtension('EXT_disjoint_timer_query_webgl2'); const pend = []; let ms = 0, nMs = 0, pace = 16, settle = 0;
  const step = d => { const n = clamp(lv + d, 0, ceil); if (n === lv) return; lv = n; nMs = 0; settle = 20; fit(); };
  const judge = () => { while (pend.length && gl.getQueryParameter(pend[0], gl.QUERY_RESULT_AVAILABLE)) { const q = pend.shift(); if (!gl.getParameter(tq.GPU_DISJOINT_EXT)) { const v = gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6; ms = nMs ? mix(ms, v, .12) : v; nMs++; } gl.deleteQuery(q); } if (settle > 0) { settle--; nMs = 0; return; }
    if (tq) { if (nMs > 12) { if (ms > 14.5) { step(ms > 30 ? -2 : -1); } else if (nMs > 70 && lv < ceil) { const a = LV[lv], b = LV[lv + 1], grow = (b[1] * (.35 + .65 * b[2] * b[2]) / b[0] ** .8) / (a[1] * (.35 + .65 * a[2] * a[2]) / a[0] ** .8); if (ms * grow < 11.5) step(1); else nMs = 13; } } }
    else if (pace > 24) { ceil = max(0, lv - 1); step(-1); pace = 16; } };

  // ---- sound: the same score as the film's, made here in a worker, looped without a seam
  const AC = window.AudioContext || window.webkitAudioContext; let ac = null, buf = null, src = null, vol = null, master = null, a0 = 0, sound = true, score = null, hum = null;
  const wk = new Worker(URL.createObjectURL(new Blob([renderScore.toString() + ';onmessage=e=>{const r=renderScore(e.data);postMessage(r,[r.L.buffer,r.R.buffer]);}'], { type: 'text/javascript' })));
  wk.onmessage = e => { score = e.data; wk.terminate(); if (ac) mount(); }; wk.postMessage(48000);
  const mount = () => { if (!score || buf) return; buf = ac.createBuffer(2, score.L.length, score.sr); buf.copyToChannel(score.L, 0); buf.copyToChannel(score.R, 1); score = null; if (playing && !grab) start(); };
  const wake = () => { if (!AC) return; if (!ac) { ac = new AC({ latencyHint: 'interactive' }); master = ac.createGain(); master.gain.value = sound ? 1 : 0; master.connect(ac.destination); mount(); } if (ac.state === 'suspended') ac.resume(); icons(); };
  const start = () => { if (!ac || !buf || src) return; src = ac.createBufferSource(); vol = ac.createGain(); src.buffer = buf; src.loop = true; src.connect(vol).connect(master); const n = ac.currentTime + .02; vol.gain.setValueAtTime(0, n); vol.gain.linearRampToValueAtTime(1, n + .12); src.start(n, ((T + .02) % 30 + 30) % 30); a0 = n - T - .02; };
  const stop = (f = .12) => { if (!src) return; const s = src, n = ac.currentTime; vol.gain.cancelScheduledValues(n); vol.gain.setValueAtTime(vol.gain.value, n); vol.gain.linearRampToValueAtTime(0, n + f); s.stop(n + f + .02); src = vol = null; };
  const heard = () => src && ac.state === 'running' ? ac.currentTime - a0 - (ac.outputLatency || ac.baseLatency || 0) : null;
  const PENTA = [50, 54, 57, 59, 62, 66, 69, 71, 74, 78, 81]; let pl = {};
  const pluck = (k, v = .3) => { if (!ac || !sound || ac.state !== 'running') return; const m = PENTA[clamp(k, 0, PENTA.length - 1)]; if (!pl[m]) { const sr = ac.sampleRate, f = 440 * pow(2, (m - 69) / 12), n = Math.round(sr / f - .5), b = ac.createBuffer(1, Math.floor(sr * 1.6), sr), d = b.getChannelData(0); let lp = 0; for (let i = 0; i < d.length; i++) { if (i < n) { lp += .35 * (Math.random() * 2 - 1 - lp); d[i] = lp; } else d[i] = .4975 * (d[i - n] + d[i > n ? i - n - 1 : 0]); } for (let i = 0; i < 60; i++) d[i] *= i / 60; for (let i = 0; i < 4000; i++) d[d.length - 1 - i] *= i / 4000; pl[m] = b; } const s = ac.createBufferSource(), g = ac.createGain(); g.gain.value = v; s.buffer = pl[m]; s.connect(g).connect(master); s.start(); };
  const tense = x => { if (!ac || !sound || ac.state !== 'running') return; if (!hum) { const f = ac.createBiquadFilter(), g = ac.createGain(), o = [1, 1.004, 2.002].map((r, i) => { const q = ac.createOscillator(), h = ac.createGain(); q.type = i < 2 ? 'triangle' : 'sine'; q.frequency.value = 73.4 * r; h.gain.value = i < 2 ? .5 : .25; q.connect(h).connect(f); q.start(); return [q, r]; }); f.type = 'lowpass'; f.frequency.value = 200; g.gain.value = 0; f.connect(g).connect(master); hum = { f, g, o }; } const n = ac.currentTime; hum.g.gain.setTargetAtTime(.20 * min(1, x), n, .08); hum.f.frequency.setTargetAtTime(180 + 700 * min(1, x), n, .08); hum.o.forEach(([q, r]) => q.frequency.setTargetAtTime(73.4 * r * pow(2, min(1.2, x) * .75), n, .07)); };

  // ---- buttons
  const icons = () => { $('b-play').className = playing ? '' : 'alt'; $('b-hand').className = mode === 'turn' ? 'alt' : ''; $('b-snd').className = sound && ac && ac.state === 'running' ? '' : 'alt'; body.classList.toggle('turn', mode === 'turn'); };
  let mode = 'pull', grab = null, back = null;
  const play = on => { playing = on; if (on) start(); else stop(); acc = 0; dirty = true; icons(); };
  $('b-play').onclick = () => { wake(); play(!playing); }; $('b-hand').onclick = () => { mode = mode === 'pull' ? 'turn' : 'pull'; icons(); };
  $('b-snd').onclick = () => { const was = ac && ac.state === 'running'; if (was) sound = !sound; else sound = true; wake(); if (master) master.gain.setTargetAtTime(sound ? 1 : 0, ac.currentTime, .04); icons(); }; $('b-home').onclick = () => { want.yaw = Math.round(want.yaw / TAU) * TAU; want.pitch = 0; want.zoom = 1; };
  const stir = () => { idleAt = performance.now() + 2600; if (hidden) { hidden = false; body.classList.remove('idle'); } }; addEventListener('pointermove', stir); addEventListener('pointerdown', stir);
  addEventListener('keydown', e => { stir(); if (e.target.tagName === 'BUTTON' && (e.key === ' ' || e.key === 'Enter')) return; if (e.key === ' ') { e.preventDefault(); wake(); play(!playing); } else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { T = ((T + (e.key === 'ArrowRight' ? 1 : -1) * (e.shiftKey ? 1 / 60 : 1)) % 30 + 30) % 30; if (src) { stop(.05); start(); } dirty = true; } else if (e.key === 'm' || e.key === 'M') $('b-snd').click(); });

  // ---- the hand
  const lens = () => { const c = S.cam, B = basisLook(c.eye, c.target, c.roll || 0, c.up), f = 1 / Math.tan(c.fov * PI / 360); return { c, B, f }; };
  const ndc = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2]; };
  const at = (n, z) => { const { c, B, f } = lens(); return add(c.eye, add(add(mul(B.x, n[0] * z / f * .8), mul(B.y, n[1] * z / f)), mul(B.z, -z))); };
  const STR = 8; let fb = null, rd = null;
  function find(n) { // which point of the thread is under the finger? ask the points themselves
    eng.lay(S, STR); if (!fb) { fb = eng.fbo([eng.tP]); rd = new Float32Array(N / STR * 4); } gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.readPixels(0, 0, TW, TW / STR, gl.RGBA, gl.FLOAT, rd);
    const { c, B, f } = lens(), hpx = cv.clientHeight / 2, near = c.near || .02, cand = []; let zm = 1e9; for (let i = 0; i < rd.length; i += 4) { const x = rd[i] - c.eye[0], y = rd[i + 1] - c.eye[1], z = rd[i + 2] - c.eye[2], d = -(x * B.z[0] + y * B.z[1] + z * B.z[2]); if (d < near) continue; const u = ((x * B.x[0] + y * B.x[1] + z * B.x[2]) * f / d / .8 - n[0]) * hpx * .8, v = ((x * B.y[0] + y * B.y[1] + z * B.y[2]) * f / d - n[1]) * hpx, q = Math.hypot(u, v) - rd[i + 3] * f / d * hpx; if (q < 22) { cand.push([i / 4, q, d]); if (q < 9 && d < zm) zm = d; } }
    if (!cand.length) return null; if (zm > 1e8) { cand.sort((a, b) => a[1] - b[1]); zm = cand[0][2]; } let best = null, bs = 1e9; for (const k of cand) if (k[2] < zm * 1.03) { const s = max(0, k[1]) + (k[2] / zm - 1) * 200; if (s < bs) { bs = s; best = k; } } if (!best) return null; const j = best[0], P = o => [rd[o * 4], rd[o * 4 + 1], rd[o * 4 + 2]]; const seg = []; for (let k = max(1, j - 40); k < min(rd.length / 4, j + 40); k++) seg.push(len(sub(P(k), P(k - 1))) / STR); seg.sort((a, b) => a - b);
    return { i: j * STR, z: best[2], p: P(j), seg: clamp(seg[seg.length >> 1], .002 * S.rad / .0062, .04), r: clamp(rd[j * 4 + 3] / S.rad, .5, 45) }; }
  const ptr = new Map(); let turn = null, pinch = 0;
  cv.addEventListener('contextmenu', e => e.preventDefault());
  cv.addEventListener('pointerdown', e => { wake(); cv.setPointerCapture(e.pointerId); ptr.set(e.pointerId, [e.clientX, e.clientY]); if (ptr.size === 2) { if (grab) letGo(); const [a, b] = [...ptr.values()]; pinch = Math.hypot(a[0] - b[0], a[1] - b[1]); turn = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; return; }
    const n = ndc(e), hit = S && !grab && e.button === 0 && mode === 'pull' && !e.shiftKey ? find(n) : null; if (hit) { back = null; stop(.18); grab = { ...hit, n0: n, n, h: hit.p.slice(), v: [0, 0, 0], on: true, a: 0, stretch: 0, half: 60 }; body.classList.add('held'); pluck(Math.round((n[1] * .5 + .5) * 10), .34); } else turn = [e.clientX, e.clientY]; dirty = true; });
  cv.addEventListener('pointermove', e => { if (!ptr.has(e.pointerId)) return; ptr.set(e.pointerId, [e.clientX, e.clientY]); if (grab && grab.on) grab.n = ndc(e); else if (turn) { let x = e.clientX, y = e.clientY; if (ptr.size === 2) { const [a, b] = [...ptr.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); want.zoom = clamp(want.zoom * pinch / max(d, 1), .35, 3); pinch = d; x = (a[0] + b[0]) / 2; y = (a[1] + b[1]) / 2; } want.yaw -= (x - turn[0]) * .0055; want.pitch = clamp(want.pitch + (y - turn[1]) * .0045, -1.4, 1.4); turn = [x, y]; } });
  const letGo = () => { if (!grab || !grab.on) return; grab.on = false; grab.t = performance.now(); grab.h1 = grab.h.slice(); grab.half1 = grab.half; body.classList.remove('held'); [9, 7, 5, 4, 2].forEach((k, i) => setTimeout(() => pluck(k, .10 + .10 * min(1, grab ? grab.stretch : 0)), i * 95)); };
  const up = e => { ptr.delete(e.pointerId); if (grab && grab.on) letGo(); turn = ptr.size === 1 ? [...ptr.values()][0] : null; }; cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  cv.addEventListener('wheel', e => { e.preventDefault(); want.zoom = clamp(want.zoom * Math.exp(e.deltaY * .0011), .35, 3); stir(); }, { passive: false }); cv.addEventListener('dblclick', () => $('b-home').click());
  function hand(dt) { // the held point follows the finger on a spring; the farther it is pulled, the more of the thread comes away
    const g = grab, { B, f } = lens(), size = g.z / f; // half the height of the picture at that distance
    if (g.on) { const dx = [g.n[0] - g.n0[0], g.n[1] - g.n0[1]], d = Math.hypot(dx[0] * .8, dx[1]); let to = add(g.p, add(add(mul(B.x, dx[0] * .8 * size), mul(B.y, dx[1] * size)), mul(B.z, min(.42, d * .5) * size))); const st = 190, dp = 19; let n = 4; while (n--) { const h = dt / 4; for (let k = 0; k < 3; k++) { g.v[k] += ((to[k] - g.h[k]) * st - g.v[k] * dp) * h; g.h[k] += g.v[k] * h; } } const L = len(sub(g.h, g.p)); g.stretch = L / size; const goal = 40 + 5.2 * L / g.seg + 21000 * pow(min(1.2, g.stretch), 1.6); g.half = max(g.half, mix(g.half, goal, 1 - Math.exp(-dt * 7))); tense(g.stretch); }
    else { const u = (performance.now() - g.t) / 1000 / (.45 + .55 * min(1, g.stretch)); if (u >= 1) { grab = null; tense(0); if (playing) start(); dirty = true; return null; } const e = 1 - pow(u, 2.2), w = sin(u * 15) * .05 * (1 - u) * size * g.stretch; g.half = max(30, g.half1 * e); const s = smooth(.05, 1, u); g.h = add(lerp3(g.h1, g.p, s), add(mul(B.x, w), mul(B.y, sin(PI * s) * .12 * g.stretch * size))); tense(g.stretch * (1 - u)); }
    const turnR = 9.5 * g.seg; return { g: [g.i, g.half, 1, .105], h: [...g.h, turnR * min(1, g.stretch * 4)], n: [...B.z, g.r] }; }

  // ---- every frame
  let mean = 0; const tint = L => { const s = c => 'rgb(' + c.map(v => Math.round(255 * pow(clamp(v * .8, 0, 1), 1 / 2.2))).join(',') + ')'; body.style.backgroundColor = s(lerp3(L.hor, L.mid || L.hor, .5)); };
  function tick(now) {
    requestAnimationFrame(tick); const raw = (now - last) / 1000, dt = clamp(raw, .001, .1); last = now; if (document.hidden) return; pace = mix(pace, min(60, raw * 1000), .05);
    if (playing && !grab) { const h = heard(); if (h === null) T += dt; else { T += dt; const e = h - T; T += abs(e) > .12 ? e : e * .12; } if (T >= 30) { T -= 30; a0 += 30; } }
    let moved = false; for (const k of ['yaw', 'pitch', 'zoom']) { const d = want[k] - view[k]; if (abs(d) > 1e-4) { view[k] += d * (1 - Math.exp(-dt * 11)); moved = true; } else view[k] = want[k]; } body.classList.toggle('away', abs(want.yaw) + abs(want.pitch) + abs(want.zoom - 1) > .01);
    if (now > idleAt && !hidden && playing && !grab && !turn) { hidden = true; body.classList.add('idle'); } if ((!playing || grab) && hidden) { hidden = false; body.classList.remove('idle'); }
    judge(); const live = playing && !grab || grab || moved || dirty, [st, sp] = LV[lv]; dirty = false; const g = grab ? hand(dt) : null; if (tq && pend.length > 4) return;
    let q = null; if (tq && live) { q = gl.createQuery(); gl.beginQuery(tq.TIME_ELAPSED_EXT, q); }
    if (live || grab) { S = eng.frame(Film, T, { samples: max(sp, 1), stride: st, view, grab: g, apk: sp < 6 ? .35 : .6, shutter: playing && !grab ? .4 : .01 }); acc = 0; tint(S.look); }
    else if (acc < 192) { const n = max(1, min(sp, 6)); eng.frame(Film, T, { samples: n, of: 192, offset: acc, keep: acc > 0, total: acc + n, stride: 1, view, shutter: .55, noresolve: acc < 12 }); acc += n; } // standing still, the picture keeps getting finer
    if (q) { gl.endQuery(tq.TIME_ELAPSED_EXT); pend.push(q); }
  }
  fit(); S = eng.frame(Film, T, { samples: 2, stride: 4, view }); tint(S.look); icons(); $('ui').hidden = false; body.classList.add('on'); setTimeout(() => $('load').remove(), 900); stir(); idleAt += 1500; if (AC) { try { wake(); } catch (e) { } } last = performance.now(); requestAnimationFrame(tick);
  window.live = { get level() { return LV[lv]; }, get gpuMs() { return ms; }, get pace() { return pace; }, get t() { return T; }, get grab() { return grab && { half: grab.half, i: grab.i, stretch: grab.stretch, on: grab.on }; }, get acc() { return acc; }, get audio() { return ac && { state: ac.state, playing: !!src, drift: src ? heard() - T : null }; }, size: () => size, seek(t) { T = t; dirty = true; if (src) { stop(.05); start(); } }, play };
}
