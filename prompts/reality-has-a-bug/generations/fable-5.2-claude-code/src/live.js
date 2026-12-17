// ---------- LIVE MODE. A second, separate script: the film's own script above is not touched by it (the canyon is hung with that script's text, so even a comment there would change the film).
// It takes the film's state() function as text, replaces the lines that follow the story's clock with lines that follow yours, and draws with the same renderer.
(() => {
  const START = ['sky = blue', 'sea = deep', 'mountains = 9', 'city = 400', 'bridge = red', 'boats = 12', 'gravity = 9.8', 'textures = on', 'colors = on', 'shadows = on', 'solid = yes', 'camera.roll = 0', 'resolution = 1080', 'fps = 60'].join('\n');
  const KNOWN = { sky: 'sky', sea: 'any', mountains: 'n', fountains: 'n', city: 'n', bridge: 'any', boats: 'n', goats: 'n', gravity: 'n', textures: 'n', colors: 'n', shadows: 'n', solid: 'n', resolution: 'n', fps: 'n', camera: 'cam' };
  const ORIGIN = -9000, $ = s => document.querySelector(s), FILM = { snaps: SNAPS, hits: HITS.length }, COLW = { red: null, blue: [.06, .30, .80], glue: [.16, .62, 1], gold: [.95, .62, .08], white: [.92, .92, .90], deep: [.03, .12, .30] };
  const on = v => v !== undefined && v !== false && v !== 0 && !(v && v.unknown), count = v => typeof v === 'number' && v > 0 ? Math.floor(v) : 0;
  let snaps, ta, mode = 'live', t0 = performance.now(), dirty = 0, fly = 0, flyAt = ORIGIN, curP = null, curV = null, hist = [];
  // ---- running your text. Same executor as the film; a line that is not a plain assignment is an error, and errors crack the sky
  function run(text) {
    const ok = [], bad = []; for (const l of text.split('\n')) (/^\s*(\/\/.*)?$|^\s*[A-Za-z_][\w.]*\s*=\s*[^(){}[\]`=]*$/.test(l) ? ok : bad).push(l); const val = execute(ok.join('\n') + '\n'); val.errors.push(...bad); let why = val.errors[0] || '';
    for (const k in val) { if (k === 'errors') continue; const v = val[k], kind = KNOWN[k]; if (why) break; if (!kind) why = k; else if (v && v.unknown) why = v.unknown; else if (kind === 'n' && typeof v !== 'number' && typeof v !== 'boolean' || kind === 'sky' && on(v) && v !== 'blue' && v !== 'glue') why = k + ' = ' + String(v); else if (kind === 'cam') for (const c in v) if (c !== 'roll' || typeof v[c] !== 'number') why = 'camera.' + c; }
    return { val, why };
  }
  const docOf = text => text.split('\n').map(s => ({ id: s.trim().startsWith('//') ? 'note' : s.split('=')[0].trim() || 'note', text: s, done: true, born: [], t0: -1e9 }));
  function commit(t) { // what you see becomes what runs
    dirty = 0; const text = ta.value, last = snaps[snaps.length - 1]; if (text === last.src) return; const r = run(text); snaps.push({ t, doc: docOf(text), src: text, val: r.val, why: r.why }); if (snaps.length > 60) snaps.splice(1, 20); SNAPS = snaps;
    while (HITS.length > FILM.hits && HITS[FILM.hits].t < t - 6) HITS.splice(FILM.hits, 1); HITS.push({ t, x: 0, z: 0, a: 0, s: r.why ? 2.2 : .7, k: 'enter' }); if (r.why) HITS.push({ t: t + .05, x: -160, z: 60, a: 12, s: .6, k: 'snap' });
    for (const k of ['boats', 'goats']) if (count(r.val[k]) && r.val[k] !== last.val[k]) for (let i = 0; i < Math.min(count(r.val[k]), 12); i++) HITS.push({ t: t + (k === 'boats' ? .42 : .05) + i * .045, x: BOATS[i].x, z: BOATS[i].z, a: 9, s: .15, k: 'boat' });
    if (r.val.bridge !== last.val.bridge) paintBridge(r.val.bridge); $('#why').textContent = r.why ? 'reality does not know “' + r.why + '”' : '';
  }
  let bridgeParts; function paintBridge(v) { bridgeParts ??= STATIC.map((I, i) => [I, i]).filter(([I]) => I.p[2] === 2 && I.col[0] > I.col[2] * 2); const c = COLW[v], a = new Float32Array(20); for (const [I, i] of bridgeParts) { E.packInst(c ? { ...I, col: c } : I, 0, a); E.dev.queue.writeBuffer(E.instB, i * 80, a); } }
  // ---- what the patched state() asks for
  const since = (h, f) => { let i = snaps.length - 1; while (i > 0 && snaps[i].t > h) i--; const v = f(snaps[i]); let j = i; while (j > 0 && f(snaps[j - 1]) === v) j--; let p = j; if (j > 0) { const w = f(snaps[j - 1]); p = j - 1; while (p > 0 && f(snaps[p - 1]) === w) p--; } return { v, age: h - snaps[j].t, prev: j > 0 ? f(snaps[j - 1]) : v, lasted: j > 0 ? snaps[j].t - snaps[p].t : 0 }; };
  const skyOf = s => { for (let i = snaps.indexOf(s); i >= 0; i--) { const v = snaps[i].val.sky; if (v === 'blue') return 1; if (v === 'glue') return 2; if (!on(v) && !(v && v.unknown)) return 0; } return 1; }; // an unknown word leaves the old sky up, and cracks it
  const broken = s => !!s.why;
  const LV = window.LV = {
    num: count, on, jets: [[-420, -2700], [-1250, -2500], [330, -3000], [-860, -3100], [1150, -2600], [-1900, -2700], [1900, -3000], [-2700, -2900], [2800, -2800]],
    sky(h) { const s = since(h, skyOf); return { kind: ['none', 'blue', 'glue'][s.v], since: s.age, kc: s.v, kp: s.prev }; },
    glue(h) { const s = since(h, skyOf); return s.v === 2 ? Math.min(s.age, 60) : s.prev === 2 ? Math.min(s.lasted, 9) * (1 - ss(0, .9, s.age)) : 0; },
    none(h) { const s = since(h, skyOf); return s.v === 0 ? Math.min(s.age, 3.2) : s.prev === 0 ? Math.min(s.lasted, 3.2) * Math.sqrt(1 - clamp(s.age / .7) ** 2) : 0; },
    ripAge(h) { const b = since(h, broken), g = LV.glue(h) - 10.5; return Math.max(b.v ? b.age : -1, g); },
    rip(h) {
      const b = since(h, broken), g = since(h, skyOf), tear = a => [spring(a, 1.5, 4.2), 820 * easeOut(clamp(a / .42), 2) + 130 * ss(0, 4, a), 205 * spring(a, 1.5, 4.2) + 45 * ss(.5, 4, a) + 4 * Math.sin(h * 2.2), 0], a = LV.ripAge(h); if (a > 0) return tear(a);
      const heal = b.prev && !b.v ? [b.age, b.lasted] : g.prev === 2 && g.v !== 2 && g.lasted > 10.5 ? [g.age, g.lasted - 10.5] : null; if (!heal || heal[0] > 1.9) return [0, 0, 0, 0]; const r = tear(heal[1]), x = ss(.1, 1.9, heal[0]); return [r[0], r[1] * (1 - .16 * x), r[2] * Math.pow(1 - x, 1.25), ss(0, .35, heal[0])];
    },
    roll(h) { const s = since(h, q => typeof q.val.camera.roll === 'number' ? q.val.camera.roll : 0), x = s.age; return (x > 20 ? s.v : s.prev + (s.v - s.prev) * (1 - Math.exp(-5.2 * x) * Math.cos(8.2 * x))) * RAD; },
    cam(t) { const a = t * .11; return [-60 + 46 * Math.sin(a) + ptr[0] * 60, 78 + 10 * Math.sin(a * 1.7) - ptr[1] * 26, 880, 60 + 10 * Math.sin(a), 232, -300, 46, 0, 1, 0]; },
    fly: t => fly + (t - flyAt) * flyRate(t),
    cur(t) { return [...curP.slice(0, 10), ...curV.slice(0, 3)]; },
    code(S, t) {
      const L = layout(), val = snaps[snaps.length - 1].val, runs = snaps[snaps.length - 1].src.split('\n'); S.shown = [];
      for (const r of L.rows) { const l = { id: docOf(r.text)[0].id, text: r.text }, c = lineColours(l, val), wait = r.text !== runs[r.i]; for (let i = 0; i < r.text.length; i++) if (r.text[i] !== ' ') pushGlyph(S, r.text[i], charPos(r.P, i), r.P.s, r.P.q, wait ? [.72, .76, .84] : c[i], wait ? .22 : .40, .22, i); }
      const c = L.caret; if (c && document.activeElement === ta && (performance.now() - lastKey < 400 || performance.now() % 1000 < 580)) pushGlyph(S, '\x06', charPos(c.P, c.col - .46, -.02, .02), c.P.s * 1.04, c.P.q, [1, .99, .9], 1.1, .16); S.shownText = ta.value;
    },
  };
  const flyRate = t => 1 - ss(2.6, 5.5, LV.glue(t)); let ptr = [0, 0], ptrT = [0, 0], lastKey = 0;
  function layout() { // the program hangs on the right, left-aligned; it scrolls if you write a lot
    const lines = ta.value.split('\n'), pos = ta.selectionEnd, before = ta.value.slice(0, pos).split('\n'), row = before.length - 1, N = 15, top = clamp(row - 11, 0, Math.max(0, lines.length - N)), q = Qt.axis([0, 1, 0], -8 * RAD), rows = [];
    lines.slice(top, top + N).forEach((text, k) => rows.push({ i: top + k, text, P: { c: [318, 652 - k * 43.5, -300], q, s: 38.5, left: [0, 0, 0] } })); const r = rows.find(x => x.i === row); return { rows, caret: r && { P: r.P, col: before[row].length } };
  }
  const CUTS = [
    ['function state(t)', 'function liveState(t)'],
    ["const sky = track('sky', h), SN = { none: 0, blue: 1, glue: 2, unknown: 3 }, kc = SN[sky.kind] ?? 3, kp = SN[sky.prev] ?? 3, G = S.G = held('sky', 'glue', h);", 'const sky = LV.sky(h), kc = sky.kc, kp = sky.kp, G = S.G = LV.glue(h);'],
    ['const c = sampleT(CAMT, t), shake', 'const c = LV.cam(t), shake'], ['-bank + rollAt(t)', 'LV.roll(h)'], ['const ripA = G - 10.5;', 'const ripA = LV.ripAge(h);'], ['S.ripOn = open > 0 && L > 1;', '[open, L, Wd, st] = LV.rip(h); S.ripOn = open > 0 && L > 1 && Wd > 1;'],
    ['const dur = kc === 0 ? .42 : kc === 3 ? 1.5 : rst ? 1.5 : G < 1 ? .55 : .34, fr = t < 0 || kc === 0 && G <= 0 ? 9 :', 'const dur = kc === 0 ? .42 : kc === 1 ? 1.1 : .55, fr = sky.since > 1e6 ? 9 :'], [': G < 1 ? [0, .34, -1] : [0, .52, -1]', ': [0, .34, -1]'],
    ['const glued = kc === 2 || kc === 3 && t < 53.4 || kc === 0 && kp === 2 && sky.since < .42,', 'const glued = G > 0,'], ["num = v => typeof v === 'number' && v > 0 ? v : 0,", 'num = LV.num,'], ["const none = h > T.comment - .2 ? Math.min(held('sky', 'none', h) - held('sky', 'none', T.glue), 3.2) : 0,", 'const none = LV.none(h),'],
    ["gAge = gr.kind === 'none' && t > 40 ? gr.since : 0", 'gAge = LV.on(gr.val) ? 0 : Math.min(gr.since, 4)'], ['u.land = [S.land,', 'S.land = 1; u.land = [1,'], ['{ const x = mt.since - i * .075; r =', '{ const x = i < num(mt.prevVal) ? 9 : mt.since - i * .075; r ='], ['else if (nF && i < num(mt.prevVal)) { const x = fo.since', 'else if (i < num(mt.prevVal)) { const x = mt.since'],
    ["brOn = br.kind !== 'none'", 'brOn = LV.on(br.val)'], ["seaOn = sea.kind !== 'none' && sea.kind !== 'unknown'", 'seaOn = LV.on(sea.val)'], ['(t * .31 + hash1(i * 2.3)) % 1', '((t * .31 + hash1(i * 2.3)) % 1 + 1) % 1'], ['(t * .00006) % 1', '((t * .00006) % 1 + 1) % 1'],
    ['(rst ? back - .8 : h - T.glue - .25)', '9'], ['gt = rst ? G + back : Math.min(G, fz) + .25 * (1 - Math.exp(-late * 2))', 'gt = LV.fly(t)'], ['(t < 60 ? 1 : mix(', '(0 ? 1 : mix('], ['ss(60, 61.4, t)', '1'],
    ['was = t < 40 || s.prevVal === true', 'was = s.at < -1e8 || s.prevVal === true'], ['s.since > 4 || s.at < 0 ? 1e6', 's.since > 4 ? 1e6'], ['if (t < 40 || back > 3.4) u.sSol[1] = 1;', ''], ['const k = sampleT(CURT, t)', 'const k = LV.cur(t)'], ['S.cursorOn = t > 20', 'S.cursorOn = true'], ['S.cursorOn ? ss(20, 20.6, t) : 0', '1'], ['addCode(S, t, h, snap);', 'LV.code(S, t);'], ['t - T.comment, {', 'none, {'], ['= JETS[i % 9]', '= LV.jets[i % 9]'], ['nC = num(ct.val)', 'nC = Math.min(num(ct.val), 400)'],
  ];
  let src = state.toString(); window.LIVE_MISSING = []; for (const [a, b] of CUTS) { if (src.split(a).length !== 2) window.LIVE_MISSING.push(a); src = src.replace(a, () => b); } const liveState = (0, eval)('(' + src + ')'); window.liveState = liveState;
  // ---- the cursor follows the caret, and looks up when the sky breaks
  function moveCursor(t, dt) { const L = layout(), c = L.caret, a = LV.ripAge(t), up = a > 0 && a < 3.2, p = c ? c.P.c : [322, 300, -300], aim = up ? [-.55, .8, 0] : [.96, .2, 0], tg = [p[0] - (up ? 90 : 26), p[1] + (up ? 10 : 12), p[2] + 24, ...aim, .12, 0, 1, 74]; if (!curP) { curP = tg.slice(); curV = tg.map(() => 0); } const n = Math.ceil(dt * 240); for (let s = 0; s < n; s++) for (let j = 0; j < 10; j++) { const h = dt / n; curV[j] += (17 * 17 * (tg[j] - curP[j]) - 25 * curV[j]) * h; curP[j] += curV[j] * h; } }
  // ---- frames: as many sub-frames as this graphics card can afford
  let n = 2, prev = 0, film = null; const clock = () => ORIGIN + (performance.now() - t0) / 1000;
  async function frame() {
    const a = performance.now();
    if (mode === 'film') { const t = film.audio && !film.audio.paused && film.audio.currentTime > 0 ? film.audio.currentTime : (a - film.t0) / 1000; if (t >= DURATION) stopFilm(); else await renderAt(Math.round(t * 60) / 60, n); }
    if (mode === 'live') {
      const t = clock(), dt = clamp(t - (prev || t), 0, .1); prev = t; fly += (t - flyAt) * flyRate(t); flyAt = t; ptr = ptr.map((v, i) => v + (ptrT[i] - v) * Math.min(1, dt * 3)); moveCursor(t, dt || .001); if (dirty && a > dirty) commit(t); const f = snaps[snaps.length - 1].val.fps, q = typeof f === 'number' && f > 0 && f < 60 ? Math.floor(t * f) / f : t; let S; for (let i = 0; i < n; i++) { S = liveState(q + i / n * SHUTTER); renderMoment(S, i, n, i === 0); } finishFrame(S, (a | 0) % 997);
    }
    await E.dev.queue.onSubmittedWorkDone(); const ms = performance.now() - a; hist.push(ms); if (hist.length >= 12) { const m = hist.sort((x, y) => x - y)[6]; hist = []; if (m < 15.5 * n / (n + 1.2) && n < 8) n++; else if (m > 19 && n > 1) n--; } window.LIVE_N = n; requestAnimationFrame(frame);
  }
  function startFilm() { SNAPS = FILM.snaps; HITS.length = FILM.hits; paintBridge('red'); mode = 'film'; document.body.className = 'film'; const audio = new Audio('soundtrack.wav'); film = { t0: performance.now(), audio }; audio.play().catch(() => { film.audio = null; }); }
  function stopFilm() { if (film && film.audio) film.audio.pause(); SNAPS = snaps; paintBridge(snaps[snaps.length - 1].val.bridge); mode = 'live'; document.body.className = ''; prev = 0; ta.focus({ preventScroll: true }); }
  const touch = wait => { lastKey = performance.now(); dirty = lastKey + wait; };
  function swap(re, line) { const L = ta.value.split('\n'), i = L.findIndex(l => re.test(l)); if (i < 0) L.unshift(line); else L[i] = line; ta.value = L.join('\n'); const at = L.slice(0, i < 0 ? 1 : i + 1).join('\n').length; ta.setSelectionRange(at, at); touch(60); ta.focus({ preventScroll: true }); }
  const CHIPS = { 'glue': [/^\W*sky\b/, 'sky = glue'], 'blue': [/^\W*sky\b/, 'sky = blue'], '// sky': [/^\W*sky\b/, '// sky = blue'], 'goats': [/^\s*(boats|goats)\b/, 'goats = 12'], 'fountains': [/^\s*(mountains|fountains)\b/, 'fountains = 9'], 'typo': [/^\W*sky\b/, 'sky = bleu'], 'no gravity': [/^\s*gravity\b/, 'gravity = 0'], 'tilt': [/^\s*camera/, 'camera.roll = 20'] };
  window.startPlayer = () => {
    ta = $('#src'); ta.value = START; const r = run(START); snaps = [{ t: -1e9, doc: docOf(START), src: START, val: r.val, why: '' }]; SNAPS = snaps; ta.setSelectionRange(START.indexOf('\n'), START.indexOf('\n')); document.body.className = ''; $('#load').remove();
    ta.addEventListener('input', e => touch(e.inputType === 'insertLineBreak' ? 0 : 800)); ta.addEventListener('keydown', e => { lastKey = performance.now(); if (e.key === 'Enter' && dirty) { e.preventDefault(); commit(clock()); } e.stopPropagation(); }); // Enter runs what you typed; Enter again opens a new line
    for (const k in CHIPS) { const b = document.createElement('button'); b.textContent = k; b.onclick = () => swap(...CHIPS[k]); $('#chips').append(b); } const act = (k, f) => { const b = document.createElement('button'); b.textContent = k; b.className = 'act'; b.onclick = f; $('#chips').append(b); }; act('restore', () => { ta.value = START; ta.setSelectionRange(START.indexOf('\n'), START.indexOf('\n')); touch(0); ta.focus({ preventScroll: true }); }); act('▶ play the film', startFilm);
    const cv = $('#c'), at = e => { const b = cv.getBoundingClientRect(), k = Math.min(b.width / RW, b.height / RH); return [(e.clientX - b.left - (b.width - RW * k) / 2) / k, (e.clientY - b.top - (b.height - RH * k) / 2) / k]; };
    addEventListener('pointermove', e => { const [x, y] = at(e); ptrT = [clamp(x / RW * 2 - 1, -1, 1), clamp(y / RH * 2 - 1, -1, 1)]; }); addEventListener('keydown', e => { if (mode === 'film' && e.key === 'Escape') stopFilm(); });
    cv.addEventListener('pointerdown', e => { if (mode === 'film') return stopFilm(); e.preventDefault(); const [x, y] = at(e), S = liveState(clock()), f = RH / 2 / Math.tan(S.cam.fov / 2), px = p => { const d = V.sub(p, S.cam.pos), z = -V.dot(d, S.cam.z); return [RW / 2 + V.dot(d, S.cam.x) / z * f, RH / 2 - V.dot(d, S.cam.y) / z * f]; }; let best = [44, 0]; const L = layout(), lines = ta.value.split('\n'); for (const r of L.rows) for (let i = 0; i <= r.text.length; i++) { const p = px(charPos(r.P, i - .1, .3)), d = Math.hypot(p[0] - x, p[1] - y); if (d < best[0]) best = [d, lines.slice(0, r.i).join('\n').length + (r.i ? 1 : 0) + i]; } if (best[0] < 44) ta.setSelectionRange(best[1], best[1]); ta.focus({ preventScroll: true }); });
    ta.focus({ preventScroll: true }); requestAnimationFrame(frame);
  };
  if (!QS.get('capture')) { const w = setInterval(() => { if (window.FAILED) { clearInterval(w); $('#load').textContent = 'This page draws with WebGPU. Open it in a current Chrome or Edge on a computer with a graphics card.'; } else if (window.READY) clearInterval(w); }, 300); } else document.querySelectorAll('.ui').forEach(x => x.remove());
})();
