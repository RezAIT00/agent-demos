// The code law, checked on every frame. Run: node tools/cap.mjs --evalfile tools/law.js
// 1. Read the text back from the glyph instances the GPU is given (letter index + position along the line; nothing is taken from the program).
// 2. Every line on show must be, letter for letter, a line of the running source.
// 3. Run that decoded text on its own and work out what the world must then contain; compare with what the renderer is told to draw.
// 4. Break it on purpose (a wrong glyph, a wrong world, a different edit) and see that the check notices.
(() => {
  const CH = []; for (const c in GI) CH[GI[c]] = c; const LASTGOOD = state;
  function decode(S, t) { // lines as a viewer reads them, left to right along each line's own axis
    const L = {}; S.gly.forEach((g, i) => { if (S.tag[i]) (L[S.tag[i]] ??= []).push(g); }); const out = {};
    for (const id in L) { const P = linePose(id, t), ax = Qt.rot(P.q, [1, 0, 0]), o = charPos(P, 0), a = L[id].map(g => [V.dot(V.sub(g.slice(0, 3), o), ax) / (ADV * P.s), CH[g[12]]]).sort((x, y) => x[0] - y[0]); let s = ''; for (const [x, c] of a) { const i = Math.round(x + .12); while (s.length < i) s += ' '; s += c; } out[id] = s; }
    return out;
  }
  const K = { none: 0, blue: 1, glue: 2 }, cnt = (S, m, f = () => 1) => S.dyn.filter(d => d.mesh === m && f(d)).length;
  function check(t, S = state(t)) {
    const bad = [], shown = decode(S, t), docs = S.snap.doc; let n = 0;
    for (const id in shown) { n++; const l = docs.find(d => d.id === id); if (!l) bad.push('shown but not in the program: ' + shown[id]); else if (l.text.trimEnd() !== shown[id]) bad.push('shown "' + shown[id] + '" running "' + l.text + '"'); }
    if (S.shownText !== S.snap.src) bad.push('layout text differs from source');
    const src = docs.map(l => (shown[l.id] ?? l.text) + (l.done ? '\n' : '')).join(''), v = execute(src), num = x => typeof x === 'number' && x > 0 ? x : 0, eq = (name, a, b) => { if (Math.abs(a - b) > 1e-9) bad.push(name + ': text says ' + a + ', picture has ' + b); }; // the world this text describes
    const sky = kindOf(v.sky); eq('sky', K[sky] ?? 3, S.u.sky[0]); eq('resolution', typeof v.resolution === 'number' ? Math.min(Math.max(v.resolution, 4), 1080) : 1080, S.resolution); eq('fps', typeof v.fps === 'number' && v.fps > 0 ? Math.min(v.fps, 60) : 60, filmFps(t));
    const settle = name => track(name, S.h).since; // things drop in or take shape over a moment, so a count is due once its line has held a second
    if (settle('boats') > 1 || !num(v.boats)) eq('boats', Math.min(num(v.boats), 24), cnt(S, 'boat')); if (t < 49.4 || t > 53.2) if (settle('goats') > 1 && (t < 55 || t > 60.5)) eq('goats', Math.min(num(v.goats), 24), cnt(S, 'goat'));
    if (num(v.city)) eq('city', CITY.end[Math.min(num(v.city), CITY.groups - 1)], S.nBld); let peaks = 0; for (let i = 0; i < 16; i++) peaks += S.fx[(FX.peak + i) * 4 + 3] > .5; if (settle('mountains') > 2 && settle('fountains') > 1) eq('mountains', num(v.mountains), peaks); eq('sea', v.sea === 'deep' ? 1 : 0, S.seaOn ? 1 : 0); eq('bridge', v.bridge === undefined ? 0 : 1, S.u.brg[0] < 99 ? 1 : 0);
    const jets = new Set(); for (let i = 0; i < S.em.length; i++) if (S.fx[(FX.em + i * 4) * 4 + 3] === 1) jets.add(i); if (settle('fountains') > 1) eq('fountains', num(v.fountains), jets.size);
    for (const [k, o] of [['textures', 'sTex'], ['colors', 'sCol'], ['shadows', 'sShd'], ['gravity', 'sGrv'], ['solid', 'sSol']]) eq(k, v[k] === true || typeof v[k] === 'number' && v[k] !== 0 ? 1 : 0, S.u[o][0]);
    return { n, bad, roll: v.camera.roll };
  }
  const R = { frames: 0, linesRead: 0, framesWithText: 0, errors: [], roll: [] };
  for (let f = 0; f < 4080; f++) { const t = f / 60, r = check(t); R.frames++; R.linesRead += r.n; if (r.n) R.framesWithText++; if (r.bad.length && R.errors.length < 12) R.errors.push([t.toFixed(3), ...r.bad]); }
  for (const t of [37.9, 39.0, 41, 50, 58]) R.roll.push([t, 'text ' + check(t).roll, 'camera ' + (rollAt(t) / RAD).toFixed(2)]); // roll is a spring, so compare once it has settled
  // ---- sabotage: each of these must be caught
  const caught = (name, t, f) => { const S = state(t); f(S); const b = check(t, S).bad; return [name, b.length ? 'CAUGHT' : 'MISSED', b[0]]; };
  R.sabotage = [caught('draw "blue" while "glue" runs', 15, S => { const i = S.gly.findIndex((g, j) => S.tag[j] === 'sky' && g[12] === GI.g); S.gly[i][12] = GI.b; }), caught('blue sky while "glue" is shown', 15, S => { S.u.sky[0] = 1; }), caught('one goat too many', 35, S => { S.dyn.push(S.dyn.find(d => d.mesh === 'goat')); }), caught('drop a letter', 34, S => { const i = S.tag.indexOf('boats'); S.gly.splice(i, 1); S.tag.splice(i, 1); }), caught('full resolution while 108 is shown', 41.5, S => { S.resolution = 1080; })];
  // ---- a different edit must give a different world, and the law must still hold
  const keep = SNAPS, alt = (name, t, ed, f) => { SNAPS = replay(ed(EDITS.map(e => ({ ...e })))); const S = state(t), r = check(t, S), o = [name, f(S), r.bad.length ? r.bad : 'law holds']; SNAPS = keep; return o; };
  R.otherEdits = [alt('type b, not g, at 8.40 s', 12, E => (E.find(e => e.id === 'sky' && e.op === 'ins' && e.at === 6 && e.ch === 'g').ch = 'b', E), S => 'sky ' + S.u.sky[0] + ' glue ' + S.u.glue[0]), alt('boats = 17', 12, E => (E.find(e => e.id === 'boats' && e.op === 'ins' && e.ch === '2').ch = '7', E), S => cnt(S, 'boat') + ' boats'), alt('fps = 3', 40, E => (E.find(e => e.id === 'f1' && e.op === 'set').text = 'fps = 30', E), S => filmFps(40) + ' fps')];
  return R;
})()
