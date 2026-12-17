// ---------- program values + time -> picture. Every system below starts by reading track(...), i.e. what the program really evaluated to.
const COLN = [1.0, .985, .95], COLV = [1.0, .70, .10], COLO = [.55, .80, 1.0], COLC = [.74, .74, .90], COLE = [1.0, .20, .14], COLB = [.12, .50, 1.0];
function lineColours(l, val) { // token colours follow what the line evaluated to, so a word the universe does not know turns red
  const s = l.text, out = [], cm = s.indexOf('/'), eq = s.indexOf('='), name = s.slice(0, eq).trim(), v = name === 'camera.roll' ? val.camera.roll : val[name], bad = kindOf(v) === 'unknown';
  for (let i = 0; i < s.length; i++) out.push(cm >= 0 && cm < 3 ? COLC : eq < 0 || i < eq ? COLN : i === eq ? COLO : bad ? COLE : l.id === 'sky' && val.sky === 'blue' ? COLB : COLV);
  return out;
}
function pushGlyph(S, ch, p, s, q, col, e, dep = .2, seed = 0, line = null) { const g = GI[ch]; if (g) S.tag.push(line), S.gly.push([p[0], p[1], p[2], s, q[0], q[1], q[2], q[3], col[0], col[1], col[2], e, g, dep, seed, 0]); }
function lastTyping(t) { let e = null; for (const x of EDITS) { if (x.t > t) break; if (['ins', 'del', 'rep', 'enter'].includes(x.op) && x.id[0] !== 'g' && x.t > -5 && x.key) e = x; } return e; }
const SMASHTEXT = { f3: 'textures = on', f4: 'colors = on', f5: 'shadows = on', f6: 'gravity = 9.8', f7: 'solid = yes' };
function addCode(S, t, h, snap) {
  S.shown = []; const typing = lastTyping(t), rst = t >= T.blue;
  for (const l of snap.doc) {
    const P = linePose(l.id, t), cols = lineColours(l, snap.val), act = typing && typing.id === l.id ? Math.exp(-Math.max(t - typing.t, 0) * 1.2) : 0; let shown = '';
    const hid = l.back && t < T.blue + .9 || !S.ripOn && V.dot(V.sub(P.c, RIPC), RIPN) < 0, sag = l.id === 'sky' ? ss(1.8, 8, S.G) * (1 - ss(T.blue, T.blue + .5, t)) : 0;
    const inA = t < T.rip ? t - (l.entered ?? 1e9) < 1.15 || l.id === 'sky' || !l.done : true; // before the rip, the canyon is out of sight
    for (let i = 0; i < l.text.length; i++) {
      const ch = l.text[i]; shown += ch; if (ch === ' ' || hid || !inA) continue;
      const b = l.born[i], tau = t - b, k = tau < 0 || b < -4 ? 0 : Math.exp(-tau * 20) * Math.cos(tau * 26), big = l.id === 'sky' && b < T.glue ? .5 : .34; let o = [-.3 * big * k, t < KB_T0 ? .45 * k : .12 * k, .5 * k], q = P.q; const s = P.s * (1 + big * k);
      if (sag > 0) { const w = hash1(i + 3.3); o[1] -= sag * (.10 + .30 * w) * (1 - .4 * Math.exp(-((t - T.rip) ** 2) * 4)); q = Qt.mul(q, Qt.axis([0, 0, 1], sag * (w - .5) * .42 + .012 * Math.sin(t * 1.7 + i))); }
      if (l.entered > 0 && t > l.entered && t < l.entered + .5) { const x = t - l.entered; o[1] += .12 * Math.sin(x * 24 - i * .6) * Math.exp(-x * 6); }
      const e = .36 + .5 * Math.exp(-Math.max(tau, 0) * 5) * (b > -4 ? 1 : 0) + .16 * act;
      pushGlyph(S, ch, V.add(charPos(P, i), Qt.rot(P.q, V.mul(o, P.s))), s, q, cols[i], e, .22, i, l.id);
    }
    S.shown.push(shown + (l.done ? '\n' : ''));
    const wait = t > 61.9 && t < T.ship; if ((wait ? l.id === 'ship' : typing && typing.id === l.id) && !hid && inA && (t - typing.t < 3.2 || t > 43.9 && t < 58.2 || t < 9 || wait)) {
      const gone = l.done && t > (l.entered ?? 0) + .25 && t < KB_T0, on = t - typing.t < .28 || (t * 1.6) % 1 < .58;
      if (on && !gone) { const p = charPos(P, Math.min(l.caret ?? l.text.length, l.text.length) - .46, -.02, .02); pushGlyph(S, '\x06', p, P.s * 1.04, P.q, [1, .99, .9], 1.1, .16); }
    }
  }
  S.shownText = S.shown.join('');
  // deleted letters fall out of their line
  for (const f of FALLEN) {
    const x = t - f.t; if (x <= 0 || x > (f.id === 'sky' ? f.ch === 'g' ? 3 : 1.2 : 2) || f.t > 50 && f.t < 54) continue;
    const P = linePose(f.id, f.t), q = Qt.mul(P.q, Qt.eul(x * 1.7 + hash1(f.t) * x, x * .9, -x * 1.9)), p = V.add(charPos(P, f.at), Qt.rot(P.q, [x * 18, 0, 46 * x])); p[1] += 46 * x - 92 * x * x;
    pushGlyph(S, f.ch, p, P.s, q, [.8, .25, .2], .12 * Math.exp(-x));
  }
  // the five lines the falling key smashes through
  for (const [id, ts] of SMASH) {
    const x = t - ts; if (x <= 0 || x > 2.2) continue; const P = linePose(id, ts), text = SMASHTEXT[id];
    for (let i = 0; i < text.length; i++) { if (text[i] === ' ') continue; const c = charPos(P, i, .3), d = V.sub(c, P.c), r = hash1(i * 3.1 + ts), n = V.norm([d[0] + 40 * (r - .5), 60 * (hash1(i + 9 * ts) - .2), d[2] + 160 * (hash1(i * 7 + ts) - .5)]), k = (1 - Math.exp(-2.4 * x)) / 2.4, q = Qt.mul(P.q, Qt.axis([r - .5, hash1(i + .3) - .5, .4], x * (3 + 7 * r))), p = V.add(charPos(P, i), V.mul(n, (420 + 500 * r) * k)); p[1] -= 37 * x * x; pushGlyph(S, text[i], p, P.s, q, i > text.indexOf('=') ? COLV : COLN, .5 * Math.exp(-x * 2)); }
  }
  // the bridge line, broken by its fall
  { const x = t - T.bridgeOff; if (x > 0 && x < 2.6) { const P = linePose('bridge', T.bridgeOff); [...'bridge = red'].forEach((c, i) => { if (c === ' ') return; const r = hash1(i * 5.3), v = [(r - .5) * 130, 120 + 110 * hash1(i + .7), 70 * (hash1(i * 2.1) - .3)], p = V.add(charPos(P, i), V.mul(v, x)); p[1] -= 95 * x * x; pushGlyph(S, c, p, P.s, Qt.mul(P.q, Qt.axis([r - .5, .4, hash1(i) - .5], x * 4)), i > 7 ? COLV : COLN, .3); }); } }
}
// gulls: circling flocks, until the air sets
const GULLS = [...Array(150)].map((_, i) => { const R = rng(700 + i); return { c: [[-200, 170, 120], [300, 240, -250], [-60, 130, 420], [-700, 220, -200], [520, 180, 160]][i % 5], r: 60 + 260 * R(), w: (R() < .5 ? -1 : 1) * (.22 + .2 * R()), p: R() * TAU, y: R() * 120 - 40, f: 7 + 4 * R(), s: 6.5 + 3.5 * R(), k: R(), d: R() }; });
const GULLSTUCK = t => [-452, 192 + 5 * Math.abs(Math.sin(t * 5.2)) * (.5 + .5 * Math.sin(t * 2.6)) + 3 * Math.sin(t * 1.9), -44 + 3 * Math.sin(t * 1.3)]; // one bird that flew into the sky, and stuck
const STRIPES = [[.08, .30, .62], [.82, .16, .10], [.05, .42, .40], [.95, .70, .12], [.12, .14, .34], [.80, .35, .12]], FUR = [[.36, .22, .12], [.20, .14, .10], [.62, .44, .26], [.10, .09, .09], [.70, .58, .42]];
const JETS = [[-1822, -1152], [-1993, -1836], [-2325, -1285], [-1573, -1615], [-1998, -724], [-2771, -987], [1600, -1700], [2350, -1350], [2700, -2500]]; // where fountains stand
const restR = x => x <= 0 ? 0 : 30 + 260 * x + 900 * x * x + 1500 * Math.pow(x, 3.1); // reach of the restoration, in metres from the word
const BLDAMT = {}; // strand index -> metres its tower is hauled
const RIPC = [0, 700, -1150], RIPN = V.norm([0, -.16, 1]), RIPA = V.norm([1, .055, 0]), RIPB = V.cross(RIPN, RIPA);
// light for each kind of sky: none, blue, glue, unknown. s sun, a zenith, b horizon, g ground, f haze, e exposure
const LM = [{ s: [3.2, 3.02, 2.72], a: [.56, .60, .68], b: [.52, .54, .58], g: [.30, .29, .28], f: [.44, .45, .465, .000040], e: .72 }, { s: [4.0, 3.42, 2.55], a: [.24, .38, .72], b: [.34, .43, .56], g: [.19, .19, .16], f: [.50, .70, .93, .000055], e: .66 },
  { s: [3.15, 2.62, 1.95], a: [.22, .42, .88], b: [.34, .46, .68], g: [.20, .22, .24], f: [.38, .60, .92, .000060], e: .70 }, { s: [2.6, 2.1, 1.6], a: [.25, .21, .38], b: [.36, .25, .34], g: [.24, .15, .16], f: [.30, .20, .32, .000060], e: .74 }];
function state(t) {
  const h = histTime(t), snap = snapAt(h), val = snap.val, S = { t, h, snap, val, dyn: [], gly: [], tag: [], em: [], u: {}, fx: new Float32Array(FX.size * 4) }, u = S.u, fx = S.fx;
  const F4 = (o, a) => { fx[o * 4] = a[0]; fx[o * 4 + 1] = a[1]; fx[o * 4 + 2] = a[2]; fx[o * 4 + 3] = a[3] ?? 0; };
  const rst = t >= T.blue, back = t - T.blue; // the great restoration
  const sky = track('sky', h), SN = { none: 0, blue: 1, glue: 2, unknown: 3 }, kc = SN[sky.kind] ?? 3, kp = SN[sky.prev] ?? 3, G = S.G = held('sky', 'glue', h);
  // ---- camera
  const c = sampleT(CAMT, t), shake = HITS.reduce((a, e) => { const x = t - e.t; return x > 0 && x < 1.2 ? a + e.s * Math.exp(-x * 6.5) : a; }, 0), hand = t > T.home && t < T.blue ? .15 : 1; let pos = c.slice(0, 3), tgt = c.slice(3, 6); const dd = V.len(V.sub(tgt, pos));
  pos = V.add(pos, [noise1(t * .7, 1) * 2.2 * hand + noise1(t * 17, 4) * shake * 1.7, noise1(t * .6, 2) * 1.6 * hand + noise1(t * 19, 5) * shake * 2.4, noise1(t * .5, 3) * 1.5 * hand]); tgt = V.add(tgt, [noise1(t * 15, 7) * shake * dd * .007, noise1(t * 16, 8) * shake * dd * .011, 0]);
  const cz = V.norm(V.sub(pos, tgt)), cx = V.norm(V.cross(V.norm(c.slice(7, 10)), cz)), cy = V.cross(cz, cx), pAt = s => sampleT(CAMT, s).slice(0, 3), acc = V.mul(V.add(V.sub(pAt(t + .16), V.mul(pAt(t), 2)), pAt(t - .16)), 1 / .0256), bank = clamp(V.dot(acc, cx) / 5200, t < 9 ? -.15 : -.34, t < 9 ? .15 : .34) * (t < 47.4 || t > 56 ? 1 : 0);
  const roll = -bank + rollAt(t), cr = Math.cos(roll), sr = Math.sin(roll); S.cam = { pos, x: V.add(V.mul(cx, cr), V.mul(cy, sr)), y: V.sub(V.mul(cy, cr), V.mul(cx, sr)), z: cz, fov: c[6] * RAD };
  // ---- the rip: opened by glue strain (read from the program's history), widened by every disaster, stitched at the end
  const kcUnknown = sky.kind === 'unknown'; const ripA = G - 10.5; let open = ripA > 0 ? spring(ripA, 1.5, 4.2) : 0, L = 0, Wd = 0, st = 0;
  if (ripA > 0) { const j = a => h > a ? spring(t - a, 2, 5) : 0; L = 820 * easeOut(ripA / .42, 2) + 130 * ss(0, 4, ripA) + 110 * j(T.snap) + 70 * j(T.goats) + 70 * j(T.fountains) + 120 * ss(45.5, 48, t); Wd = 205 * open + 45 * ss(.5, 4, ripA) + 70 * j(T.snap) + 45 * j(T.goats) + 55 * j(T.fountains) + 70 * ss(45.5, 48, t) + 4 * Math.sin(t * 2.2); }
  if (kcUnknown && t > T.lue) open *= 1 - ss(T.lue + .1, T.lue + .9, t); // no sky left to have a hole in
  if (t > 57.4) { const x = ss(57.6, 60.5, t); st = ss(57.3, 57.9, t); L *= 1 - .16 * x; Wd *= Math.pow(1 - x, 1.25); if (t > 60.5) { open = 0; L = 0; } }
  S.ripOn = open > 0 && L > 1; const inB = S.ripOn && V.dot(V.sub(pos, RIPC), RIPN) < 0 && t > 36 && t < 44, ripK = S.ripOn ? clamp(Wd / 250) : 0; S.inB = inB;
  u.rip = [S.ripOn ? clamp(open) : 0, L, Wd, st]; u.ripC = [...RIPC, 0]; u.ripA = [...RIPA, 0]; u.ripB = [...RIPB, 0]; u.ripN = [...RIPN, 0]; u.ripL = [1.0, .56, .26, 1.9 * ripK * (1 + .9 * Math.exp(-Math.max(ripA, 0) * 1.6)) * (rst ? ss(1.0, 2.6, back) : 1)]; u.clip = [0, S.ripOn ? .62 * ss(36.6, 37.25, t) * (1 - ss(37.95, 38.2, t)) + .45 * ss(39.0, 39.1, t) * (1 - ss(39.3, 39.5, t)) : 0, inB ? 1 : 0, S.ripOn ? 1 : 0]; // y: the walls of code dim while the camera whips past them, so the turn does not strobe
  // ---- sky front: the new sky floods out from a point
  const dur = kc === 0 ? .42 : kc === 3 ? 1.5 : rst ? 1.5 : G < 1 ? .55 : .34, fr = t < 0 || kc === 0 && G <= 0 ? 9 : 3.6 * easeOut(sky.since / dur, rst ? 1.2 : 1.5) + (sky.since > dur ? 1 : 0), sO = rst ? [0, .02, -1] : kc === 3 ? [0, .95, -.5] : G < 1 ? [0, .34, -1] : [0, .52, -1];
  u.sky = [kc, kp, fr, 0]; u.skyO = [...V.norm(sO), kc === 3 || kp === 3 && rst ? .8 : kc === 0 ? .35 : .5]; const kk = clamp(sky.since / (kc === 3 ? 1.4 : .5));
  // ---- light
  const g2 = ss(2, 9, G), lm = k => k === 2 ? Object.fromEntries(Object.keys(LM[1]).map(q => [q, Array.isArray(LM[1][q]) ? LM[1][q].map((v, i) => mix(v, LM[2][q][i], g2)) : mix(LM[1][q], LM[2][q], g2)])) : LM[k], la = lm(kp), lb = lm(kc), m3 = (a, b) => a.map((v, i) => mix(v, b[i], kk));
  const lv = rst ? ss(0, .9, back) : 1 - ss(T.void - .6, T.void + .7, t); const cs = track('colors', h), grey = cs.val === true ? 0 : ss(0, .8, cs.since), gy = a => { const l = .2126 * a[0] + .7152 * a[1] + .0722 * a[2]; return a.map((v, i) => i < 3 ? mix(v, l, grey) : v); }; S.grey = grey; u.sunC = [...V.mul(m3(la.s, lb.s), mix(.25, 1, lv)), 0]; u.amb0 = [...V.mul(m3(la.a, lb.a), mix(.2, 1, lv)), 0]; u.amb1 = [...V.mul(m3(la.b, lb.b), mix(.2, 1, lv)), 0]; u.amb2 = [...V.mul(m3(la.g, lb.g), mix(.2, 1, lv)), 0]; u.fog = m3(la.f, lb.f).map((v, i) => i < 3 ? v * lv : v); S.exposure = mix(la.e, lb.e, kk);
  const droop = kc === 2 ? ss(3.2, 10.5, G) * (1 - .25 * ss(10.5, 11, G)) : 0; S.sun = V.norm([-.80, mix(.50, .335, droop), .20]); u.sun = [...S.sun, 1]; u.sunp = [kc === 2 ? .36 * ss(3.6, 7.2, G) : 0, kc === 2 ? ss(3.6, 5.2, G) : 0, 0, 0];
  // ---- glue
  const glued = kc === 2 || kc === 3 && t < 53.4 || kc === 0 && kp === 2 && sky.since < .42, un = kc === 2 && kp === 0 && G > 3 ? spring(sky.since - .05, 2.2, 5) : 1, sagBase = ss(1.7, 10.2, G) * .92 - .22 * (ripA > 0 ? spring(ripA, 1.1, 2.6) : 0);
  u.glue = [glued && G >= 1.2 ? 1 : 0, G, Math.max(0, sagBase * un) + (h > T.snap && kc === 2 ? .18 * Math.exp(-(t - T.snap) * 2) * Math.cos((t - T.snap) * 14) : 0), kc === 3 ? 1 : ss(1.35, 3.6, G)]; S.glueOn = u.glue[0] > 0;
  const pullOf = new Float32Array(64), heal = rst ? 1 - ss(0, 1.1, back) : 1;
  STRANDS.forEach((s, i) => { if (i > 46) return; const x = (G - s.t0) / (s.t1 - s.t0); if (x <= 0) return; let e = x < 1 ? Math.pow(x, i === 0 ? 1.15 : 1.6) : 1; if (t > T.uncomment && t < 33) e *= clamp(un, 0, 1.06);
    const att = s.kind === 4 ? 0 : clamp((x - 1) * 6), pl = s.kind === 1 || s.kind === 2 ? (1 - Math.exp(-Math.max(G - s.t1, 0) / 3.6)) * 1.04 : 0, tg = s.kind === 0 ? -4 : s.y + (s.kind === 1 ? pl * BLDAMT[i] : s.kind === 2 ? pl * s.amt : 0); pullOf[i] = pl * heal;
    // when the sky tears, the strands under the tear are the first to go: they break and whip back up
    const sx = s.broken ? ripA - .05 - .5 * hash1(i * 3.7) : 0; let up = 0, at2 = att; if (sx > 0) { up = 1250 * (1 - Math.exp(-2.6 * sx)) * (1 + .18 * Math.exp(-2 * sx) * Math.sin(sx * 11)); at2 = 0; pullOf[i] = pl * heal * (.22 + .78 * Math.exp(-4 * sx) * Math.cos(7 * sx)); }
    if (S.glueOn) { F4(FX.sA + i, [s.x, s.z, s.r * ss(0, .25, x), mix(i === 0 ? 1250 : 1500, tg, e) + up]); F4(FX.sC + i, [s.sway, (s.kind === 0 ? 10 : 34) * e, mix(1, i === 0 ? .50 : .42, clamp(x)), 0]); } F4(FX.sB + i, [S.glueOn ? 1 : 0, pullOf[i], s.kind, at2]); });
  if (S.glueOn && t > 13.2 && t < 17.6) { F4(FX.sA + 63, [...GULLSTUCK(t).slice(0, 1), GULLSTUCK(t)[2], 1.5, GULLSTUCK(t)[1] + 1.5]); F4(FX.sB + 63, [1, 0, 4, 0]); F4(FX.sC + 63, [.3, 3, .5, 0]); }
  if (t > 45.9 && t < 54) for (let i = 0; i < 14; i++) { const a = i * 2.399, r = 190 + 46 * i, k = ss(45.9, 47.4, t); F4(FX.sA + 48 + i, [BKEY[0] + Math.cos(a) * r, BKEY[1] - 60 + Math.sin(a) * r, 13 + 5 * hash1(i), mix(1900, 120 + 980 * hash1(i * 3.3), k) - 18 * Math.max(0, t - 48) ** 1.5]); F4(FX.sB + 48 + i, [kc === 3 ? 1 : 0, 0, 5, 0]); F4(FX.sC + 48 + i, [hash1(i * 7.7), 30, .5, 0]); }
  // ---- what exists, how many, since when: sea, land, peaks, fountains, city, bridge, boats, goats
  const num = v => typeof v === 'number' && v > 0 ? v : 0, sea = track('sea', h), seaOn = sea.kind !== 'none' && sea.kind !== 'unknown'; S.seaOn = seaOn;
  { const x = sea.since; u.sea = [seaOn ? (rst || x > 6 ? 1e6 : 30 + 560 * x + 1100 * x * x) : 0, x, seaOn && !rst && x < 5 ? 60 * Math.exp(-x * 1.15) * (1 - ss(3, 5, x)) : 0, 1 + .25 * ss(T.snap, T.snap + .2, h) * (1 - ss(46, 48, t))]; u.seaO = [0, 0, 20, 0]; }
  const mt = track('mountains', h), fo = track('fountains', h), nM = num(mt.val), nF = num(fo.val); S.land = nM || nF ? (mt.at < 10 && mt.prev === 'none' && !rst ? ss(0, 1.1, mt.since) : 1) : t > 40 && !rst ? 1 : 0; u.land = [S.land, 0, 0, 0];
  for (let i = 0; i < 16; i++) { let r = 0; if (i < nM) { const x = mt.since - i * .075; r = x > 0 ? 1 - Math.exp(-4.3 * x) * Math.cos(5.5 * x) : 0; } else if (nF && i < num(mt.prevVal)) { const x = fo.since - i * .05; r = x > 0 ? Math.exp(-9 * x) : 1; } F4(FX.peak + i, [PEAKS[i][0], PEAKS[i][1], PEAKS[i][3], Math.max(0, r)]); }
  const ct = track('city', h), nC = num(ct.val), ghost = !nC && t > 45 && !rst; S.nBld = nC ? CITY.end[Math.min(nC, CITY.groups - 1)] : ghost ? CITY.end[399] : 0; S.nHouse = nC ? Math.round(nC * HOUSES.length / 400) : ghost ? HOUSES.length : 0; u.cty = [nC || (ghost ? 400 : 0), rst ? 1.2 + back : nC ? ct.since : 99, 0, 0];
  const br = track('bridge', h), brOn = br.kind !== 'none'; S.bridgeOn = brOn || br.prev !== 'none' && br.since < 2.5; u.brg = [brOn ? (rst ? 9 : br.since) : 99, S.bridgeOn ? 1 : 0, brOn ? 0 : br.since, .62];
  const bo = track('boats', h), go = track('goats', h), nB = Math.min(num(bo.val), 24), nG = Math.min(num(go.val), 24);
  // seconds the world has spent with no sky above it: loose things fall up
  const none = h > T.comment - .2 ? Math.min(held('sky', 'none', h) - held('sky', 'none', T.glue), 3.2) : 0, upT = none * heal, gr = track('gravity', h), gAge = gr.kind === 'none' && t > 40 ? gr.since : 0; u.up = [upT, 0, clamp(shake / 2.2) * (t > 13 && t < 46 ? 1 : .3) + (G > 8 && G < 10.5 ? .25 * ss(8.5, 10.4, G) : 0), 0];
  const floatUp = (seed, k = 1) => { const x = Math.max(upT - seed * .5, 0) * k, g = Math.max(gAge - seed * .6, 0); return 26 * x * x + 30 * g * g; };
  // the moment there is a sky again, whatever came off the water drops back onto it
  const wet = t > T.uncomment && t < 40 ? 1 - clamp((t - T.uncomment - .1) / .64) ** 2 : 1;
  const seaY = (x, z) => 1.1 * Math.sin(t * 1.1 + x * .02) + .7 * Math.sin(t * 1.7 + z * .03) + HITS.reduce((a, e) => { const q = t - e.t; if (!e.a || q <= 0 || q > 4) return a; const r = Math.hypot(x - e.x, z - e.z), cc = r - 150 * q, w = 16 + 26 * q; return a + e.a * Math.exp(-q * 1.15 - cc * cc / (w * w)) * Math.cos(cc / w * 2.2) * clamp(r / 30); }, 0);
  for (let i = 0; i < nB; i++) {
    const b = BOATS[i % 12], x = rst ? 3 + back : bo.since - i * .045, sc = 1.12 + .22 * hash1(i * 3.3), land = .42; if (x <= 0) continue;
    let y, tip = [.035 * Math.sin(t * .9 + i * 2.1), b.rot + .05 * Math.sin(t * .3 + i), .055 * Math.sin(t * .8 + i * 1.3)]; if (x < land) { y = 330 * (1 - (x / land) ** 2); tip = [(1 - x / land) * (hash1(i) - .5), b.rot, (1 - x / land) * .8 * (hash1(i + 5) - .5)]; } else { const z = x - land; y = seaY(b.x, b.z) - 11 * Math.exp(-z * 3) * Math.sin(z * 8); tip[2] += .3 * Math.exp(-z * 2) * Math.sin(z * 7); }
    if (b.strand !== undefined) { const p = pullOf[b.strand] * STRANDS[b.strand].amt; y += p; tip[2] += .32 * Math.sin(t * .9 + i) * clamp(p / 60); tip[0] += .22 * Math.cos(t * .7 + i) * clamp(p / 60); }
    const up = floatUp(hash1(i + .5), 1.5) * wet; y += up; tip[0] += up * .012 * (hash1(i * 9) - .5); tip[2] += up * .016 * (hash1(i * 7) - .5); S.dyn.push({ mesh: 'boat', pos: [b.x + Math.floor(i / 12) * 70, y, b.z], q: Qt.eul(tip[0], tip[1], tip[2]), s: [sc, sc, sc], col: STRIPES[i % 6], mat: 0, p: [hash1(i), 0, 3, 0] });
  }
  const goatAt = (i, p, yaw, s, o = {}) => { const q = o.q || Qt.mul(Qt.axis([0, 1, 0], yaw), Qt.axis([0, 0, 1], o.tilt || 0)); for (const m of ['goat', 'goatx']) S.dyn.push({ mesh: m, pos: p, q, s: [s, s * (o.sq || 1), s], col: FUR[i % 5], mat: 0, p: [.2 + .8 * hash1(i * 1.7), o.blink ?? ((t * .31 + hash1(i * 2.3)) % 1 < .035 ? 1 : 0), 4, o.head || 0] }); };
  if (nG > 1 || nG && !rst) for (let i = 0; i < nG; i++) {
    const b = BOATS[i % 12], x = go.since - hash1(i) * .10; if (x <= 0) continue; const sc = (30 + 7 * hash1(i * 4.1)) * Math.max(.02, spring(x, 3.2, 8)), hop = 26 * Math.max(0, Math.sin(clamp(x / .5) * Math.PI)), look = clamp((x - .75) * 7) * (hash1(i * 3.7) - .35) * 1.5, up = floatUp(hash1(i + .5)) * wet;
    goatAt(i, [b.x + Math.floor(i / 12) * 70, seaY(b.x, b.z) + hop - .6 + up, b.z], -b.rot - 1.15 + (hash1(i * 5) - .5) * 1.6, sc, { head: look, tilt: up * .003 * (hash1(i) - .5), sq: 1 + .25 * Math.exp(-x * 7) * Math.sin(x * 30), blink: x > 1.3 && x < 1.42 ? 1 : undefined });
  }
  if (rst && nG === 1 && t > 60.4) { const p = [mix(-560, -196, easeOut(clamp((t - 60.6) / 3.2), 2.2)), 0, BOATS[11].z + 36]; p[1] = seaY(p[0], p[2]) - .4; goatAt(2, p, -.10 + .05 * Math.sin(t * .6), 34, { head: -clamp((t - 62.9) * 3) * .95, tilt: .03 * Math.sin(t * 1.1), blink: t > 63.45 && t < 63.57 || t > 66.75 && t < 66.87 ? 1 : 0 }); }
  if (t > 49.4 && t < 53.2) for (let i = 0; i < 4; i++) { const t0 = [50.2, 50.95, 51.6, 49.8][i], a = i * 2.1 + .6; goatAt(i + 1, [BKEY[0] + Math.cos(a) * (118 + 20 * i), capY(t0) + 60 - 30 * (t - t0), BKEY[1] + 30 + Math.sin(a) * (95 + 16 * i)], 0, 27, { q: Qt.eul(.5 * (t - t0) + i, t * .5 + i * 1.7, .7 * (t - t0) + i), head: .5 * Math.sin(t * 2 + i) }); }
  // ---- gulls: the program's sky holds them. Glue stops them mid-flap
  if (kc > 0 || G > 0) GULLS.forEach((g, i) => {
    const app = ss(0, 1.2, (rst ? back - .8 : h - T.glue - .25) - g.d * .7); if (app <= 0) return; const fz = 2.6 + 3.4 * g.k, late = rst ? 0 : Math.max(0, G - fz), gt = rst ? G + back : Math.min(G, fz) + .25 * (1 - Math.exp(-late * 2)), a = g.p + g.w * gt * 1.6, jit = late > 0 && kc === 2 ? Math.exp(-((late * 1.3) % 1.7) * 5) * .18 : 0;
    const p = [g.c[0] + Math.cos(a) * g.r, g.c[1] + g.y + 8 * Math.sin(gt + g.p) - Math.min(late, 9) * 4 * g.d + floatUp(g.d * .6) * .9, g.c[2] + Math.sin(a) * g.r], flap = late > 0 ? .55 * Math.sin(fz * g.f + g.p) + .5 * jit * Math.sin(t * 60 + i) : .62 * Math.sin(gt * g.f + g.p) * (.5 + .5 * Math.sin(gt * .9 + i) > .25 ? 1 : .12) + .12, s = g.s * app * (t < 60 ? 1 : mix(1, clamp(Math.max(Math.abs(p[0] - 392) - 330, Math.abs(p[1] - 365) - 210, p[2] < -560 ? -560 - p[2] : 0, 0) / 110), ss(60, 61.4, t))); // at the end they keep clear of the writing
    S.dyn.push({ mesh: 'gull', pos: p, q: Qt.eul(0, -a - Math.sign(g.w) * Math.PI / 2, -.25 * Math.sign(g.w)), s: [s, s, s], col: [1, 1, 1], mat: 0, p: [g.k, flap, 3, 0] });
  });
  if (t > 13.2 && t < 17.6) { const p = GULLSTUCK(t), q = t - 13.2, pan = .5 + .5 * Math.sin(t * 2.6), f = .75 * Math.sin(t * 21) * pan + .25; S.dyn.push({ mesh: 'gull', pos: p, q: Qt.eul(.25 * Math.sin(t * 5.1), 2.2 + .5 * Math.sin(t * 1.7), .35 * Math.sin(t * 6.3)), s: [11, 11, 11], col: [1, 1, 1], mat: 0, p: [.4, f, 3, 0] }); }
  // ---- keyboard
  const kbUp = t < KB_T0 ? 0 : spring((t - KB_T0) / 1.55, .62, 3.1), kbDn = ss(57.2, 59.8, t), kbY = mix(-120, 16, kbUp) - 190 * kbDn * kbDn, kbOn = t > KB_T0 && kbDn < 1, I0 = Qt.id(), voidK = rst ? 0 : ss(T.void, T.void + .6, t), glowK = ss(23.4, 24.4, t) * (1 - voidK); u.kbd = [KB.cx, kbY, KB.cz, 0];
  u.kb2 = [kbOn ? ss(KB_T0 + .2, KB_T0 + .9, t) * (1 - ss(58.8, 60.2, t)) : 0, 0, kbOn ? .35 * glowK : 0, seaOn && kbOn ? (t < 27 ? 30 * Math.exp(-(((t - KB_T0 - .38) / .42) ** 2)) : t > 57.4 ? -10 * Math.sin(Math.PI * lin(57.4, 60.4, t)) : 0) : 0];
  if (kbOn) {
    const lone = t > 53.3 && t < T.blue; if (!lone) { S.dyn.push({ mesh: 'box', pos: [KB.cx, kbY - 34, KB.cz], q: I0, s: [936, 62, 332], col: [.035, .045, .075], mat: 33, p: [.5, 0, 3, 0] }, { mesh: 'box', pos: [KB.cx, kbY - 1.5, KB.cz], q: I0, s: [914, 3, 312], col: [.015, .017, .025], mat: 33, p: [.5, 0, 3, 0] }); }
    for (const k of KB.keys) {
      let d = 0, gl = 0; for (const p of PRESS) { if (p.name !== k.name) continue; const x = t - p.t, hd = p.hold || .07; if (x < -.07 || x > 1.2) continue; const dn = x < 0 ? easeIn((x + .07) / .07, 2) : x < hd ? 1 : 1 - spring(x - hd, 3.4, 11); if (Math.abs(dn) > Math.abs(d)) d = dn; gl = Math.max(gl, x < 0 ? dn * .5 : 1.8 * Math.exp(-x * 3.2)); }
      const isB = k.name === 'b', off = isB && t > T.snapB && t < T.home, ks = KB.P * .985, px = KB.cx + k.u * KB.P, pz = KB.cz + k.v * KB.P, codes = [...k.label].map(x => GI[x] || 0), one = codes.length < 2, pk3 = a => (a[0] || 0) + (a[1] || 0) * 128 + (a[2] || 0) * 16384; gl += .10 * glowK; F4(FX.key + k.i, [d, gl, one ? codes[0] || 0 : pk3(codes.slice(0, 3)), one ? 0 : pk3(codes.slice(3, 6))]);
      const col = isB ? [.92, .27, .05] : k.name === 'g' ? [.05, .27, .70] : k.name.length > 1 ? [.045, .065, .12] : [.56, .53, .47]; if (lone && !isB) continue;
      S.dyn.push({ mesh: 'switch', pos: [px, kbY, pz], q: I0, s: [ks, ks, ks], col: [.1, .1, .12], mat: 0, p: [k.i, k.w, isB ? 5 : 3, gl * .6 + (off ? 1.2 : 0)] }); if (!off) S.dyn.push({ mesh: 'key', pos: [px, kbY + 15 - 12.5 * d, pz], q: I0, s: [ks, ks, ks], col, mat: 0, p: [k.i, k.w, isB ? 5 : 3, Math.max(1, codes.length)] });
      if (off) { const x = t - T.snapB, cal = ss(52.7, 53.6, t), w = [BKEY[0] + 34 * Math.sin(x * 1.1) * (1 - cal), capY(t) - 18 + kbY - KEYTOP + 2, BKEY[1] + 26 * Math.sin(x * .9 + 1) * (1 - cal) * ss(0, 1, x)], spin = x < 1.6 ? x * 5.5 : 8.8 + (x - 1.6) * 2.4, q = Qt.slerp(Qt.mul(Qt.axis([1, .1, .25], spin), Qt.axis([0, 1, 0], x * .8)), I0, cal); S.cap = w; S.dyn.push({ mesh: 'key', pos: w, q, s: [ks, ks, ks], col, mat: 0, p: [k.i, 1, 5, 1] }); }
    }
  }
  // ---- engine systems, each read from the program
  const sysU = (name, o, speed) => { const s = track(name, h), on = s.val === true || typeof s.val === 'number' && s.val !== 0, was = t < 40 || s.prevVal === true || typeof s.prevVal === 'number'; u[o] = [on ? 1 : 0, was ? 1 : 0, rst ? restR(back) : s.since > 4 || s.at < 0 ? 1e6 : speed * s.since * (1 + s.since), s.since]; };
  sysU('textures', 'sTex', 1700); sysU('colors', 'sCol', 1700); sysU('shadows', 'sShd', 2200); sysU('gravity', 'sGrv', 2200); sysU('solid', 'sSol', 2600); if (t < 40 || back > 3.4) u.sSol[1] = 1; u.sysO = rst ? [BKEY[0], 60, BKEY[1] - 120, 1] : [BKEY[0], 250, BKEY[1] - 200, 0];
  // ---- canyon
  S.needB = S.ripOn || kc === 3 || kp === 3 && sky.since < 2; S.needA = true; const cg = kc === 3 ? 1 - ss(T.void - .9, T.void + .5, t) : rst ? ss(.05, .8, back) : 1; u.can = [cg, inB ? 1 : 0, S.ripOn ? .9 * ripK : 0, kc === 3 ? ss(T.void - 1.1, T.void + .6, t) : rst ? 1 - ss(.2, 1.6, back) : 0]; u.misc = [.42 + .30 * ripK, 0, grey, 0]; for (const k of ['sunC', 'amb0', 'amb1', 'amb2', 'fog', 'ripL']) u[k] = gy(u[k]);
  u.cld = [(kc === 1 || kc === 2 || sky.since < .6 || kc === 3 && sky.since < 1.6) && (kc || G > 0) ? 1 - .5 * ss(34, 35, t) * (1 - ss(36.6, 37, t)) : 0, (t * .00006) % 1, 0, 0];
  // ---- cursor
  const k = sampleT(CURT, t), aim = V.norm(k.slice(3, 6)), f0 = k.slice(6, 9), fc = V.norm(V.mad(f0, aim, -V.dot(f0, aim))), side = V.cross(aim, fc), bob = t > 48 && t < 55.4 ? 0 : 1; S.cursorOn = t > 20; const cp = [k[0] + 4 * Math.sin(t * 1.3) * bob, k[1] + 6 * Math.sin(t * 1.9 + 1) * bob, k[2]];
  u.cur = [...cp, S.cursorOn ? ss(20, 20.6, t) : 0]; u.curC = [1.0, .93, .80, S.cursorOn ? k[9] : 0]; u.curQ = Qt.basis(V.norm(V.add(V.mul(aim, -.34), V.mul(side, .94))), V.norm(V.add(V.mul(aim, .94), V.mul(side, .34))), fc); S.cur = { p: cp, v: k.slice(10, 13) };
  addCode(S, t, h, snap);
  // ---- rings and particles
  const act = HITS.filter(e => e.a && t > e.t && t - e.t < 4.2).slice(-16); act.forEach((e, i) => F4(FX.ring + i, [e.x, e.z, t - e.t, seaOn ? e.a : 0]));
  const em = (kind, p, age, o) => { if (S.em.length >= MAXEM || age < 0) return; const b = FX.em + S.em.length * 4; S.em.push({ n: o.n }); F4(b, [...p, kind]); F4(b + 1, [age, o.size, o.seed || 1, o.life || 1]); F4(b + 2, [...(o.dir || [0, 0, 0]), o.speed || 0]); F4(b + 3, [...(o.col || [1, 1, 1]), o.alpha ?? 1]); };
  if (nF) for (let i = 0; i < Math.min(nF, 16); i++) { const [fx0, fz0] = JETS[i % 9], l = terrainAt(fx0, fz0)[0], v0 = 3150 + 220 * Math.sin(i * 2.4); em(1, [fx0, l - 10, fz0], (fo.since - .08 - i * .04) * 1.5, { n: 30000, size: 22, seed: i + 1, life: v0 / 1350 * .97, speed: v0, col: [1.15, 1.2, 1.25], alpha: 1 - .94 * ss(39, 44, t) }); if (i < 5 && fo.since < 6) em(2, [fx0, l + 20, fz0], fo.since - .1 - i * .06, { n: 160, size: 70, seed: i + 60, life: 5, speed: 220, col: [.80, .90, 1], alpha: .38 }); }
  for (const e of act) { const x = t - e.t; if (x > 2.4 || !seaOn) continue; em(0, [e.x, 0, e.z], x, { n: e.k === 'key' ? 2600 : Math.round(1200 + Math.min(e.a, 15) * 260), size: e.k === 'key' ? 24 : 14 + Math.min(e.a, 15) * 2, seed: e.t, dir: e.k === 'key' ? [34, 0, 0] : e.k === 'enter' ? [10, 520, 20] : e.k === 'letter' ? [16, 30, 8] : e.k === 'crash' ? [14, 150, 290] : [12, 0, 0] }); }
  if (t > T.sea && t < 2.6) em(7, [0, 2, 20], t - T.sea, { n: 60000, size: 1.5, seed: 5 }); if (t > T.mountains && t < T.mountains + 5) for (let i = 0; i < 6; i++) em(2, [PEAKS[i][0], 60, PEAKS[i][1] + 900], t - T.mountains - i * .075, { n: 110, size: 150, seed: i + 20, life: 2.8, speed: 900, col: [.95, .97, 1], alpha: .7 });
  if (t > T.city && t < T.city + 3) em(2, [100, 10, -560], t - T.city, { n: 420, size: 22, seed: 33, life: 1.2, speed: 90, dir: [2400, 6, 60], col: [.93, .91, .87], alpha: .22 });
  if (kbOn && t < 25.5) em(5, [KB.cx, kbY, KB.cz], t - KB_T0 - .25, { n: 7000, size: 5.5, seed: 3, alpha: 1 - ss(24.2, 25.4, t) }); if (kbOn && t > 57 && t < 60.5) em(2, [KB.cx, 4, KB.cz], t - 57.2, { n: 150, size: 40, seed: 12, life: 2.6, speed: 60, dir: [960, 0, 340], alpha: .22 });
  if (upT > 0 && t < 33 && seaOn) em(3, [0, 2, 40], t - T.comment, { n: 15000, size: 3.4, seed: 8, dir: [1900, 0, 1300], col: [.58, .82, 1], alpha: 1 - ss(T.uncomment + .05, T.uncomment + .6, t) });
  const spark = (p, age, o) => em(4, p, age, o); if (S.ripOn && ripA < 3.2) { spark([0, 690, -1110], ripA, { n: 2600, size: 7, seed: 4, life: 2.6, speed: 900, dir: [0, -.3, .7], col: [1, .62, .28] }); em(6, [0, 690, -1100], ripA, { n: 900, size: 15, seed: 14, life: 3, speed: 420, dir: [46, -.1, 0], col: [.35, .62, 1] }); } if (t > T.snap && t < T.snap + 2.6) spark([0, 690, -1110], t - T.snap, { n: 2000, size: 7, seed: 9, life: 2.4, speed: 1000, dir: [0, -.3, .7], col: [1, .62, .28] });
  const K = [BKEY[0], 40, BKEY[1]]; if (t > T.snapB && t < T.snapB + 1.6) { spark(K, t - T.snapB, { n: 900, size: 2.2, seed: 41, life: 1.2, speed: 330, dir: [0, 1.2, 0], col: [1, .6, .22] }); em(6, K, t - T.snapB, { n: 160, size: 3.4, seed: 44, life: 1.6, speed: 210, dir: [80, .6, 0], col: [.95, .42, .15] }); }
  SMASH.forEach(([id, ts], i) => { if (t > ts && t < ts + 1.4) spark([BKEY[0], capY(ts), BKEY[1]], t - ts, { n: 1500, size: 2.0, seed: 50 + i, life: 1.1, speed: 780, dir: [0, .1, 0], col: [[1, .7, .3], [1, .3, .5], [.7, .7, 1], [.5, 1, .8], [1, 1, 1]][i] }); });
  if (t > T.home && t < T.home + .9) spark(K, t - T.home, { n: 420, size: 1.5, seed: 77, life: .9, speed: 240, dir: [0, .4, 0], col: [1, .6, .25] }); if (t > T.bridgeOff && t < T.bridgeOff + 3) em(2, [BRIDGE.A[0] + BRIDGE.u[0] * 900, 60, BRIDGE.A[1] + BRIDGE.u[1] * 900], t - T.bridgeOff, { n: 260, size: 30, seed: 91, life: 2.6, speed: 300, dir: [700, 40, 700], col: [.9, .55, .45], alpha: .7 });
  // ---- output settings, straight from the program
  S.resolution = clamp(typeof val.resolution === 'number' ? val.resolution : 1080, 4, 1080); S.sat = .16; S.bloom = t > T.void && !rst ? .16 : .10; S.cs = [t > 47.5 && t < 53 ? 420 : 340, 1350, 5600]; S.divers = t > 45.9 && t < T.home; return S;
}
