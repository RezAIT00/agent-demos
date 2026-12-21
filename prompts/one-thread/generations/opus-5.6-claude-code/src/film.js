// ---------------------------------------------------------------------------
// film.js - what happens when. Everything is a pure function of t.
// ---------------------------------------------------------------------------
const DUR = 30;
const rotM = (ax, ay, az) => { const [a, b, c, d, e, f] = [cos(ax), sin(ax), cos(ay), sin(ay), cos(az), sin(az)]; return [c * e, b * d * e - a * f, a * d * e + b * f, c * f, b * d * f + a * e, a * d * f - b * e, -d, b * c, a * c]; };
function setG(g, i, m, piv, to, e, f) { const o = i * 20, t = to || piv; for (let r = 0; r < 3; r++) { g[o + r * 4] = m[r * 3]; g[o + r * 4 + 1] = m[r * 3 + 1]; g[o + r * 4 + 2] = m[r * 3 + 2]; g[o + r * 4 + 3] = t[r] - (m[r * 3] * piv[0] + m[r * 3 + 1] * piv[1] + m[r * 3 + 2] * piv[2]); } if (e) for (let k = 0; k < 4; k++) g[o + 12 + k] = e[k]; if (f) for (let k = 0; k < 4; k++) g[o + 16 + k] = f[k]; }
const RX = a => rotM(a, 0, 0), RY = a => rotM(0, a, 0), RZ = a => rotM(0, 0, a);
const m3mul = (a, b) => { const o = []; for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) o.push(a[r * 3] * b[c] + a[r * 3 + 1] * b[3 + c] + a[r * 3 + 2] * b[6 + c]); return o; };
const FEATH = peacockFeathers();
const osc = (t, cyc, ph = 0) => sin(TAU * (cyc * t / DUR) + ph); // whole cycles per film, so the loop closes
const pose = {
  0(g, t) {
    const yaw = crv([[0, -1.12], [.9, -1.05], [1.7, -.30], [2.6, -.26], [3.4, -.36], [26, -1.3], [30, -1.12]])(t), pit = .05 + .05 * osc(t, 21) , tilt = crv([[0, 0], [1.2, .0], [1.9, .14], [2.8, .10], [3.6, 0], [30, 0]])(t);
    setG(g, 1, m3mul(RY(yaw), m3mul(RX(pit), RZ(tilt))), PCK.neck, [PCK.neck[0] + .02 * osc(t, 12), PCK.neck[1] + .012 * osc(t, 24), PCK.neck[2] + .025 * osc(t, 15)]);
    const u = sat((t - 25.4) / 4.2), open = t < 10 ? 1 : crv([[25, .30], [25.6, .31], [26.4, .37], [27.2, .50], [28.0, .72], [28.7, .925], [29.2, 1.02], [29.6, 1.008], [30, 1], [30.5, 1]])(t); for (const f of FEATH) { const hs = f.id === CITY.f.id && t > 10 ? smooth(27.6, 29.2, t) : 1; const a = (f.a - CITY.f.a) * (open - 1) + hs * (.010 * osc(t, 30, f.a * 3) + .006 * osc(t, 75, f.id * 1.7)), tl = hs * .02 * osc(t, 18, f.a * 2 + f.ring * .4) - (t < 10 ? 0 : .10 * (1 - u) * (f.id === CITY.f.id ? 0 : 1)); const ax = [cos(f.a), -sin(f.a), 0]; setG(g, 2 + f.id, m3mul(RZ(-a), RX(tl)), PCK.base, null, [PCK.base[0], PCK.base[1], PCK.base[2], f.id * 2.399], [ax[0], ax[1], ax[2], max(.001, hs)]); }
  }
};
// ---- tiger: forward kinematics of a rotary gallop
const M34 = (m, piv, to) => { const t = to || piv; return [m[0], m[1], m[2], t[0] - (m[0] * piv[0] + m[1] * piv[1] + m[2] * piv[2]), m[3], m[4], m[5], t[1] - (m[3] * piv[0] + m[4] * piv[1] + m[5] * piv[2]), m[6], m[7], m[8], t[2] - (m[6] * piv[0] + m[7] * piv[1] + m[8] * piv[2])]; };
const mul34 = (a, b) => { const o = new Array(12); for (let r = 0; r < 3; r++) { for (let c = 0; c < 4; c++) o[r * 4 + c] = a[r * 4] * b[c] + a[r * 4 + 1] * b[4 + c] + a[r * 4 + 2] * b[8 + c] + (c === 3 ? a[r * 4 + 3] : 0); } return o; };
const put34 = (g, i, m) => { const o = i * 20; for (let k = 0; k < 12; k++) g[o + k] = m[k]; };
const app34 = (m, p) => [m[0] * p[0] + m[1] * p[1] + m[2] * p[2] + m[3], m[4] * p[0] + m[5] * p[1] + m[6] * p[2] + m[7], m[8] * p[0] + m[9] * p[1] + m[10] * p[2] + m[11]];
const loopC = k => { const e = [...k.slice(-3, -1).map(([x, v]) => [x - 1, v]), ...k, ...k.slice(1, 3).map(([x, v]) => [x + 1, v])], f = crv(e); return p => f(fract(p)); };
const D2R = PI / 180, GA = { // degrees over one stride; 0 = that paw touches down
  f1: loopC([[0, 40], [.11, 2], [.22, -36], [.36, -46], [.55, -8], [.76, 40], [.90, 52], [1, 40]]), f2: loopC([[0, 6], [.11, 14], [.22, 2], [.36, 48], [.55, 92], [.74, 52], [.90, 6], [1, 6]]), f3: loopC([[0, 8], [.11, -22], [.22, 14], [.36, 66], [.55, 84], [.74, 36], [.90, -6], [1, 8]]),
  h1: loopC([[0, 46], [.12, 8], [.25, -40], [.36, -50], [.58, 2], [.78, 50], [.92, 58], [1, 46]]), h2: loopC([[0, 10], [.12, 16], [.25, -14], [.38, 24], [.58, 70], [.78, 46], [.92, 14], [1, 10]]), h3: loopC([[0, 10], [.12, 26], [.25, -28], [.38, 10], [.58, 66], [.78, 42], [.94, 8], [1, 10]]) };
function tigerPose(g, o) { // o: {root:[x,y,z], ph, gait 0..1, leap 0..1, yawH, pitch}
  const p = o.ph, k = o.gait, L = o.leap || 0, ex = sin(TAU * (p - .06)); // spine: +1 long, -1 gathered
  const J = TG.J, bob = .075 * k * sin(TAU * (2 * p + .12)), pit = (.10 * sin(TAU * (p + .02))) * k + (o.pitch || 0);
  let W = M34(RX(-pit), [0, 1.15, -.2], [o.root[0], o.root[1] + 1.15 + bob, o.root[2] - .2]); W = mul34(W, M34(RZ(.05 * sin(TAU * p) * k + (o.roll || 0)), [0, 1.1, 0]));
  const rot = (par, a, b, c, piv) => mul34(par, M34(m3mul(RY(b), m3mul(RX(a), RZ(c))), piv)); const sf = (-.20 * ex * k) * (1 - L) - .16 * L; // positive RX tips the front down
  const spine = W, pel = rot(W, -sf * 1.4 + 0, .03 * sin(TAU * p) * k, 0, J.spine[1]), chest = rot(W, sf * .9, 0, 0, J.chest[1]), neck = rot(chest, -sf * .5 - .02 + .10 * L + (o.neckP || 0), (o.yawH || 0) * .4, 0, J.neck[1]), hp = app34(neck, J.head[1]), hq = lerp3(hp, add(o.root, add(J.head[1], [0, -.03, .02])), .62 * (1 - L)), head = M34(m3mul(RY((o.yawH || 0)), m3mul(RX((o.headP || 0) - (o.pitch || 0)), RZ(o.rollH || 0))), J.head[1], hq);
  put34(g, 0, M34(RX(0), [0, 0, 0])); put34(g, 1, pel); put34(g, 2, spine); put34(g, 3, chest); put34(g, 4, neck); put34(g, 5, head); put34(g, 6, head);
  const leg = (G, P, sd, par, ph, hind) => { const A = P.map(q => [q[0] * sd, q[1], q[2]]); let a, b, c; if (hind) { a = mix(GA.h1(ph) * k, -52, L); b = mix(GA.h2(ph) * k, -8, L); c = mix(GA.h3(ph) * k, -34, L); } else { a = mix(GA.f1(ph) * k, 62, L); b = mix(GA.f2(ph) * k, 16 + 14 * sd, L); c = mix(GA.f3(ph) * k, 26, L); }
    const sp = sd * (.05 + .10 * L); const m1 = rot(par, -a * D2R, 0, sp, A[0]), m2 = rot(m1, (hind ? b : -b) * D2R, 0, 0, A[1]), m3 = rot(m2, (hind ? -c : c) * D2R, 0, 0, A[2]); put34(g, G, m1); put34(g, G + 1, m2); put34(g, G + 2, m3); };
  leg(7, TG.fore, 1, chest, p + .50, false); leg(10, TG.fore, -1, chest, p + .41, false); leg(13, TG.hind, 1, pel, p, true); leg(16, TG.hind, -1, pel, p - .09, true);
  let t = pel; for (let i = 0; i < 6; i++) { t = rot(t, (i < 2 ? .16 : .06) + .16 * sin(TAU * (p - i * .11)) * k, .13 * sin(TAU * (p * .5 - i * .09)), 0, TG.tail[i]); put34(g, 19 + i, t); }
}
// ---- reef: shoal and manta
function dirM(d, up = [0, 1, 0], bank = 0) { const z = norm(d); let x = norm(cross(up, z)), y = cross(z, x); if (bank) { const c = cos(bank), s = sin(bank), X = add(mul(x, c), mul(y, s)); y = sub(mul(y, c), mul(x, s)); x = X; } return [x[0], y[0], z[0], x[1], y[1], z[1], x[2], y[2], z[2]]; }
const FISH = []; for (let k = 0; k < RF.nf; k++) FISH.push(fishInfo(k));
function reefPose(g, t, o) { // o: {c: shoal centre, manta:[pos], md: heading, beat, amp, bank}
  FISH.forEach((f, k) => { const w = .95 + .12 * sin(f.ph), a = f.a + w * .9 * t + .10 * sin(t * 1.3 + f.ph), r = f.r * (1 + .10 * sin(t * .9 + f.ph * 2)); const at = a => { const y = f.y + .35 * sin(a * 2 + f.ph) * .6; return [o.c[0] + cos(a) * r * 1.15, o.c[1] + y + .22 * cos(a) * r * .5, o.c[2] - sin(a) * r * .85]; }; const p = at(a), q = at(a + .04), d = norm(sub(q, p)); setG(g, 10 + k, dirM(d, [0, 1, 0], .42), fishRest(k), p, [...fishRest(k), 0], [f.w * t + f.ph, f.L, 0, 1]); });
  setG(g, 1, dirM(o.md, [0, 1, 0], o.bank || 0), RF.manta, o.manta, [...RF.manta, 0], [o.beat, o.amp === undefined ? .62 : o.amp, 0, 2]);
}
// ---- balloons
function balloonPose(g, t, o) { BALL.forEach((b, k) => { const sw = .035 * sin(t * .9 + b.ph), up = (o.rise || 0) * (.6 + .5 * fract(b.ph)) + .05 * sin(t * .7 + b.ph * 2); setG(g, 10 + k, m3mul(RY(.12 * t * (k % 2 ? 1 : -1)), m3mul(RZ(sw), RX(.03 * sin(t * .8 + b.ph * 3)))), b.p, [b.p[0] + .10 * sin(t * .4 + b.ph), b.p[1] + up, b.p[2]], [...b.p, 0]); }); }
// ---- city: trams run along the quill
const HERO = [0, 0];
function cityPose(g, t) { for (let k = 0; k < TRAM.n; k++) { const dirn = k % 2 ? -1 : 1, d = k % 2 ? 6 + k * 9 + 2.2 * (t - 20) : 34 - k * 8 - 2.6 * (t - 20), r = CITY.top - d / CITY.S, a = CITY.avenue(r), b = CITY.avenue(r + .01), dr = norm(sub(b, a)), kk = (r - .1) / (CITY.top - .1), rr = (2.3 - 1.1 * kk) * .0062 * CITY.S, side = norm(cross(dr, [0, 1, 0])); setG(g, 1 + k, dirM(mul(dr, dirn), [0, 1, 0]), TRAM.rest(k), add([a[0], a[1] + rr * .9 + .03, a[2]], mul(side, (k % 2 ? 1 : -1) * .17))); } }
const LOOKS = {
  city: { zen: [.05, .07, .52], mid: [.62, .05, .55], hor: [1.0, .30, .10], gnd: [.10, .03, .30], side: [.04, .42, .62], sideD: [-.95, .35, -.1], glow: [.35, .12, .01], glowD: [.25, .02, -1], eP: [4.2, 7, 9, .02], keyD: [.85, .46, -.30], keyC: [2.1, 1.25, .9], keyR: .05, rimD: [-.8, .5, .3], rimC: [.35, .75, 1.5], rimS: .32, shC: [0, 1, -3], shR: 12, shW: .72, domR: 12, sky: .46, ambT: [.62, .62, 1.25], ambK: .62, exp: .98, sat: 1.18, irid: 0, spec: .9, bloom: .15, vig: .32, fog: .022, fogS: .8, amb: [.3, .25, .5] },
  balloons: { zen: [.10, .10, .78], mid: [.92, .07, .42], hor: [1.0, .42, .06], gnd: [.40, .10, .35], side: [.10, .30, .85], sideD: [.95, .9, .5], glow: [.40, .20, .01], glowD: [-.05, .10, -1], eP: [5.2, 9, 14, -.01], keyD: [-.62, .62, .42], keyC: [2.05, 1.7, 1.35], keyR: .05, rimD: [-.05, .22, -1], rimC: [2.4, 1.3, .6], rimS: .34, shC: [0, 4, -7], shR: 13, shW: .72, domR: 13, sky: .44, ambT: [.75, .8, 1.2], ambK: .6, exp: .92, sat: 1.18, irid: 0, spec: 1, bloom: .09, vig: .3, fog: .0115, fogS: .85, amb: [.35, .3, .45] },
  reef: { zen: [.02, .70, .46], mid: [.02, .58, .86], hor: [.02, .26, .80], gnd: [.10, .06, .42], side: [.10, .10, .95], sideD: [-.9, -.1, -.4], glow: [.10, .34, .12], glowD: [.35, 1, -.3], eP: [1.5, 4, 4, .10], keyD: [.45, 1, .30], keyC: [2.0, 1.9, 1.55], keyR: .05, rimD: [-.5, .5, -.8], rimC: [.5, 1.3, 1.5], rimS: .28, shC: [0, 1, -3], shR: 7, shW: .5, domR: 7, sky: .50, ambT: [.65, .95, 1.15], ambK: .65, exp: .98, sat: 1.18, irid: 0, spec: 1, bloom: .10, vig: .3, fog: .060, fogS: .92, amb: [.25, .4, .5] },
  tiger: { zen: [.55, .03, .82], mid: [.02, .34, .92], hor: [.03, .74, .56], gnd: [.01, .26, .09], side: [.98, .10, .40], sideD: [.55, .85, -.05], glow: [.22, .16, .0], glowD: [.5, .10, -1], eP: [2.0, 9, 12, .03], keyD: [.62, .80, .55], keyC: [2.1, 1.85, 1.5], keyR: .05, rimD: [-.75, .45, -.8], rimC: [1.7, 1.1, .9], rimS: .28, shC: [0, 1, 0], shR: 6, shW: .5, domR: 6, sky: .42, ambT: [.85, .95, 1.1], ambK: .7, exp: .92, sat: 1.18, irid: 0, spec: 1, bloom: .07, vig: .3, fog: .030, fogS: .9, amb: [.3, .4, .4] },
  peacock: { zen: [.80, .025, .20], hor: [1.0, .20, .07], gnd: [.5, .02, .20], side: [.62, .03, .42], sideD: [-1, .5, -.2], glow: [.35, .20, .02], glowD: [.1, .12, -1], eP: [2.4, 4, 9, .05], keyD: [-.55, .75, .85], keyC: [1.9, 1.78, 1.6], keyR: .07, rimD: [.75, .55, -.55], rimC: [1.5, .8, 1.0], rimS: .25, shC: [0, 2.3, 0], shR: 4.6, shW: 0, domR: 4.6, sky: .42, ambT: [.75, .9, 1.15], ambK: .7, exp: .86, sat: 1.22, irid: .9, spec: 1, bloom: .07, vig: .3, fog: .006, fogS: 1, amb: [.35, .3, .4] }
};

// ---------------------------------------------------------------------------
// Places. Stage frame: the camera mostly looks along -z. The peacock stands to the left, facing +x.
// ---------------------------------------------------------------------------
const A2S = p => [p[2] - 5.2, p[1], -p[0] + .8], A2Sd = d => [d[2], d[1], -d[0]];
const T4 = (m, t, s = 1) => new Float64Array([m[0] * s, m[3] * s, m[6] * s, 0, m[1] * s, m[4] * s, m[7] * s, 0, m[2] * s, m[5] * s, m[8] * s, 0, t[0], t[1], t[2], 1]);
const I3 = [1, 0, 0, 0, 1, 0, 0, 0, 1];
const ZS = 3.5, OFF = { tiger: [0, 0, -9], reef: [0, 0, 9.4 + ZS], bal: [0, 3, 5 + ZS], city: (() => { const a = CITY.avenue(CITY.top - 26 / CITY.S); return [-a[0], 2.0 - a[1], -2.5 + ZS - a[2]]; })() };
const SIM = { peacock: T4([0, 0, 1, 0, 1, 0, -1, 0, 0], [-5.2, 0, .8]), tiger: T4(I3, OFF.tiger), reef: T4(I3, OFF.reef), bal: T4(I3, OFF.bal), city: T4(I3, OFF.city) };
const SIG = T4([CITY.ax[0][0], CITY.ax[1][0], CITY.ax[2][0], CITY.ax[0][1], CITY.ax[1][1], CITY.ax[2][1], CITY.ax[0][2], CITY.ax[1][2], CITY.ax[2][2]], CITY.anchor, 1 / CITY.S); // city -> peacock
const xf = (m, p) => [m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13], m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14]];
const c2a = d => add(add(mul(CITY.ax[0], d[0]), mul(CITY.ax[1], d[1])), mul(CITY.ax[2], d[2]));
const T_SWITCH = 1392.5 / 60; // from here on everything is measured in the peacock's frame (same picture, other units)

// ---------------------------------------------------------------------------
// When each stretch of thread leaves the old shape and is drawn tight on the new one.
// Slope-limited along the thread, so neighbouring points are never far apart in time (or, therefore, in space).
// ---------------------------------------------------------------------------
const TR = [
  { a: 0, b: 1, fly: 1, t0: 3.30, t1: 6.75, lut: 't1' }, { a: 1, b: 2, fly: 2, t0: 7.28, t1: 10.7, lut: 't2' }, { a: 2, b: 3, fly: 3, t0: 12.45, t1: 15.6, lut: 't3' }, { a: 3, b: 4, fly: 4, t0: 17.2, t1: 20.1, lut: 't4' }, { a: 4, b: 0, fly: 5, t0: 23.45, t1: 28.0, lut: 't5' }];
function limit(T, s, up) { const n = T.length; if (up) { for (let k = 1; k < n; k++) T[k] = max(T[k], T[k - 1] - s); for (let k = n - 2; k >= 0; k--) T[k] = max(T[k], T[k + 1] - s); } else { for (let k = 1; k < n; k++) T[k] = min(T[k], T[k - 1] + s); for (let k = n - 2; k >= 0; k--) T[k] = min(T[k], T[k + 1] + s); } return T; }
function blur(T, r) { const n = T.length, o = new Float64Array(n); let s = 0; for (let k = -r; k <= r; k++) s += T[clamp(k, 0, n - 1)]; for (let k = 0; k < n; k++) { o[k] = s / (2 * r + 1); s += T[min(n - 1, k + r + 1)] - T[max(0, k - r)]; } return o; }
function buildLuts(eng) {
  const L = 65536, F = eng.forms, mk = (name, fo, fi, dmin, sl) => { const O = new Float64Array(L), I = new Float64Array(L); for (let k = 0; k < L; k++) { O[k] = fo(k); I[k] = fi(k); } let o = blur(limit(O, sl, false), 4), i = I; for (let k = 0; k < L; k++) i[k] = max(i[k], o[k] + dmin); i = blur(limit(i, sl, true), 4); for (let k = 0; k < L; k++) i[k] = max(i[k], o[k] + dmin * .8); const A = new Float32Array(L * 2); let mn = 1e9, mx = -1e9; for (let k = 0; k < L; k++) { A[k * 2] = o[k]; A[k * 2 + 1] = i[k]; mn = min(mn, o[k]); mx = max(mx, i[k]); } eng.setLut(name, A); eng.stats[name] = [mn, mx]; const T = TR.find(t => t.lut === name); T.t0 = mn - .001; T.t1 = mx + .001; T.arr = A; };
  const mark = (f, n) => { const m = (F[f].marks || []).find(x => x[0] === n); return m ? m[1] / 64 : 0; }, P = (f, k) => { const l = F[f].lo; return [l[k * 4], l[k * 4 + 1], l[k * 4 + 2]]; };
  if (F[0] && F[1]) { const te = mark(1, 'tigerEnd'), tail = mark(0, 'tailEnd'), hd = mark(1, 'head'), tr = mark(1, 'trunk'); const rg = mark(0, 'rug'); mk('t1', k => k < 41 ? 3.30 + k / 41 * .06 : k < tail ? 3.36 + 1.16 * pow(k / tail, .92) : k < rg ? 4.52 + .12 * (k - tail) / (rg - tail) : 5.05 - .75 * pow((k - rg) / (L - rg), .8), k => { if (k < te) return k < hd ? mix(4.45, 5.02, k / hd) : k < tr ? mix(5.02, 5.48, (k - hd) / (tr - hd)) : mix(5.48, 5.86, (k - tr) / (te - tr)); const z = P(1, k)[2] - 9; return z < 1 ? 4.60 + .75 * sat((1 - z) / 18) : 4.95 + .085 * (z - 1); }, .50, .03); }
  if (F[1] && F[2]) { const te = mark(1, 'tigerEnd'), mf = mark(2, 'fish'), wt = mark(2, 'water'), mm = mark(2, 'manta'); mk('t2', k => k < te ? 7.28 + .44 * (1 - k / te) : 7.36 + .42 * sat(abs(P(1, k)[2] + OFF.tiger[2] - 17) / 30), k => { const p = P(2, k); if (k < mm) return 9.3 + .3 * k / mm; if (k < mf) return 8.65 + .85 * (k - mm) / (mf - mm); if (k < wt) return p[1] > 6 && p[1] < 6.95 ? 8.5 + .6 * sat(len(p) / 14) : 8.8 + .4 * hash1(floor(k / 90)); return 8.02 + .72 * sat((2 - p[2]) / 13) + .1 * abs(p[0]) / 5; }, .55, .035); }
  if (F[2] && F[3]) { const be = mark(3, 'balloons'), sk = mark(3, 'sky'), mm = mark(2, 'manta'), mf = mark(2, 'fish'); mk('t3', k => { const p = P(2, k); if (k < mm) return 13.18 + .26 * k / mm; if (k < mf) return 12.70 + .4 * (k - mm) / (mf - mm); return 12.75 + .35 * sat((2.6 - p[2]) / 13.5); }, k => { const p = P(3, k); if (k < mm) return 13.98 + .22 * k / mm; if (k < be) return 13.72 + 1.15 * sat((-3 - p[2]) / 46); if (k < sk) return 14.2 + .5 * (k - be) / (sk - be); return 13.30 + 1.15 * sat((5 - p[2]) / 55); }, .60, .04); }
  if (F[3] && F[4]) { mk('t4', k => 17.25 + .55 * sat((-P(3, k)[2] + 2) / 45) + .06 * hash1(floor(k / 300)), k => { const p = P(4, k), z = 26 - p[2] + 6.8; return 18.75 + .95 * sat(z / 60) + .12 * sat(p[1] / 4) + .3 * sat((p[2] - 34) / 40); }, 1.10, .022); }
  if (F[4] && F[0]) { const h0 = F[4].info.h0 / 64, h1 = F[4].info.h1 / 64, inv = crv([[0, 24.15], [.30, 24.40], [.62, 24.95], [1.2, 25.60], [2.2, 26.35], [3.1, 26.95], [5.5, 27.5], [9, 27.8]]); mk('t5', k => { const t = inv(len(sub(P(0, k), CITY.anchor))); return t - 1.0; }, k => inv(len(sub(P(0, k), CITY.anchor))), .55, .05); }
  // the feather that is the city never leaves: hold its stretch of thread until the very end of the change
  { const T = TR[4]; if (T.arr) { const h0 = F[4].info.h0 / 64, h1 = F[4].info.h1 / 64; T.hero = [F[4].info.h0, F[4].info.h1]; } }
}

// ---------------------------------------------------------------------------
// The camera: one take.  t, eye, target, fov, focus, aperture
// ---------------------------------------------------------------------------
const tigerZ = t => -11 + 8.2 * (t - 4.4), leapK = t => smooth(6.80, 7.10, t), tigerY = t => { const u = (t - 6.92) / 1.3; return u <= 0 ? 0 : 2.45 * (1 - pow(2 * min(u, 1.15) - 1.0, 2)) * 1.0; };
const a2 = (e, g) => [A2S(e), A2S(g)];
const KEYS = [
  [0, ...a2([.15, 2.1, 11.4], [0, 2.46, 0]), 26, 11.2356, .03], [.35, ...a2([.15, 2.1, 11.35], [0, 2.46, 0]), 26, 11.2, .03],
  [1.25, ...a2([.55, 2.32, 6.6], [.0, 2.5, .1]), 26, 6.4, .03],
  [2.05, ...a2([.72, 2.52, 3.05], [.03, 2.50, .28]), 26, 2.72, .018],
  [2.75, ...a2([.78, 2.54, 2.85], [.06, 2.50, .28]), 26, 2.55, .016],
  [3.25, ...a2([.95, 2.40, 4.0], [.18, 2.45, .2]), 32, 3.4, .02],
  [3.75, ...a2([1.0, 2.3, 6.9], [.1, 2.55, 0]), 42, 6.2, .02],
  [4.15, ...a2([1.0, 2.1, 7.0], [.9, 2.3, 1.2]), 44, 5.0, .02],
  [4.55, [1.65, 1.6, -.7], [-.9, 1.45, -5.4], 44, 5.0, .02],
  [4.95, [1.0, 1.22, -1.5], [.1, 1.2, -6.4], 40, 4.6, .018],
  [5.4, [.62, 1.14, 1.0], [.02, 1.18, -2.4], 38, 3.3, .018],
  [5.9, [.40, 1.22, 4.75], [0, 1.18, 1.9], 36, 2.6, .016],
  [6.4, [-.25, 1.18, 8.85], [0, 1.18, 6.0], 36, 2.5, .016],
  [6.85, [.10, .86, 12.75], [0, 1.28, 10.1], 42, 2.4, .018],
  [7.12, [.12, .62, 14.75], [.02, 2.0, 12.6], 52, 2.4, .015],
  [7.42, [.14, .55, 16.35], [.03, 3.3, 13.9], 56, 3.2, .012],
  [7.75, [.13, .70, 17.2], [.0, 3.2, 15.35], 58, 2.6, .012],
  [8.02, [.12, .88, 17.3], [.0, 2.75, 14.3], 56, 3.2, .013],
  [8.2, [.10, 1.05, 13.55], [0, 2.3, 9.0], 52, 3.6, .015],
  [8.8, [.22, 1.10, 13.1], [.05, 1.45, 8.0], 48, 4.4, .02],
  [9.6, [.60, 1.00, 11.9], [-.05, 1.30, 7.0], 46, 3.6, .022],
  [10.4, [.45, 1.15, 10.9], [-.1, 1.75, 5.6], 46, 4.6, .02],
  [11.2, [.05, 1.45, 10.2], [-.1, 2.60, 5.2], 48, 4.6, .02],
  [11.9, [-.05, 1.85, 9.75], [-.15, 3.75, 6.0], 52, 4.0, .018],
  [12.5, [.0, 2.45, 9.7], [0, 4.7, 6.9], 54, 3.6, .018],
  [13.1, [.10, 4.4, 10.2], [.05, 6.1, 6.4], 54, 4.0, .018],
  [13.7, [.15, 7.1, 10.8], [0, 7.6, 4.0], 52, 6.0, .018],
  [14.4, [.15, 8.55, 10.4], [0, 7.9, .0], 48, 8.0, .02],
  [15.3, [-.05, 8.55, 7.6], [.0, 8.1, -3.0], 46, 6.0, .02],
  [16.2, [-.20, 8.35, 4.3], [.25, 8.05, -5.0], 46, 4.2, .02],
  [16.9, [.12, 8.1, 1.9], [.25, 7.75, -8.0], 48, 5.0, .02],
  [17.5, [.12, 7.7, .5], [.1, 7.1, -10], 50, 6.0, .02],
  [18.2, [.0, 6.6, -.5], [0, 5.9, -11], 54, 7.0, .018],
  [18.9, [.0, 4.9, -1.6], [0, 4.4, -13], 58, 6.0, .014],
  [19.5, [.05, 3.45, -3.6], [0, 3.45, -15], 60, 5.0, .012],
  [20.2, [.10, 3.10, -8.0], [0, 3.35, -20], 60, 4.6, .010],
  [21.0, [-.06, 3.05, -13.3], [0, 3.6, -26], 60, 5.0, .010],
  [21.7, [.04, 3.9, -18.0], [0, 4.4, -31], 58, 6.0, .010],
  [22.3, [0, 7.4, -21.4], [0, 4.2, -33.5], 54, 9, .010],
  [22.9, [0, 14, -24.5], [0, 3.0, -35], 48, 15, .010]].map(k => k[0] < 8.1 ? k : [k[0], add(k[1], [0, 0, ZS]), add(k[2], [0, 0, ZS]), ...k.slice(3)]);
const kCam = [1, 2, 3, 4, 5].map(c => crv(KEYS.map(k => [k[0], k[c]])));
// the great pull-back, in the city's own frame: distance grows by the same factor every second
const finEye = CITY.toCity([.15, 2.1, 11.4]), finTgt = CITY.toCity([0, 2.46, 0]), finDir = norm(sub(finEye, finTgt)), finD = len(sub(finEye, finTgt)), finUp = CITY.dirCity([0, 1, 0]);
const pbD = crv([[22, Math.log(11)], [22.6, Math.log(14.5)], [23.2, Math.log(24)], [23.8, Math.log(40)], [24.4, Math.log(58)], [25.0, Math.log(98)], [25.6, Math.log(172)], [26.3, Math.log(290)], [27.1, Math.log(402)], [28.0, Math.log(finD * .965)], [29.2, Math.log(finD)], [30, Math.log(finD)]]), pbE = crv([[22, .28], [22.6, .62], [23.2, 1.02], [23.8, 1.34], [24.4, 1.50], [25, 1.56], [30, 1.57]]), pbT = crv([[22, [0, 3.0, -1.0]], [22.8, [0, 1.6, 0]], [23.6, [0, .6, 3.4]], [24.4, [0, 0, 7.6]], [25, [.2, 0, 13]], [25.8, lerp3([0, 0, 13], finTgt, .28)], [26.6, lerp3([0, 0, 13], finTgt, .72)], [27.4, lerp3([0, 0, 13], finTgt, .95)], [28.4, finTgt], [30, finTgt]]), pbW = t => smooth(24.6, 27.6, t);
function camAt(t) { // {eye,target,up,fov,focus,ap, frame}
  const k = kCam.map(f => f(min(t, 22.9))); let c = { eye: k[0], target: k[1], up: [0, 1, 0], fov: k[2], focus: k[3], ap: k[4], frame: 'stage' };
  if (t > 22) { const d = Math.exp(pbD(t)), e = pbE(t), w = pbW(t), dir = norm(lerp3([0, sin(e), cos(e)], finDir, w)), tg = pbT(t), eye = mad(tg, dir, d); let up = norm(lerp3([0, cos(e), -sin(e)], finUp, w)); const c2 = { eye, target: tg, up, fov: mix(crv([[22, 52], [23.2, 46], [24.4, 40], [26, 31], [28, 26], [30, 26]])(t), 26, 0), focus: d * .985, ap: mix(.010, .03 * CITY.S, smooth(24, 28, t)) }; const m = smooth(22, 22.9, t); const e1 = sub(c.eye, OFF.city), t1 = sub(c.target, OFF.city); const E = lerp3(e1, c2.eye, m), G = lerp3(t1, c2.target, m), U = norm(lerp3([0, 1, 0], c2.up, m)); c = { eye: E, target: G, up: U, fov: mix(c.fov, c2.fov, m), focus: mix(c.focus, c2.focus, m), ap: mix(c.ap, c2.ap, m), frame: 'city' };
    if (t < T_SWITCH) { c.eye = add(E, OFF.city); c.target = add(G, OFF.city); c.frame = 'stage'; } else { c.eye = xf(SIG, E); c.target = xf(SIG, G); c.up = c2a(U); c.focus /= CITY.S; c.ap /= CITY.S; c.frame = 'peacock'; } }
  return c;
}
// ---------------------------------------------------------------------------
// Light, by time. Each look is written in its own place's frame and turned into the frame being drawn.
// ---------------------------------------------------------------------------
const DIRS = ['sideD', 'glowD', 'keyD', 'rimD'], turnLook = (L, f) => { const o = Object.assign({}, L); for (const k of DIRS) o[k] = norm(f(L[k])); o.up = f([0, 1, 0]); return o; };
// backdrops change colour round the wheel, never through grey
const toHSV = c => { const M = max(...c), m = min(...c), d = M - m; let h = 0; if (d > 1e-6) h = M === c[0] ? ((c[1] - c[2]) / d + 6) % 6 : M === c[1] ? (c[2] - c[0]) / d + 2 : (c[0] - c[1]) / d + 4; return [h / 6, M > 0 ? d / M : 0, M]; }, frHSV = (h, s, v) => [5, 3, 1].map(n => { const k = (n + h * 6) % 6; return v - v * s * max(0, min(k, 4 - k, 1)); });
const mixHue = (a, b, t) => { const x = toHSV(a), y = toHSV(b); let d = y[0] - x[0]; d -= Math.round(d); return frHSV(((x[0] + d * t) % 1 + 1) % 1, mix(x[1], y[1], t), mix(x[2], y[2], t)); };
const WHEEL = ['zen', 'mid', 'hor', 'gnd', 'side'];
for (const k in LOOKS) if (!LOOKS[k].mid) LOOKS[k].mid = mixHue(LOOKS[k].hor, LOOKS[k].zen, .5);
const LK = { pA: turnLook(LOOKS.peacock, d => d), pS: turnLook(LOOKS.peacock, A2Sd), tiger: turnLook(LOOKS.tiger, d => d), reef: turnLook(LOOKS.reef, d => d), bal: turnLook(LOOKS.balloons, d => d), city: turnLook(LOOKS.city, d => d), cA: turnLook(LOOKS.city, c2a) };
function mixLook(a, b, t) { if (t <= 0) return Object.assign({}, a); if (t >= 1) return Object.assign({}, b); const o = {}; for (const k in a) { const x = a[k], y = b[k]; o[k] = x === undefined || y === undefined ? x : typeof x === 'number' ? mix(x, y, t) : WHEEL.includes(k) ? mixHue(x, y, t) : x.length === 3 && (DIRS.includes(k) || k === 'up') ? norm(add(lerp3(x, y, t), [1e-4, 0, 0])) : x.map((v, i) => mix(v, y[i], t)); } return o; }
const squareTo = (x, u) => norm(sub(x, mul(u, dot(x, u))));
function lookAt(t, cam) {
  let L; if (cam.frame === 'peacock') { L = mixLook(LK.cA, LK.pA, smooth(24.3, 27.2, t)); } else if (t < 3.8) L = LK.pS; else if (t < 7) L = mixLook(LK.pS, LK.tiger, smooth(4.0, 4.75, t)); else if (t < 12) L = mixLook(LK.tiger, LK.reef, smooth(7.65, 8.35, t)); else if (t < 17) L = mixLook(LK.reef, LK.bal, smooth(12.9, 13.9, t)); else L = mixLook(LK.bal, LK.city, smooth(17.7, 18.9, t)); L = Object.assign({}, L);
  const sR = crv([[0, 4.6], [1.2, 3.6], [2.05, 1.7], [2.9, 1.8], [3.7, 5.2], [4.6, 7], [5.4, 5.5], [7, 5], [8, 7], [12, 7], [14, 13], [17.4, 13], [18.6, 14], [19.6, 12], [21.8, 14], [22.6, 20], [23.2, 26]])(t), wp = crv([[0, 0], [3.4, 0], [4.6, .5], [12.5, .5], [14, .70], [22, .72], [23, .55], [23.3, .5]])(t);
  if (cam.frame === 'peacock') { const d = len(sub(cam.eye, cam.target)); L.shR = min(4.6, .30 + d * .47); L.shW = mix(.4, 0, smooth(24, 26, t)); L.shC = mad(cam.target, c2a([0, 1, 0]), 0); if (t > 26) L.shC = lerp3(L.shC, [0, 2.3, 0], smooth(26, 28, t)); L.fog = Math.exp(mix(Math.log(.008 * CITY.S), Math.log(.006), smooth(23.3, 25.5, t))); L.irid = .9 * smooth(24, 26, t); const k = smooth(23.2, 24.6, t), f = norm(sub(cam.target, cam.eye)); L.shR = mix(26 / CITY.S, L.shR, k); L.shC = lerp3(mad(cam.eye, f, 26 * .55 / CITY.S), L.shC, k); L.shW = mix(.5, L.shW, k); L.thick = .0062 * Math.exp(-Math.log(CITY.S) * (1 - smooth(23.2, 25.4, t))); /* the light is measured the same way on both sides of the change of units */ }
  else { const f = norm(sub(cam.target, cam.eye)), ahead = t < 3.4 ? 0 : sR * .55; L.shC = t < 3.2 ? lerp3(A2S([0, 2.3, 0]), A2S([0, 2.4, .1]), smooth(.5, 2, t)) : mad(cam.eye, f, ahead); L.shR = sR; L.shW = wp; if (t > 7 && t < 8) L.shC[1] = max(L.shC[1], 1); if (t > 21.8) { L.fog = mix(LOOKS.city.fog, .008, smooth(21.8, 23.2, t)); } }
  if (cam.frame !== 'peacock' && t > 8.7 && t < 13.6) { const k = (.55 * smooth(8.7, 9.6, t) + .32 * smooth(11.0, 11.9, t)) * smooth(13.6, 13.1, t); L.keyD = norm(lerp3(norm(L.keyD), norm([.35, .22, 1]), k)); }
  if (cam.frame !== 'peacock' && t > 7 && t < 9.2) { const k = smooth(7.0, 7.4, t) * smooth(9.1, 8.3, t); L.keyD = norm(lerp3(norm(L.keyD), norm([.45, -.10, 1]), k)); } // the sun comes in low under the leap
  L.domR = L.shR; L.domW = L.shW; if (cam.frame === 'peacock') { L.domeUp = L.up; L.domeX = squareTo(c2a([1, 0, 0]), L.up); } else if (t < 264.5 / 60) { L.domeUp = [0, 1, 0]; L.domeX = A2Sd(squareTo(c2a([1, 0, 0]), [0, 1, 0])); } return L; // the sky samples keep their places across the loop seam and the change of units
}
// ---------------------------------------------------------------------------
// The strand that sweeps past the lens during each change. x runs along the strand, in camera space.
// ---------------------------------------------------------------------------
const LENS = [ // t0, t1, index centre (0..1 or moving), path in view space at start / mid / end: [x, y, dist, slope]
  { t0: 3.42, t1: 4.72, c: t => .02 + .60 * sat((t - 3.55) / 1.35), half: 14000, k: [[3.42, [1.9, -1.5, .55, .75]], [3.62, [.30, -.16, .34, .55]], [4.05, [.10, .0, .20, .32]], [4.4, [-.06, .05, .24, .18]], [4.72, [-1.2, 1.4, .5, -.2]]], race: 18 },
  { t0: 7.55, t1: 8.75, c: t => .55, half: 16000, k: [[7.55, [1.2, 1.6, .5, -1.2]], [7.85, [.22, .22, .30, -.9]], [8.2, [.02, .04, .20, -.6]], [8.5, [-.12, -.10, .26, -.75]], [8.75, [-1.0, -1.5, .5, -.9]]], race: 18 },
  { t0: 12.72, t1: 13.55, c: t => .30, half: 16000, k: [[12.72, [-1.3, -1.2, .5, 1.6]], [12.92, [-.45, -.3, .3, 1.5]], [13.14, [-.05, .0, .24, 1.25]], [13.34, [.45, .2, .28, 1.6]], [13.55, [1.6, 1.2, .5, 1.8]]], race: 18 },
  { t0: 17.7, t1: 18.95, c: t => .62, half: 16000, k: [[17.7, [1.3, .4, .5, 5]], [18.0, [.16, .1, .24, 6]], [18.35, [.03, 0, .18, 7]], [18.65, [-.12, 0, .24, 6]], [18.95, [-1.3, -.3, .5, 5]]], race: 3, strum: 1 },
  { t0: 23.95, t1: 24.80, c: t => .80, half: 16000, k: [[23.95, [-1.3, 1.4, .5, -.5]], [24.12, [-.3, .5, .34, -.55]], [24.36, [0, .03, .26, -.4]], [24.60, [.16, -.35, .32, -.5]], [24.80, [1.2, -1.6, .6, -.6]]], race: 18 }];
LENS.forEach(l => { l.f = crv(l.k); });
function lensStrand(t, cam, unit) { for (const l of LENS) if (t > l.t0 && t < l.t1) { const [x, y, d, sl] = l.f(t), B = basisLook(cam.eye, cam.target, cam.roll || 0, cam.up), tf = Math.tan(cam.fov * PI / 360), D = d * unit, at = (X, Y, z) => add(cam.eye, add(add(mul(B.x, X * tf * D), mul(B.y, Y * tf * D)), mul(B.z, -z))); const dir2 = norm([1, sl, 0]), p0 = at(x, y, D), dr = add(add(mul(B.x, dir2[0]), mul(B.y, dir2[1])), mul(B.z, .38)), cv = add(mul(B.z, -.30), mul(B.y, -.10)); const u = (t - l.t0) / (l.t1 - l.t0), en = smooth(0, .10, u) * smooth(1, .90, u), ext = 5; const strum = l.strum ? .007 * Math.exp(-pow((t - 18.12) * 2.2, 2)) + .004 * Math.exp(-pow((t - 18.5) * 3, 2)) : .006; const nrm = norm(add(mul(B.z, .4), add(mul(B.x, -dir2[1]), mul(B.y, dir2[0]))));
    return new Float32Array([...p0, en, ...mul(dr, unit), 20, ...mul(cv, unit * .5), l.race, l.c(t) * N, l.half, strum * unit, 1.25 * unit * (cam.frame === 'peacock' ? 1 : 1), ...nrm, ext]); } return null; }

// looking around by hand: turn the film's own camera about what it is looking at
const rotA = (v, a, th) => { const c = cos(th), s = sin(th); return add(add(mul(v, c), mul(cross(a, v), s)), mul(a, dot(a, v) * (1 - c))); };
function orbit(cam, v, t) {
  if (abs(v.yaw) + abs(v.pitch) + abs(v.zoom - 1) < 1e-4) return; const up = norm(cam.up || [0, 1, 0]), p = cam.target; let d = sub(cam.eye, p); const D = len(d); d = rotA(d, up, v.yaw); const el = Math.asin(clamp(dot(d, up) / D, -1, 1)), to = clamp(el + v.pitch, -1.45, 1.45), rt = norm(cross(up, d)); d = rotA(d, rt, el - to);
  const e = add(p, mul(d, v.zoom)); if (cam.frame === 'stage' ? t < 21.9 : t > 27) { const g = cam.frame === 'stage' && t > 8.1 && t < 21.9 ? (t > 13.4 && t < 18.4 ? 3.7 : .5) : .28; if (e[1] < g) e[1] = g; } cam.eye = e; cam.focus = max(.05, cam.focus + D * (v.zoom - 1));
}
const Film = {
  state(t, o) {
    t = ((t % DUR) + DUR) % DUR; if (o.test) return TESTS[o.test](t);
    const cam = camAt(t); if (o.view) orbit(cam, o.view, t); let k = -1; for (let i = 0; i < TR.length; i++) if (t >= TR[i].t0) k = i; const inTr = k >= 0 && t <= TR[k].t1 ? TR[k] : null, form = k < 0 ? 0 : TR[k].b;
    const pk = cam.frame === 'peacock', s = { t, a: inTr ? inTr.a : form, b: inTr ? inTr.b : -1, lut: inTr ? inTr.lut : 'none', fly: inTr ? inTr.fly : 0, rad: pk ? .0062 : .0062, F: new Float32Array(32), cam };
    const need = new Set([s.a, s.b].filter(x => x >= 0)), F = eng.forms;
    if (need.has(0)) { pose[0](F[0].g, t); const l = smooth(2.15, 3.2, t), e = crv([[2.1, [1.62, .035, 2.05]], [2.5, [1.25, 1.1, 2.3]], [2.85, [.62, 2.25, 1.75]], [3.1, [.46, 2.62, 1.55]], [3.3, [.75, 2.6, 2.6]], [3.5, [1.4, 2.4, 6]]])(t); s.F[8] = e[0]; s.F[9] = e[1]; s.F[10] = e[2]; s.F[11] = t < 6 ? l : 0; s.F[12] = smooth(3.05, 3.35, t); }
    if (need.has(1)) { const L = leapK(t), z = tigerZ(t); tigerPose(F[1].g, { root: [.10 * sin(t * 2.1), tigerY(t), z - OFF.tiger[2]], ph: (t - 4.4) * 1.95 * mix(1, .4, 0), gait: 1 - L * .85, leap: L, pitch: .30 * L * smooth(7.6, 6.9, t) - .22 * smooth(7.35, 7.8, t), headP: mix(.30, .10, L) + .03 * sin(t * 9), yawH: .04 * sin(t * 1.7) + clamp(Math.atan2(camAt(t).eye[0] - .10 * sin(t * 2.1), max(1.2, camAt(t).eye[2] - z - .8)), -.5, .5) * .9 * smooth(7.1, 6.8, t), /* it looks at us */ roll: .05 * sin(t * 2.1) }); }
    if (need.has(2)) { const mp = crv([[8, [-3.4, 3.6, -9]], [10, [-3.0, 3.4, -4.6]], [10.8, [-2.1, 3.55, -1.0]], [11.5, [-1.05, 4.0, 2.4]], [12.1, [-.35, 4.55, 5.2]], [12.6, [-.05, 5.35, 6.6]], [13.1, [0, 6.8, 6.9]], [13.7, [-.4, 8.3, 5.2]], [15, [-.9, 8.6, 2]]]), p = add(mp(t), [0, 0, ZS]), q = add(mp(t + .05), [0, 0, ZS]), beat = 3.6 * t - .5; reefPose(F[2].g, t, { c: [.1, 2.15 + 1.5 * smooth(11, 12.6, t), -4.4 - 2.2 * smooth(10.9, 12.2, t)], manta: sub(p, OFF.reef), md: norm(add(sub(q, p), [0, -.02, .02])), beat, amp: .60 + .15 * smooth(12, 13, t), bank: .22 * sin(t * .9 + 1) }); }
    if (need.has(3)) balloonPose(F[3].g, t, { rise: .22 * (t - 15.5) });
    if (need.has(4)) cityPose(F[4].g, t);
    const simOf = f => f === 0 ? (pk ? null : SIM.peacock) : f === 4 ? (pk ? SIG : SIM.city) : [0, SIM.tiger, SIM.reef, SIM.bal][f];
    s.simA = simOf(s.a) || M4.ident(); s.simAr = s.a === 4 && pk ? 1 / CITY.S : 1; if (s.b >= 0) { s.simB = simOf(s.b) || M4.ident(); s.simBr = s.b === 4 && pk ? 1 / CITY.S : 1; } if (F[4]) s.hero = [F[4].info.h0, F[4].info.h1, 0, 0];
    if (inTr) { this.fly(s, inTr, t, cam); s.F.set([...cam.eye, pk ? 1.3 / CITY.S : inTr.fly === 1 ? .9 : 1.3], 28); } s.look = lookAt(t, cam); const un = pk ? .30 : 1; s.lens = lensStrand(t, cam, un); if (o.grab) { s.grab = o.grab.g; s.hand = o.grab.h; s.handN = o.grab.n; }
    if (s.lens) { const l = LENS.find(l => t > l.t0 && t < l.t1), D = l.f(t)[2] * un, u = (t - l.t0) / (l.t1 - l.t0), k = smooth(.04, .26, u) * smooth(.97, .74, u); cam.focus = Math.exp(mix(Math.log(cam.focus), Math.log(D), k)); cam.ap = Math.exp(mix(Math.log(cam.ap), Math.log(D * (l.strum ? .0026 : .010)), k)); } // the focus is pulled to the strand as it goes by
    return s;
  },
  fly(s, T, t, cam) {
    if (T.fly === 1) { const B = basisLook(cam.eye, cam.target, 0, cam.up), z = tigerZ(max(t, 4.5)), w = .5 + .5 * sin(t * 2), cp = (x, y, d) => add(cam.eye, add(add(mul(B.x, x), mul(B.y, y)), mul(B.z, -d))), wv = smooth(4.40, 4.62, t), pass = lerp3(cp(.9, -.25, 1.1), cp(1.25, 1.15, 2.6), wv), over = [...lerp3([-.3, 2.1, .1], cp(-.5, 2.1, -.3), wv), mix(.9, .45, wv)]; /* first across the lens, then in an arc over it */ const K = [[-5.3, 2.5, .8, 2.9], [-4.6, 2.5, .8, 3.1], [-3.4, 2.5, .75, 2.9], [-2.0, 2.4, .5, 2.0], over, [...pass, mix(.05, .26, wv)], [mix(pass[0], .4, .5), 1.9, mix(pass[2], z, .35), mix(.35, .62, wv)], [.2, 1.8, z + 3.4, .8], [0, 1.4, z + 2.2, .8], [0, 1.3, z + 1.2, .6]]; s.F[0] = eng.forms[0].marks.find(m => m[0] === 'rug')[1]; s.F[1] = eng.forms[1].marks.find(m => m[0] === 'tigerEnd')[1]; s.K = new Float32Array(56); K.forEach((k, i) => s.K.set(k, i * 4)); s.W = [26, .9, .45, .72]; }
    else if (T.fly === 2) { s.F[1] = eng.forms[1].marks.find(m => m[0] === 'tigerEnd')[1]; s.F[2] = crv([[7.3, .9], [7.7, 1.45], [8.0, 1.9], [8.4, 3.4], [8.9, 5.8], [9.2, 6.4], [10, 6.4]])(t); s.F[4] = cam.eye[0]; s.F[5] = cam.eye[2]; s.W = [.0125, 2.2, .35, .75]; } else if (T.fly === 3) { s.F[0] = (eng.forms[3].marks.find(m => m[0] === 'balloons') || [0, 0])[1]; s.F[1] = mix(6.4, 3.6, smooth(13.3, 14.1, t)); s.F[2] = eng.forms[2].marks.find(m => m[0] === 'manta')[1]; s.W = [.012, 2.0, .35, .8]; } else if (T.fly === 4) { s.F[0] = 6.0; s.F[1] = 7.5; s.W = [1, 1, .60, .95]; } else if (T.fly === 5) { const n = c2a([0, 1, 0]); s.F[4] = n[0]; s.F[5] = n[1]; s.F[6] = n[2]; s.W = [.011, 1.5, .3, .8]; }
  }
};
const TESTS = {
  city(t) { const s = { t, a: 4, b: -1, rad: .0062, F: new Float32Array(32), look: Object.assign({}, LOOKS.city) }; cityPose(eng.forms[4].g, t); const a = CITY.avenue(CITY.top - 22 / 41); s.look.shC = [0, 1, a[2] - 5]; s.cam = { eye: [a[0], a[1] + 1.15, a[2]], target: [0, a[1] + 1.4, a[2] - 10], fov: 58, focus: 5, ap: .008, near: .05, far: 200 }; return s; },
  bal(t) { const s = { t, a: 3, b: -1, rad: .0062, F: new Float32Array(32), look: Object.assign({}, LOOKS.balloons) }; balloonPose(eng.forms[3].g, t, { rise: 0 }); s.cam = { eye: [0, 5.2, 4.5], target: [0, 4.6, -8], fov: 46, focus: 9, ap: .015, near: .05, far: 200 }; return s; },
  reef(t) { const s = { t, a: 2, b: -1, rad: .0062, F: new Float32Array(32), look: Object.assign({}, LOOKS.reef) }; reefPose(eng.forms[2].g, t, { c: [.2, 2.2, -4.5], manta: [-.6, 3.6, -3.4 + t * .4], md: [.35, .02, 1], beat: t * 3.4, bank: .15 }); s.cam = { eye: [0, 1.35, 4.2], target: [0, 1.75, -3], fov: 44, focus: 6, ap: .02, near: .05, far: 200 }; return s; },
  stand(t) { const s = { t, a: 1, b: -1, rad: .0062, F: new Float32Array(32), look: Object.assign({}, LOOKS.tiger, { fog: 0, shW: 0, shR: 2.6 }) }; tigerPose(eng.forms[1].g, { root: [0, 3, 0], ph: t, gait: t > 0 ? 1 : 0, leap: 0 }); s.look.shC = [0, 4, 0]; s.look.domR = 2.6; s.cam = { eye: [0, 4.4, 5], target: [0, 4.3, 0], fov: 24, focus: 4.2, ap: 0, near: .05, far: 200 }; return s; },
  tiger(t) { const s = { t, a: 1, b: -1, rad: .0062, F: new Float32Array(32), look: Object.assign({}, LOOKS.tiger) }; const z = 0 + 9 * t; tigerPose(eng.forms[1].g, { root: [0, 0, z], ph: t * 2, gait: 1, leap: 0 }); s.look.shC = [0, 1, z]; s.cam = { eye: [.9, 1.0, z + 5.2], target: [0, 1.05, z + .3], fov: 32, focus: 4.6, ap: .03, near: .05, far: 200 }; return s; }
};
