// hero.js : posable rig (action poses) and the standing back view
'use strict';

const HERO_PAL = {
  clash: { skin: '#a56a6a', skinSh: '#4a2442', jacket: '#1b2142', jacketSh: '#090b1c', pants: '#15162c', pantsSh: '#06070f', sash: '#8c1330', sashSh: '#400518', scarf: '#e0203c', scarfSh: '#6e0820', scarfHi: '#ff6a6a', hair: '#0e1126', hairHi: '#34498c', wrap: '#b9bdcc', wrapSh: '#555880', boot: '#1c1526', metal: '#8893b8', rim: '#c9f8ff', rim2: 'rgba(255,40,80,.9)', line: '#02020a', eye: '#7ff4ff' },
  night: { skin: '#8d6672', skinSh: '#412a4a', jacket: '#18203f', jacketSh: '#090c1c', pants: '#121530', pantsSh: '#070812', sash: '#76102c', sashSh: '#340516', scarf: '#c41c3a', scarfSh: '#5c0a22', scarfHi: '#f04a5c', hair: '#0b0f24', hairHi: '#2a4078', wrap: '#9aa6c4', wrapSh: '#4a527c', boot: '#171326', metal: '#7886b0', rim: '#9ad8ff', rim2: 'rgba(90,110,230,.6)', line: '#02030a', eye: '#7ff4ff' },
  blood: { skin: '#a8463a', skinSh: '#34081a', jacket: '#16030a', jacketSh: '#060002', pants: '#0e0206', pantsSh: '#040001', sash: '#c01a1a', sashSh: '#4a0408', scarf: '#ff2a2a', scarfSh: '#80040c', scarfHi: '#ff8a5a', hair: '#090004', hairHi: '#5a0a16', wrap: '#e8a888', wrapSh: '#742424', boot: '#0c0105', metal: '#b0604a', rim: '#fff0c8', rim2: 'rgba(255,90,30,.95)', line: '#000000', eye: '#e8ffff' },
  dawn: { skin: '#b5716a', skinSh: '#5c2e48', jacket: '#2a1c40', jacketSh: '#140c24', pants: '#20142e', pantsSh: '#0e0818', sash: '#9a2036', sashSh: '#4a0a20', scarf: '#d8283a', scarfSh: '#6e0e28', scarfHi: '#ff7a5a', hair: '#160c20', hairHi: '#6a3a58', wrap: '#e2c4bc', wrapSh: '#82566e', boot: '#20101f', metal: '#c09090', rim: '#ffdca0', rim2: 'rgba(255,110,120,.7)', line: '#07020a', eye: '#bff8ff' }
};

function part(g, path, o) { occlude(g, path); cel(g.x, path, o); return path; }

function limbPts(A, B, wa, wb, b1 = 0, b2 = 0, k = .38) {
  const dx = B[0] - A[0], dy = B[1] - A[1], d = Math.hypot(dx, dy) || 1, ux = dx / d, uy = dy / d, nx = -uy, ny = ux;
  const at = (u, off) => [A[0] + dx * u + nx * off, A[1] + dy * u + ny * off];
  const wm = lerp(wa, wb, k);
  return [
    [A[0] - ux * wa * .34, A[1] - uy * wa * .34], at(.05, wa / 2), at(k, wm / 2 + b1), at(.74, lerp(wa, wb, .74) / 2 + b1 * .25), at(.97, wb / 2),
    [B[0] + ux * wb * .32, B[1] + uy * wb * .32], at(.97, -wb / 2), at(.7, -lerp(wa, wb, .7) / 2 - b2 * .2), at(k, -wm / 2 - b2), at(.05, -wa / 2)
  ];
}
const along = (A, B, u, off = 0) => {
  const dx = B[0] - A[0], dy = B[1] - A[1], d = Math.hypot(dx, dy) || 1;
  return [A[0] + dx * u - dy / d * off, A[1] + dy * u + dx / d * off];
};

// cloth bandage wrapped around a limb segment
function wraps(g, A, B, wa, wb, P, st, from = 0, to = 1, seed = 3) {
  const p = shape(limbPts(along(A, B, from), along(A, B, to), lerp(wa, wb, from), lerp(wa, wb, to), 5, 3));
  part(g, p, { base: P.wrap, shadow: P.wrapSh, sw: wa * .42, rim: st.rim, rw: st.rw, rim2: st.rim2, line: P.line, lw: 3.2, light: st.L });
  const r = rng(seed);
  clipped(g.x, p, () => {
    for (let i = 0; i < 11; i++) {
      const u = from + (to - from) * (i + r() * .6) / 11, sk = (r() - .5) * .22;
      ink(g.x, [along(A, B, u - sk, -wa * .75), along(A, B, u + .02, 2), along(A, B, u + sk, wa * .75)], 3.4, rgba(P.line, .85), .1, .1);
      ink(g.x, [along(A, B, u - sk + .022, -wa * .75), along(A, B, u + .042, 2), along(A, B, u + sk + .022, wa * .75)], 3, rgba(P.wrapSh, .85), .15, .15);
    }
  });
}

function fistPts() { return [[-14, -29], [14, -39], [48, -37], [68, -26, 1], [64, -12], [75, -6, 1], [69, 8], [73, 15, 1], [60, 30], [28, 38], [-4, 30], [-18, 8]]; }
function rotL(L, a, flipY = 1) {
  const c = Math.cos(a), s = Math.sin(a);
  return [L[0] * c - L[1] * s, (L[0] * s + L[1] * c) * flipY];
}
function drawHand(g, at, ang, s, P, st, flipY = 1) {
  for (const c of [g.x, g.e]) { c.save(); c.translate(at[0], at[1]); c.rotate(ang); c.scale(s, s * flipY); }
  const lt = rotL(st.L, -ang, flipY);
  const p = shape(fistPts());
  part(g, p, { base: P.skin, shadow: P.skinSh, sw: 22, rim: st.rim, rw: st.rw / s, line: P.line, lw: 3.4, light: lt });
  const wrap = shape([[-18, -27], [18, -38], [34, -36], [30, 34], [-4, 31], [-20, 8]]);
  part(g, wrap, { base: P.wrap, shadow: P.wrapSh, sw: 16, rim: st.rim, rw: 5, line: P.line, lw: 3, light: lt });
  for (let i = 0; i < 4; i++) ink(g.x, [[-16 + i * 12, -34], [-8 + i * 11, 0], [-14 + i * 12, 34]], 2.6, P.line);
  ink(g.x, [[44, -34], [50, -17], [68, -13]], 3.4, P.line);
  ink(g.x, [[46, -14], [54, 0], [69, 5]], 3.4, P.line);
  ink(g.x, [[44, 6], [54, 17], [66, 20]], 3.4, P.line);
  const th = shape([[8, 10], [32, 4], [52, 12], [55, 24], [42, 30], [18, 30], [4, 22]]);
  part(g, th, { base: P.skin, shadow: P.skinSh, sw: 12, rim: st.rim, rw: 4, line: P.line, lw: 3, light: lt });
  for (const c of [g.x, g.e]) c.restore();
}

// 3/4 head facing +x. mouth: 0 closed .. 1 roaring
function drawHead(g, at, rot, s, P, st, t, o = {}) {
  for (const c of [g.x, g.e]) { c.save(); c.translate(at[0], at[1]); c.rotate(rot); c.scale(s, s); }
  const lt = rotL(st.L, -rot);
  const step = Math.floor(t * 12);
  const jt = (pts, a, seed) => pts.map((q, i) => q[2] ? [q[0] + hs(i * 7 + step * 3 + seed) * a, q[1] + hs(i * 11 + step * 5 + seed) * a, 1] : q);
  const back = jt([[10, -56], [-6, -112, 1], [-22, -70], [-70, -118, 1], [-58, -66], [-138, -96, 1], [-82, -44], [-168, -42, 1], [-88, -14], [-156, 26, 1], [-74, 14], [-104, 70, 1], [-48, 38], [-40, 74, 1], [-18, 30], [20, 0]], 7, 5);
  part(g, shape(back), { base: P.hair, rim: st.rim, rw: 5, rim2: P.hairHi, rw2: 9, line: P.line, lw: 3.4, light: lt });
  const neck = shape([[-30, 24], [14, 38], [12, 92], [-36, 86]]);
  part(g, neck, { base: P.skinSh, line: P.line, lw: 3 });
  const face = shape([[-34, -48], [8, -60], [36, -46], [47, -22], [48, -6], [66, 14, 1], [50, 19], [52, 31], [46, 36], [48, 44], [38, 60], [18, 66, 1], [-12, 48], [-34, 14]]);
  part(g, face, { base: P.skin, shadow: P.skinSh, sw: 26, rim: st.rim, rw: 5.5, line: P.line, lw: 3.4, light: lt });
  clipped(g.x, face, () => {
    fill(g.x, shape([[-40, -60], [52, -44], [50, -16], [20, -8], [-4, -18], [-14, 10], [-40, 20]]), rgba(P.skinSh, .92));
    ink(g.x, [[48, -2], [54, 8], [61, 14]], 3, rgba(P.line, .6));
  });
  const open = o.eyeOpen === undefined ? 1 : o.eyeOpen;
  const glowA = o.eyeGlow === undefined ? .75 : o.eyeGlow;
  const eye = shape([[12, -9, 1], [28, -7 - 3 * open], [46, -1 - open, 1], [34, 4 + 3 * open], [18, 2]]);
  fill(g.x, eye, '#eef6ff');
  clipped(g.x, eye, () => { const i = new Path2D(); i.ellipse(35, -1, 8, 9, 0, 0, TAU); fill(g.x, i, P.eye); fill(g.x, poly([[34, -9], [37, -1], [34, 8], [32, -1]]), '#04101c'); });
  g.e.fillStyle = rgba(P.eye, glowA); g.e.fill(eye);
  additive(g.e, () => glow(g.e, 32, -1, 36, P.eye, glowA * .55));
  ink(g.x, [[9, -12], [25, -13], [40, -7], [52, -1]], 6.5, P.line, .1, .3);
  ink(g.x, [[4, -29], [20, -23], [36, -15], [50, -8]], 7.5, P.line, .15, .5);
  const m = o.mouth || 0;
  if (m > .05) {
    const mo = shape([[24, 34, 1], [40, 35], [51, 33, 1], [47, 40 + 12 * m], [38, 44 + 15 * m], [30, 40 + 8 * m]]);
    fill(g.x, mo, '#28050e');
    clipped(g.x, mo, () => { fill(g.x, poly([[20, 28], [56, 28], [56, 39], [26, 39]]), '#e6ecf6'); fill(g.x, poly([[30, 42 + 11 * m], [52, 36 + 10 * m], [52, 70], [30, 70]]), '#cfd5e6'); });
    stroke(g.x, mo, P.line, 2.8);
  } else ink(g.x, [[29, 40], [39, 38], [51, 39]], 3.4, P.line);
  ink(g.x, [[20, 18], [28, 22], [34, 30]], 2.4, rgba(P.line, .5));
  part(g, shape([[-18, -6], [-4, -10], [0, 6], [-8, 20], [-18, 12]]), { base: P.skin, shadow: P.skinSh, sw: 9, line: P.line, lw: 2.6, light: lt });
  ink(g.x, [[-12, -3], [-6, 3], [-12, 12]], 2.2, P.line);
  const front = jt([[-48, -34], [-40, -68], [-4, -80], [28, -70], [52, -50], [74, -10, 1], [42, -33], [46, 6, 1], [24, -30], [14, -2, 1], [4, -36], [-14, -14, 1], [-18, -38], [-26, 8, 1], [-34, -18], [-52, 24, 1], [-52, -12]], 5, 40);
  part(g, shape(front), { base: P.hair, rim: st.rim, rw: 5, rim2: P.hairHi, rw2: 7, line: P.line, lw: 3.4, light: lt });
  const tuft = jt([[-20, -72], [6, -108, 1], [8, -80], [46, -92, 1], [28, -66], [70, -62, 1], [38, -48], [0, -62]], 6, 77);
  part(g, shape(tuft), { base: P.hair, rim: st.rim, rw: 4.5, line: P.line, lw: 3, light: lt });
  for (const a of [[[-30, -62], [-60, -58], [-104, -74]], [[-34, -40], [-70, -28], [-116, -34]], [[-8, -72], [-30, -84], [-52, -96]], [[18, -68], [40, -54], [56, -30]]])
    ink(g.x, a, 3.6, P.hairHi, .2, .7);
  for (const c of [g.x, g.e]) c.restore();
}

function drawBoot(g, ankle, toe, s, P, st) {
  const ang = Math.atan2(toe[1] - ankle[1], toe[0] - ankle[0]);
  for (const c of [g.x, g.e]) { c.save(); c.translate(ankle[0], ankle[1]); c.rotate(ang); c.scale(s, s); }
  const lt = rotL(st.L, -ang);
  const p = shape([[-30, -26], [14, -28], [40, -14], [76, -8], [96, 8, 1], [90, 28, 1], [20, 30], [-26, 28, 1], [-38, 4]]);
  part(g, p, { base: P.boot, shadow: '#04030a', sw: 20, rim: st.rim, rw: st.rw / s, rim2: st.rim2, line: P.line, lw: 3.4, light: lt });
  part(g, poly([[-30, 24], [92, 22], [90, 34], [-28, 36]]), { base: '#07060c', rim: st.rim, rw: 3, line: P.line, lw: 2.6, light: lt });
  for (const x of [-18, 6]) part(g, shape([[x, -30, 1], [x + 14, -29, 1], [x + 18, 26, 1], [x + 4, 27, 1]]), { base: P.metal, shadow: P.boot, sw: 7, line: P.line, lw: 2.4, light: lt });
  ink(g.x, [[40, -12], [52, 6], [56, 22]], 3, P.line);
  for (const c of [g.x, g.e]) c.restore();
}

function pantLeg(g, hip, knee, ankle, P, st, t, back) {
  const base = back ? mix(P.pants, '#000000', .22) : P.pants;
  const o = { base, shadow: P.pantsSh, sw: 42, rim: st.rim, rw: back ? st.rw * .7 : st.rw, rim2: st.rim2, line: P.line, lw: 3.6, light: st.L };
  part(g, shape(limbPts(hip, knee, 130, 92, 16, 10, .34)), o);
  // billowing hakama cuff over the shin
  const cuff = along(knee, ankle, .74);
  part(g, shape(limbPts(knee, cuff, 94, 112, 18, 12, .62)), o);
  const fl = Math.sin(t * 15 + (back ? 2 : 0)) * 12;
  part(g, shape([along(knee, cuff, .62, 50), along(knee, cuff, 1.12, 62 + fl), along(knee, cuff, .98, 22), along(knee, cuff, 1.2, 4 - fl * .5), along(knee, cuff, 1.0, -22), along(knee, cuff, 1.1, -56 - fl * .4), along(knee, cuff, .65, -48)].map((q, i) => i % 2 ? [q[0], q[1], 1] : q)), o);
  wraps(g, along(knee, ankle, .86), along(knee, ankle, 1.02), 58, 46, P, st, 0, 1, 12);
  for (let i = 0; i < 4; i++) {
    ink(g.x, [along(hip, knee, .55 + i * .12, -46 + i * 6), along(hip, knee, .68 + i * .11, -6), along(hip, knee, .66 + i * .13, 34)], 4.2, rgba(P.line, .85), .1, .7);
    ink(g.x, [along(knee, cuff, .12 + i * .2, 40 - i * 9), along(knee, cuff, .4 + i * .16, 6), along(knee, cuff, .76 + i * .07, -24 + i * 12)], 3.8, rgba(P.line, .85), .1, .7);
  }
}

function arm(g, sh, el, wr, handAng, P, st, o = {}) {
  const k = o.back ? .86 : 1;
  const skin = { base: o.back ? mix(P.skin, '#000000', .22) : P.skin, shadow: P.skinSh, sw: 30, rim: st.rim, rw: st.rw, rim2: st.rim2, line: P.line, lw: 3.4, light: st.L };
  part(g, shape(limbPts(sh, el, 76 * k, 48 * k, 14 * k, 8 * k, .46)), skin);
  ink(g.x, [along(sh, el, .18, 24 * k), along(sh, el, .44, 10 * k), along(sh, el, .72, 16 * k)], 3, rgba(P.line, .65), .25, .6);
  ink(g.x, [along(sh, el, .08, -28 * k), along(sh, el, .24, -8 * k), along(sh, el, .22, 12 * k)], 3.4, rgba(P.line, .65), .15, .6);
  part(g, shape(limbPts(el, wr, 55 * k, 36 * k, 9 * k, 8 * k, .26)), skin);
  if (o.wrapped) wraps(g, el, wr, 56 * k, 38 * k, P, st, .06, 1.04, 5);
  else {
    part(g, shape(limbPts(along(el, wr, .42), along(el, wr, 1.02), 52 * k, 42 * k, 2, 2)), { base: P.boot, shadow: '#04030a', sw: 18, rim: st.rim, rw: st.rw, rim2: st.rim2, line: P.line, lw: 3.2, light: st.L });
    for (const u of [.56, .72, .88]) ink(g.x, [along(el, wr, u, -26), along(el, wr, u + .03, 0), along(el, wr, u, 26)], 4, P.metal, .1, .1);
  }
  drawHand(g, wr, handAng, 1.04 * k, P, st);
}

// o: pal, L (light dir), t, wind (angle the cloth streams toward), mouth, scale, x, y, px, py
function drawHeroRig(g, pose, o) {
  const P = HERO_PAL[o.pal || 'clash'], t = o.t || 0;
  const st = { L: o.L || [.9, -.43], rim: o.rim || P.rim, rim2: o.rim2 === undefined ? P.rim2 : o.rim2, rw: o.rw || 6.5 };
  const Q = pose, wind = o.wind === undefined ? Q.wind : o.wind;
  for (const c of [g.x, g.e]) {
    c.save(); c.translate(o.x || 0, o.y || 0); c.scale(o.scale || 1, o.scale || 1); c.rotate(o.rot || 0); c.translate(-(o.px || 0), -(o.py || 0));
  }
  const N = Q.neck, H = Q.hip;
  const ux = H[0] - N[0], uy = H[1] - N[1], d = Math.hypot(ux, uy), U = [ux / d, uy / d], F = [U[1] * (Q.front || 1), -U[0] * (Q.front || 1)];
  const T = (u, f) => [N[0] + ux * u + F[0] * f, N[1] + uy * u + F[1] * f];
  const scarfC = { base: P.scarf, shadow: P.scarfSh, hi: P.scarfHi, line: P.line, rim: rgba('#ffd0d0', .8), lw: 3 };
  const sash = { ...scarfC, base: P.sash, hi: P.scarf };
  const tail = (x, y, ang, len, w0, w1, c, seed, phase) => {
    const sp = ribbonPts(x, y, ang, len, t, { wave: .42, freq: 8, speed: 13, seed, phase });
    brush(g.e, sp, w0 * 1.1, '#000', .02, .2);
    ribbon(g.x, sp, w0, w1, c, t, phase);
  };
  const back = T(.04, -38);
  tail(back[0], back[1], wind - .13, (Q.scarfLen || 620) * .82, 62, 40, { ...scarfC, base: P.scarfSh, shadow: '#2a0210', hi: null }, 31, 2.1);
  arm(g, Q.armB[0], Q.armB[1], Q.armB[2], Q.armB[3], P, st, { back: true });
  pantLeg(g, Q.legB[0], Q.legB[1], Q.legB[2], P, st, t, true);
  drawBoot(g, Q.legB[2], Q.legB[3], .9, P, st);
  tail(T(1, -44)[0], T(1, -44)[1], wind + .12, 340, 52, 30, sash, 53, 4.2);

  // torso
  const torsoPts = [T(-.02, -34), T(-.04, 30), T(.16, 74), T(.36, 82), T(.62, 48), T(.82, 46), T(1.04, 58), T(1.13, 0), T(1.04, -58), T(.78, -48), T(.58, -56), T(.28, -76), T(.08, -66)];
  const torso = shape(torsoPts);
  part(g, torso, { base: P.jacket, shadow: P.jacketSh, sw: 56, rim: st.rim, rw: st.rw, rim2: st.rim2, line: P.line, lw: 3.8, light: st.L });
  clipped(g.x, torso, () => {
    fill(g.x, shape([T(.0, 20), T(.22, 42), T(.48, 22), T(.7, 30), T(.5, 52), T(.24, 90), T(0, 52)]), mix(P.jacket, P.jacketSh, .55));
    ink(g.x, [T(.0, 16), T(.2, 40), T(.46, 20), T(.8, 30), T(1.1, 14)], 5, P.line, .05, .3);
    ink(g.x, [T(.02, 7), T(.2, 30), T(.46, 10), T(.8, 20)], 3, rgba(P.metal, .75), .1, .4);
    brush(g.x, sample([T(.02, -52), T(.34, -8), T(.62, 20), T(.86, 70)]), 26, P.boot, .02, .02);
    brush(g.x, sample([T(.02, -42), T(.34, 3), T(.62, 31), T(.86, 80)]), 4, rgba(P.metal, .8), .02, .02);
    for (let i = 0; i < 5; i++) ink(g.x, [T(.62 + i * .07, -50 + i * 4), T(.7 + i * .05, -10 + i * 5), T(.66 + i * .08, 26)], 4, rgba(P.line, .8), .1, .75);
    ink(g.x, [T(.14, -62), T(.28, -38), T(.46, -42)], 4, rgba(P.line, .8), .1, .7);
  });
  const buckle = T(.44, 12);
  const bk = new Path2D(); bk.arc(buckle[0], buckle[1], 13, 0, TAU);
  part(g, bk, { base: P.metal, shadow: P.boot, sw: 8, rim: '#ffffff', rw: 3, line: P.line, lw: 2.6, light: st.L });

  pantLeg(g, Q.legF[0], Q.legF[1], Q.legF[2], P, st, t, false);
  drawBoot(g, Q.legF[2], Q.legF[3], 1, P, st);
  // sash at the waist
  const band = shape([T(.87, -56), T(.86, 8), T(.9, 56), T(1.05, 62), T(1.01, 4), T(1.04, -62)]);
  part(g, band, { base: P.sash, shadow: P.sashSh, sw: 20, rim: st.rim, rw: 5, line: P.line, lw: 3.2, light: st.L });
  ink(g.x, [T(.93, -52), T(.935, 4), T(.97, 52)], 3, P.sashSh);
  tail(T(.95, -50)[0], T(.95, -50)[1], wind - .05, 420, 46, 24, sash, 59, 1.1);
  const knt = T(.95, -52);
  const kn = shape(move(rockPts(3, 22, 7, .9), knt[0], knt[1]));
  part(g, kn, { base: P.sash, shadow: P.sashSh, sw: 11, rim: st.rim, rw: 4, line: P.line, lw: 2.8, light: st.L });

  // high collar, head, scarf
  const collar = shape([T(-.12, -40), T(-.1, 30), T(.02, 48), T(.09, 18), T(.05, -44)]);
  part(g, collar, { base: P.jacket, shadow: P.jacketSh, sw: 18, rim: st.rim, rw: 5, line: P.line, lw: 3.2, light: st.L });
  drawHead(g, Q.head, Q.headRot, Q.headS || 1, P, st, t, { mouth: o.mouth === undefined ? Q.mouth : o.mouth, eyeGlow: o.eyeGlow });
  const wrapS = shape([T(-.17, -46), T(-.11, -4), T(-.06, 42), T(.04, 56), T(.13, 22), T(.1, -26), T(.04, -60), T(-.08, -64)]);
  part(g, wrapS, { base: P.scarf, shadow: P.scarfSh, sw: 22, rim: st.rim, rw: 5, line: P.line, lw: 3.4, light: st.L });
  ink(g.x, [T(-.1, -50), T(-.01, -4), T(.03, 46)], 5, P.scarfSh, .1, .3);
  ink(g.x, [T(-.01, -54), T(.07, -14), T(.1, 20)], 4, P.scarfSh, .1, .5);
  tail(T(.0, -54)[0], T(.0, -54)[1], wind + .02, Q.scarfLen || 620, 74, 50, scarfC, 37, 0);

  // front arm with shoulder cloth
  arm(g, Q.armF[0], Q.armF[1], Q.armF[2], Q.armF[3], P, st, { wrapped: true });
  const sh = Q.armF[0], el = Q.armF[1];
  const cap = shape(limbPts(along(sh, el, -.08), along(sh, el, .16), 92, 74, 8, 6, .5));
  part(g, cap, { base: P.jacket, shadow: P.jacketSh, sw: 28, rim: st.rim, rw: st.rw, line: P.line, lw: 3.4, light: st.L });
  ink(g.x, [along(sh, el, .15, -38), along(sh, el, .19, 0), along(sh, el, .15, 38)], 5, P.sash, .05, .05);
  for (const c of [g.x, g.e]) c.restore();
}

// ---------- poses (the punch pose is authored with the contact point at 980,540) ----------
const POSE_PUNCH = {
  neck: [606, 628], hip: [436, 818], head: [630, 556], headRot: .06, headS: 1.04, mouth: .85, wind: Math.PI + .28, scarfLen: 640,
  armF: [[640, 668], [766, 662], [884, 590], -.5],
  armB: [[546, 634], [408, 582], [372, 678], 1.72],
  legF: [[468, 832], [618, 884], [528, 1012], [602, 1052]],
  legB: [[410, 806], [262, 902], [92, 884], [28, 926]]
};
const POSE_CHARGE = {
  neck: [972, 520], hip: [760, 692], head: [1018, 462], headRot: -.04, headS: 1.04, mouth: .9, wind: Math.PI - .5, scarfLen: 760,
  armF: [[940, 568], [776, 560], [748, 436], -.62],
  armB: [[1000, 534], [1140, 570], [1252, 504], -.55],
  legF: [[780, 712], [934, 806], [790, 886], [850, 940]],
  legB: [[738, 682], [566, 782], [410, 860], [350, 912]]
};

// ---------- standing, seen from behind (feet at 0,0 ; about 640 tall) ----------
function drawHeroBack(g, o) {
  const P = HERO_PAL[o.pal || 'night'], t = o.t || 0, wind = o.wind === undefined ? .25 : o.wind;
  const st = { L: o.L || [.75, -.66], rim: o.rim || P.rim, rim2: o.rim2 === undefined ? P.rim2 : o.rim2, rw: o.rw || 5.5 };
  const sq = o.squash || 0;
  for (const c of [g.x, g.e]) { c.save(); c.translate(o.x, o.y); c.scale(o.s * (1 + sq * .6), o.s * (1 - sq)); }
  const pal = (base, shadow, sw = 28) => ({ base, shadow, sw, rim: st.rim, rw: st.rw, rim2: st.rim2, line: P.line, lw: 3.6, light: st.L });
  const tail = (x, y, ang, len, w0, w1, c, seed, phase) => {
    const sp = ribbonPts(x, y, ang, len, t, { wave: .36, freq: 7, speed: 8, seed, phase, droop: .22 });
    brush(g.e, sp, w0, '#000', .02, .2);
    ribbon(g.x, sp, w0, w1, c, t, phase);
  };
  const mm = (s, pts) => s > 0 ? pts : mir(pts);
  const sc = { base: P.scarf, shadow: P.scarfSh, hi: P.scarfHi, line: P.line, lw: 3, rim: rgba('#ffe0d0', .75) };
  tail(30, -486, wind - .2, 440, 52, 30, { ...sc, base: P.scarfSh, hi: null, shadow: '#2a0210' }, 71, 2.4);
  for (const s of [-1, 1]) {
    part(g, shape(mm(s, [[0, -248, 1], [82, -252], [108, -180], [138, -88], [168, -36, 1], [128, -48, 1], [106, -26, 1], [90, -48, 1], [60, -34, 1], [48, -96], [20, -166], [0, -178, 1]])), pal(P.pants, P.pantsSh, 40));
    for (let i = 0; i < 3; i++) ink(g.x, [[s * (26 + i * 24), -232], [s * (50 + i * 30), -144], [s * (68 + i * 34), -46 - i * 4]], 4.5, rgba(P.line, .85), .1, .6);
    wraps(g, [s * 106, -62], [s * 118, -26], 46, 38, P, st, 0, 1, 20 + s);
    part(g, shape(mm(s, [[92, -32], [138, -34], [148, 0], [174, 12, 1], [168, 24, 1], [94, 22, 1]])), pal(P.boot, '#04030a', 18));
  }
  for (const s of [-1, 1]) {
    const sh = [s * 100, -432], el = [s * 148, -336], wr = [s * 152, -240];
    part(g, shape(limbPts(sh, el, 58, 38, 9, 6, .42)), pal(P.skin, P.skinSh, 22));
    part(g, shape(limbPts(el, wr, 42, 27, 7, 6, .28)), pal(P.skin, P.skinSh, 18));
    if (s > 0) wraps(g, el, wr, 43, 29, P, st, .04, 1.05, 8);
    else part(g, shape(limbPts(along(el, wr, .4), along(el, wr, 1.02), 40, 32)), pal(P.boot, '#04030a', 14));
    const hp = (list) => list.map(q => q[2] ? [s * q[0], q[1], 1] : [s * q[0], q[1]]);
    const handPal = pal(s > 0 ? P.wrap : P.skin, s > 0 ? P.wrapSh : P.skinSh, 12);
    part(g, shape(hp([[138, -247], [166, -249], [176, -232], [180, -208], [176, -194], [170, -188, 1], [164, -194, 1], [158, -184, 1], [151, -192, 1], [144, -184, 1], [138, -193, 1], [131, -190], [132, -214], [134, -234]])), handPal);
    part(g, shape(hp([[136, -240], [128, -226], [127, -208], [134, -198], [143, -204], [141, -220], [147, -236]])), pal(P.skin, P.skinSh, 6));
    for (const [a, b] of [[170, 164], [158, 151], [145, 139]]) ink(g.x, hp([[a, -214], [(a + b) / 2 + 2, -202], [b, -192]]), 2.6, P.line, .35, .15);
    ink(g.x, hp([[146, -226], [162, -222], [176, -214]]), 2.6, P.line, .3, .4);
  }
  const torso = shape(sym([[0, -486], [48, -484], [102, -456], [122, -422, 1], [92, -402], [82, -346], [60, -288], [74, -238], [0, -226]]));
  part(g, torso, pal(P.jacket, P.jacketSh, 54));
  clipped(g.x, torso, () => {
    ink(g.x, [[0, -470], [6, -380], [0, -300], [-4, -230]], 4, P.line);
    for (const s of [-1, 1]) {
      ink(g.x, [[s * 96, -444], [s * 54, -404], [s * 22, -396]], 4.5, rgba(P.line, .85), .1, .7);
      ink(g.x, [[s * 70, -300], [s * 36, -276], [s * 8, -282]], 4.5, rgba(P.line, .85), .1, .7);
      ink(g.x, [[s * 86, -352], [s * 48, -322], [s * 30, -288]], 4, rgba(P.line, .85), .1, .7);
    }
    brush(g.x, sample([[-96, -462], [-30, -380], [38, -306], [86, -250]]), 20, P.boot, .02, .02);
  });
  part(g, shape([[-76, -262, 1], [76, -262, 1], [80, -228, 1], [-80, -228, 1]]), pal(P.sash, P.sashSh, 16));
  tail(-24, -238, 1.15 - wind * .5, 250, 44, 26, { ...sc, base: P.sash }, 83, 3);
  tail(8, -240, .72 - wind * .4, 290, 46, 28, { ...sc, base: P.sash }, 87, .8);
  part(g, shape(move(rockPts(9, 23, 8, .85), -8, -242)), pal(P.sash, P.sashSh, 12));
  // head from behind
  part(g, shape(sym([[0, -508], [26, -502], [30, -466], [0, -458]])), pal(P.skinSh, P.jacketSh, 8));
  for (const s of [-1, 1]) part(g, shape(mm(s, [[40, -548], [56, -552], [56, -532], [46, -518], [38, -526]])), pal(P.skin, P.skinSh, 8));
  const step = Math.floor(t * 12);
  const hair = [[0, -604], [18, -642, 1], [26, -602], [64, -626, 1], [52, -588], [96, -584, 1], [58, -562], [100, -536, 1], [56, -534], [78, -494, 1], [40, -512], [34, -482, 1], [16, -506], [0, -486, 1], [-14, -508], [-38, -490, 1], [-40, -514], [-70, -502, 1], [-52, -536], [-76, -552, 1], [-50, -566], [-80, -598, 1], [-42, -590], [-46, -628, 1], [-16, -602], [-2, -640, 1]]
    .map((q, i) => q[2] ? [q[0] + hs(i * 5 + step) * 4 + wind * 24, q[1] + hs(i * 9 + step * 3) * 4, 1] : q);
  part(g, shape(hair), { ...pal(P.hair, '#03040c', 26), rim2: P.hairHi, rw2: 8 });
  for (const a of [[[0, -596], [14, -560], [34, -526]], [[-6, -592], [-30, -560], [-40, -524]], [[4, -598], [-4, -556], [2, -508]], [[14, -592], [46, -576], [76, -564]]]) ink(g.x, a, 3.4, P.hairHi, .2, .7);
  const wrapN = shape([[-54, -496], [-8, -478], [30, -490], [58, -500], [68, -470], [24, -450], [-20, -446], [-62, -466]]);
  part(g, wrapN, pal(P.scarf, P.scarfSh, 20));
  ink(g.x, [[-56, -480], [-8, -464], [56, -486]], 4.5, P.scarfSh);
  tail(46, -474, wind, 560, 62, 44, sc, 73, 0);
  for (const c of [g.x, g.e]) c.restore();
}
