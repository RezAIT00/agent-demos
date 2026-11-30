// colossus.js : the mountain-sized oni god and its fist
'use strict';

const OGRE_PAL = {
  night: { a: '#1b1329', b: '#241936', c: '#120c1d', shadow: '#090510', rim: '#7396e8', under: 'rgba(255,74,20,.72)', line: '#030108', horn: '#2c2138', hornRim: '#a9c4ff', bone: '#c9bfae', boneSh: '#6f5f66', rope: '#7b6440', ropeSh: '#3b2c25', ropeRim: '#b9c8e8', paper: '#cfdcf4', paperSh: '#7385b4' },
  blood: { a: '#1a030a', b: '#2a0610', c: '#0e0105', shadow: '#050002', rim: '#ff4a26', under: 'rgba(255,176,46,.85)', line: '#000000', horn: '#26050c', hornRim: '#ffb061', bone: '#ffd8a8', boneSh: '#8a2a1c', rope: '#8a2f18', ropeSh: '#340a08', ropeRim: '#ffb26a', paper: '#ffd9b8', paperSh: '#b8402a' },
  dawn: { a: '#2a1a35', b: '#38223f', c: '#1d1128', shadow: '#10081a', rim: '#ffbd7a', under: 'rgba(255,196,86,.8)', line: '#0a040f', horn: '#3b2440', hornRim: '#ffe0a8', bone: '#f2d8bc', boneSh: '#8a5a66', rope: '#8a5a44', ropeSh: '#402030', ropeRim: '#ffd29a', paper: '#ffe6d0', paperSh: '#b07088' }
};

// a plate of living rock: cel shaded, chiselled and grained
function plate(g, pts, P, o = {}) {
  const p = o.hard ? poly(pts) : shape(pts);
  const xs = pts.map(q => q[0]), ys = pts.map(q => q[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  occlude(g, p);
  const ctx = g.x;
  fill(ctx, p, o.base || P.a);
  clipped(ctx, p, () => {
    ctx.fillStyle = lin(ctx, 0, y0, 0, y1, [[0, rgba(P.rim, .13)], [.45, rgba(P.rim, 0)], [1, rgba(P.shadow, .8)]]);
    ctx.fillRect(x0 - 20, y0 - 20, x1 - x0 + 40, y1 - y0 + 40);
    const seed = o.seed || Math.floor(Math.abs(x0 * 7 + y0 * 13) + 5);
    const r = rng(seed);
    const area = (x1 - x0) * (y1 - y0);
    const n = Math.min(46, Math.floor(area / 2300) + 4);
    for (let i = 0; i < n; i++) {
      const cx = lerp(x0, x1, r()), cy = lerp(y0, y1, r()), rr = 5 + r() * r() * 34;
      const fp = poly(move(rockPts(seed + i, rr, 5, .55), cx, cy));
      fill(ctx, fp, r() < .58 ? rgba(P.shadow, .42) : rgba(P.rim, .075));
    }
    for (let i = 0; i < n * .45; i++) {
      const cx = lerp(x0, x1, r()), cy = lerp(y0, y1, r()), a = r() * 3.1, len = 10 + r() * 44;
      brush(ctx, [[cx, cy], [cx + Math.cos(a) * len * .5 + 3, cy + Math.sin(a) * len * .5], [cx + Math.cos(a) * len, cy + Math.sin(a) * len]],
        1.6 + r() * 2.4, rgba(P.line, .8), .3, .5);
    }
  });
  const sw = o.sw || Math.min(34, (y1 - y0) * .22 + 4);
  crescent(ctx, p, rgba(P.shadow, .82), .55 * sw, -.83 * sw);
  crescent(ctx, p, P.under, 0, -(o.uw || 4.5));
  const rw = o.rw || 6;
  crescent(ctx, p, o.rim || P.rim, -.55 * rw, .83 * rw);
  crescent(ctx, p, rgba('#ffffff', .22), -.55 * rw * .38, .83 * rw * .38);
  stroke(ctx, p, P.line, o.lw || 4);
  return p;
}
const both = (g, pts, P, o) => [plate(g, pts, P, o), plate(g, mir(pts), P, o)];

function rope(g, pts, width, P, t) {
  const line = sample(pts, false, 30);
  brush(g.x, line, width * 1.16, P.line, .06, .06);
  brush(g.e, line, width * 1.1, '#000', .06, .06);
  brush(g.x, line, width * .98, P.ropeSh, .06, .06);
  let acc = 0;
  for (let i = 1; i < line.length - 1; i++) {
    acc += Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]);
    if (acc < width * .36) continue;
    acc = 0;
    const u = i / line.length;
    const k = clamp(Math.min(u, 1 - u) / .18, .4, 1) * width;
    const ang = Math.atan2(line[i + 1][1] - line[i - 1][1], line[i + 1][0] - line[i - 1][0]);
    g.x.save(); g.x.translate(line[i][0], line[i][1]); g.x.rotate(ang);
    // one twisted strand: a fat diagonal S running edge to edge
    const s = shape([[-.66, .36], [-.46, .6], [-.02, .42], [.34, -.08], [.66, -.36], [.46, -.6], [.02, -.42], [-.34, .08]].map(q => [q[0] * k, q[1] * k]));
    cel(g.x, s, { base: P.rope, shadow: P.ropeSh, sw: k * .2, rim: P.ropeRim, rw: 4.5, rim2: 'rgba(255,90,20,.55)', rw2: 3, line: P.line, lw: 3.2, light: [.25, -.97] });
    for (let j = -2; j <= 2; j++) {
      const o = j * k * .075;
      ink(g.x, [[-k * .42 + o, k * .42], [o - k * .05, k * .12 + o * .3], [k * .2 + o, -k * .22], [k * .44 + o, -k * .42]], 2.2, j % 2 ? rgba(P.line, .65) : rgba(P.ropeRim, .35), .2, .3);
    }
    g.x.restore();
  }
  // round off the whole cable and fray it
  brush(g.x, line.map(([x, y]) => [x, y + width * .33]), width * .3, 'rgba(6,2,8,.45)', .1, .1);
  const r = rng(Math.floor(width * 3));
  for (let i = 4; i < line.length - 4; i += 3) {
    const side = r() < .5 ? -1 : 1, x = line[i][0], y = line[i][1] + side * width * .48;
    ink(g.x, [[x, y], [x + (r() - .5) * 24, y + side * (6 + r() * 12)], [x + (r() - .3) * 44, y + side * (10 + r() * 24)]], 2.2, r() < .5 ? P.rope : P.ropeRim, .1, .7);
  }
}
// zigzag paper streamer (shide)
function shide(g, x, y, s, t, phase, P, windX = 0) {
  const sway = Math.sin(t * 3.1 + phase) * .09 + windX;
  g.x.save(); g.x.translate(x, y); g.x.rotate(sway);
  g.e.save(); g.e.translate(x, y); g.e.rotate(sway);
  let ox = 0, oy = 0;
  for (let i = 0; i < 4; i++) {
    const flut = Math.sin(t * 7 + phase + i * 1.3) * 7 * i * (1 + Math.abs(windX) * 2);
    const w = (46 - i * 2) * s, h = 62 * s;
    const q = poly([[ox - w / 2, oy], [ox + w / 2, oy + 8 * s], [ox + w / 2 + flut, oy + h + 12 * s], [ox - w / 2 + flut, oy + h]]);
    occlude(g, q);
    cel(g.x, q, { base: i % 2 ? P.paperSh : P.paper, rim: '#ffffff', rw: 3, line: P.line, lw: 2.5 });
    ox += (i % 2 ? -1 : 1) * 23 * s + flut; oy += 48 * s;
  }
  g.x.restore(); g.e.restore();
}

function mane(g, t, P, amt = 1, windX = 0) {
  const r = rng(404);
  const cols = [P.c, P.shadow, P.b];
  for (let i = 0; i < 44; i++) {
    const side = i % 2 ? 1 : -1;
    const a = -Math.PI / 2 + side * (.15 + r() * 1.95);
    const bx = Math.cos(a) * 190, by = Math.sin(a) * 190 + 20;
    const len = (240 + r() * 540) * amt;
    const sp = ribbonPts(bx, by, a + side * .12 + windX, len, t * .62, { wave: .34, freq: 5.4, speed: 4.2, phase: r() * 6, seed: i, droop: -side * .28 });
    const wd = 46 + r() * 96;
    brush(g.x, sp, wd, cols[i % 3], .03, .82, .22, i);
    brush(g.e, sp, wd, '#000', .03, .82, .22, i);
    const edge = sp.map(([x, y], k) => [x + side * wd * .14 * (1 - k / sp.length), y]);
    brush(g.x, edge, wd * .075, i % 3 === 0 ? rgba(P.rim, .62) : 'rgba(255,70,28,.34)', .1, .75);
    if (i % 7 === 0) brush(g.e, edge, wd * .08, 'rgba(255,76,24,.5)', .1, .7);
  }
}

const HEAD_HALF = [[0, -322], [132, -304], [230, -224], [270, -104], [250, 6], [294, 68, 1], [238, 112], [224, 198], [152, 264], [98, 332], [0, 356]];
const CR_HEAD = [
  ...crackTree(11, 0, -268, -1.9, 120, 2), ...crackTree(13, 8, -166, 1.15, 130, 2), ...crackTree(17, 206, -28, .75, 150, 2),
  ...crackTree(19, -190, -40, 2.35, 170, 3), ...crackTree(23, -120, -236, -2.5, 120, 2), ...crackTree(29, 40, 330, -.35, 130, 1),
  ...crackTree(31, 150, -230, -.2, 110, 2)
];
const CR_BODY = [
  ...crackTree(41, 10, 740, -1.75, 300, 3), ...crackTree(43, -10, 740, -2.6, 330, 3), ...crackTree(47, 10, 740, -.5, 340, 3),
  ...crackTree(53, 0, 750, 1.4, 320, 2), ...crackTree(59, 620, 250, .55, 270, 3), ...crackTree(61, -640, 260, 2.45, 300, 3),
  ...crackTree(67, 520, 470, 1.1, 240, 2), ...crackTree(71, -480, 500, 2.0, 260, 2), ...crackTree(73, -880, 700, 1.75, 330, 2),
  ...crackTree(79, 890, 720, 1.35, 330, 2)
];

function ogreEye(g, pts, k, P, big) {
  const p = shape(pts);
  if (k <= .01) { fill(g.x, p, '#12040a'); return; }
  fill(g.x, p, mix('#3a0505', '#ff3a08', k));
  const cx = pts.reduce((a, q) => a + q[0], 0) / pts.length, cy = pts.reduce((a, q) => a + q[1], 0) / pts.length;
  clipped(g.x, p, () => {
    glow(g.x, cx, cy, big * 1.1, '#fff2a8', k);
    fill(g.x, shape([[cx - 4, cy - big * .5, 1], [cx + 6, cy], [cx - 4, cy + big * .5, 1], [cx - 11, cy]]), rgba('#2a0000', .8 * k));
  });
  g.e.fillStyle = rgba('#ff4a10', k); g.e.fill(p);
  additive(g.e, () => { glow(g.e, cx, cy, big * 2.5 * k, '#ff2a08', .75 * k); glow(g.e, cx, cy, big * .72, '#ffd070', .75 * k); });
  stroke(g.x, p, '#ff8a2a', 2.5);
}

// bust, centred on the face. o: x,y,s,t,eye,mouth,glow,pal,wind
function drawColossus(g, o) {
  const P = OGRE_PAL[o.pal || 'night'], t = o.t || 0, eye = o.eye === undefined ? 1 : o.eye;
  const open = (o.mouth || 0) * 118, gl = o.glow === undefined ? .75 : o.glow;
  const pulse = gl * (.86 + .14 * Math.sin(t * 5.2));
  for (const c of [g.x, g.e]) { c.save(); c.translate(o.x, o.y); c.rotate(o.rot || 0); c.scale(o.s, o.s); }

  if (!o.noMane) mane(g, t, P, 1, o.wind || 0);

  // torso
  plate(g, sym([[0, 230], [330, 256], [730, 380], [800, 700], [660, 1000], [600, 1500], [0, 1500]]), P, { base: P.c, sw: 60, seed: 1 });
  both(g, [[650, 470], [950, 500], [1130, 780], [1210, 1500], [760, 1500], [700, 900], [610, 700]], P, { base: P.a, sw: 60 });
  both(g, [[690, 760], [1010, 700, 1], [1150, 880], [1060, 930, 1], [760, 900]], P, { base: P.b });
  both(g, [[34, 486], [200, 408], [420, 466], [470, 560], [350, 640], [190, 678], [46, 616]], P, { base: P.b, sw: 38 });
  both(g, [[30, 700], [170, 700], [300, 664], [286, 780], [170, 826], [40, 806]], P, {});
  both(g, [[36, 834], [166, 846], [264, 810], [248, 920], [150, 960], [40, 940]], P, {});
  both(g, [[336, 676], [520, 580], [600, 700], [520, 860], [330, 900], [304, 800]], P, { base: P.c });
  drawCracks(g.x, g.e, CR_BODY, 15, pulse);
  // pauldrons with spikes
  for (const side of [1, -1]) {
    const m = pts => side > 0 ? pts : mir(pts);
    plate(g, m([[520, 190], [585, 20], [668, -86, 1], [650, 60], [662, 196]]), P, { base: P.horn, rim: P.hornRim });
    plate(g, m([[690, 210], [800, 70], [940, -4, 1], [870, 130], [820, 262]]), P, { base: P.horn, rim: P.hornRim });
    plate(g, m([[820, 290], [950, 190], [1110, 170, 1], [990, 270], [900, 370]]), P, { base: P.horn, rim: P.hornRim });
    plate(g, m([[360, 390], [580, 308], [820, 346], [990, 480], [972, 668], [790, 556], [570, 510], [396, 528]]), P, { base: P.a, sw: 44, rw: 8 });
    plate(g, m([[262, 244], [432, 130], [648, 138], [834, 238], [896, 392], [760, 360], [600, 302], [432, 330], [300, 384]]), P, { base: P.b, sw: 46, rw: 9 });
    plate(g, m([[420, 205], [610, 176], [760, 262], [726, 300], [600, 248], [440, 268]]), P, { base: P.a, rw: 4 });
    for (let i = 0; i < 6; i++) {
      const u = i / 5, px = side * lerp(340, 810, u), py = 352 - Math.sin(u * Math.PI) * 78 + u * 26;
      const st = new Path2D(); st.arc(px, py, 15, 0, TAU);
      cel(g.x, st, { base: P.horn, rim: P.hornRim, rw: 4, shadow: P.shadow, sw: 8, line: P.line, lw: 3 });
    }
  }
  // glowing core
  const core = shape(sym([[0, 668], [40, 724], [28, 790], [0, 830]]));
  fill(g.x, core, mix('#52100a', '#ffb347', pulse));
  g.e.fillStyle = rgba('#ff6a18', pulse); g.e.fill(core);
  additive(g.e, () => glow(g.e, 0, 748, 230, '#ff4a10', .55 * pulse));
  stroke(g.x, core, P.line, 7);

  // neck + rope + beads
  plate(g, sym([[0, 210], [180, 220], [262, 300], [300, 420], [0, 466]]), P, { base: P.c });
  for (let i = -6; i <= 6; i++) {
    const u = i / 6, bx = u * 430, by = 640 - u * u * 235 + (i ? 0 : 14);
    const rr = i ? 37 - Math.abs(i) * 1.1 : 52;
    const b = new Path2D(); b.arc(bx, by, rr, 0, TAU);
    occlude(g, b);
    cel(g.x, b, { base: i % 2 ? '#35101b' : '#1d1630', shadow: P.shadow, sw: rr * .55, rim: P.rim, rw: 6, rim2: P.under, rw2: 4, line: P.line, lw: 4 });
    glow(g.x, bx + rr * .35, by - rr * .4, rr * .35, '#ffffff', .6);
  }
  rope(g, [[-690, 268], [-470, 422], [-240, 488], [0, 506], [240, 488], [470, 422], [690, 268]], 112, P, t);
  for (const [sx, sy, ph] of [[-430, 478, 0], [-200, 536, 1.7], [200, 536, 3.1], [430, 478, 4.6]]) shide(g, sx, sy, 1.04, t, ph, P, o.wind || 0);

  // horns
  for (const side of [1, -1]) {
    const m = pts => side > 0 ? pts : mir(pts);
    const horn = m([[188, -196], [304, -204], [428, -262], [524, -368], [562, -498], [538, -646, 1], [478, -520], [402, -420], [318, -340], [228, -290], [168, -258]]);
    const hp = plate(g, horn, P, { base: P.horn, rim: P.hornRim, rw: 12, sw: 40, seed: 91 });
    clipped(g.x, hp, () => {
      for (let i = 0; i < 9; i++) {
        const u = i / 9;
        const a = [lerp(210, 520, u) * side, lerp(-185, -560, Math.pow(u, 1.5))];
        const b = [lerp(150, 500, u) * side, lerp(-285, -590, u)];
        ink(g.x, [a, [(a[0] + b[0]) / 2 + 24 * side, (a[1] + b[1]) / 2 + 12], b], 10 - u * 5, P.line, .2, .3);
        ink(g.x, [[a[0], a[1] - 9], [(a[0] + b[0]) / 2 + 24 * side, (a[1] + b[1]) / 2 + 3], [b[0], b[1] - 9]], 3, rgba(P.hornRim, .42), .2, .3);
      }
    });
    plate(g, m([[92, -282], [122, -378], [166, -492, 1], [176, -392], [182, -266]]), P, { base: P.horn, rim: P.hornRim, rw: 8 });
    plate(g, m([[258, -98], [384, -148], [476, -262, 1], [408, -88], [280, -28]]), P, { base: P.horn, rim: P.hornRim });
    plate(g, m([[268, 16], [402, 8], [498, -70, 1], [428, 62], [270, 84]]), P, { base: P.horn, rim: P.hornRim });
  }

  // skull and mask
  plate(g, sym(HEAD_HALF), P, { base: P.a, sw: 52, rw: 10, seed: 7 });
  both(g, [[22, -314], [116, -292], [190, -230], [104, -204], [60, -262], [18, -280]], P, { base: P.b });
  both(g, [[196, -222], [244, -168], [262, -104], [212, -120], [168, -190]], P, { base: P.c });
  both(g, [[120, -8], [224, -50], [262, -8], [246, 56], [180, 88], [114, 62]], P, { base: P.b, sw: 28 });
  both(g, [[234, 66], [290, 74, 1], [236, 118], [214, 192], [168, 152], [196, 92]], P, { base: P.a });
  const skull = shape(sym(HEAD_HALF));
  g.x.save(); g.e.save(); g.x.clip(skull); g.e.clip(skull);
  drawCracks(g.x, g.e, CR_HEAD, 9, pulse);
  g.x.restore(); g.e.restore();

  // third eye
  plate(g, [[0, -292, 1], [42, -222], [0, -142, 1], [-42, -222]], P, { base: P.c, rw: 5 });
  ogreEye(g, [[0, -264, 1], [19, -219], [0, -170, 1], [-19, -219]], eye * (o.third === undefined ? 1 : o.third), P, 56);

  // eyes
  for (const side of [1, -1]) {
    const m = pts => side > 0 ? pts : mir(pts);
    const sock = shape(m([[34, -56, 1], [104, -112], [204, -130, 1], [226, -70], [176, -22], [92, -8]]));
    fill(g.x, sock, '#030007'); occlude(g, sock);
    ogreEye(g, m([[60, -54, 1], [112, -84], [196, -112, 1], [174, -64], [118, -38]]), eye, P, 62);
    plate(g, m([[6, -98, 1], [50, -152], [142, -190], [270, -200, 1], [250, -148], [204, -126], [194, -112, 1], [122, -102], [60, -62, 1], [16, -38, 1]]), P, { base: P.b, sw: 24, rw: 9, uw: 7 });
    ink(g.x, m([[34, -108], [100, -148], [180, -164], [244, -184]]), 7, P.line);
  }

  // mouth
  const mouth = shape(sym([[0, 132], [62, 144], [150, 124], [198, 106, 1], [178, 196 + open * .8], [112, 240 + open], [0, 256 + open * 1.1]]));
  fill(g.x, mouth, '#1c0205'); occlude(g, mouth);
  const heat = clamp(gl * .5 + (o.mouth || 0));
  clipped(g.x, mouth, () => {
    g.x.fillStyle = radial(g.x, 0, 236 + open * .7, 6, 170 + open, [[0, rgba('#fff0a8', heat)], [.3, rgba('#ff6a10', .9 * heat)], [1, 'rgba(60,0,0,0)']]);
    g.x.fillRect(-240, 80, 480, 520);
  });
  additive(g.e, () => glow(g.e, 0, 226 + open * .7, 90 + open * 1.2, '#ff5a10', .72 * heat));
  const tooth = (x, y, w, h) => {
    const tp = shape([[x - w / 2, y, 1], [x + w / 2, y, 1], [x + w * .1, y + h, 1]]);
    occlude(g, tp);
    cel(g.x, tp, { base: P.bone, shadow: P.boneSh, sw: w * .42, line: P.line, lw: 2.5 });
  };
  for (const s of [1, -1]) {
    tooth(s * 20, 140, 24, 32); tooth(s * 50, 143, 22, 28);
    tooth(s * 88, 138, 34, 78);
    tooth(s * 122, 130, 24, 34); tooth(s * 150, 122, 22, 28);
    tooth(s * 25, 250 + open * 1.08, 28, -34); tooth(s * 62, 242 + open, 24, -28);
  }
  both(g, [[0, 96], [62, 90], [134, 112], [202, 96, 1], [170, 148], [104, 136], [52, 156], [0, 140]], P, { base: P.b, sw: 14 });
  plate(g, sym([[0, 238 + open], [72, 232 + open], [150, 194 + open * .7], [202, 146 + open * .4, 1], [186, 252 + open * .8], [112, 322 + open], [0, 346 + open]]), P, { base: P.a, sw: 36 });
  for (const s of [1, -1]) {
    const m = pts => s > 0 ? pts : mir(pts);
    const tusk = shape(m([[118, 246 + open], [140, 170 + open * .6], [172, 112 + open * .4], [210, 60 + open * .3, 1], [200, 150 + open * .5], [176, 250 + open * .85]]));
    occlude(g, tusk);
    cel(g.x, tusk, { base: P.bone, shadow: P.boneSh, sw: 22, rim: '#ffffff', rw: 4, rim2: P.under, rw2: 5, line: P.line, lw: 4 });
  }
  plate(g, sym([[0, 300 + open], [58, 292 + open], [98, 318 + open], [62, 372 + open], [0, 392 + open]]), P, { base: P.b });
  // nose
  plate(g, sym([[0, -84], [24, -36], [36, 20], [76, 58], [46, 96], [0, 78]]), P, { base: P.b, sw: 20, rw: 7 });
  both(g, [[28, 62], [58, 62], [48, 82]], P, { base: P.c, rw: 2, uw: 2 });

  for (const c of [g.x, g.e]) c.restore();
}

// ---------- the giant fist, knuckles toward -y, forearm toward +y ----------
const CR_FIST = [
  ...crackTree(81, -226, -180, 1.7, 230, 3), ...crackTree(83, 4, -150, -1.5, 190, 2), ...crackTree(89, 226, -170, 1.4, 240, 2),
  ...crackTree(97, -330, 200, .9, 260, 3), ...crackTree(101, 120, 330, -2.6, 270, 2), ...crackTree(103, 360, 60, 1.9, 220, 2),
  ...crackTree(107, -120, 520, 1.75, 520, 3), ...crackTree(109, 200, 560, 1.35, 560, 3), ...crackTree(113, -300, 800, 1.85, 480, 2)
];
function drawFist(g, o) {
  const P = OGRE_PAL[o.pal || 'night'], t = o.t || 0, gl = o.glow === undefined ? .85 : o.glow;
  const pulse = gl * (.85 + .15 * Math.sin(t * 7));
  for (const c of [g.x, g.e]) { c.save(); c.translate(o.x, o.y); c.rotate(o.rot || 0); c.scale(o.s, o.s); }

  if (o.fire) aura(g, 0, 40, 520, 520, t, { up: [0, 1], len: 1.35 * o.fire, n: 40, cols: ['#8a0a12', '#ff3a14', '#ffc14a'], a: .62, solid: .5 });

  plate(g, [[-300, 380], [-352, 560], [-486, 940], [-560, 1900], [560, 1900], [486, 940], [352, 560], [300, 380]], P, { base: P.c, sw: 80, rw: 12, seed: 3 });
  for (let i = 0; i < 4; i++) {
    const y = 640 + i * 250, w = 396 + i * 38;
    plate(g, [[-w, y], [-w * .4, y + 36], [0, y + 4, 1], [w * .4, y + 36], [w, y], [w + 24, y + 168], [w * .4, y + 214], [0, y + 176, 1], [-w * .4, y + 214], [-w - 24, y + 168]], P, { base: i % 2 ? P.a : P.b, sw: 54, rw: 9 });
    for (const sx of [-1, 1]) plate(g, [[sx * (w - 6), y + 20], [sx * (w + 170), y + 190, 1], [sx * (w + 12), y + 140]], P, { base: P.horn, rim: P.hornRim });
  }
  plate(g, [[-424, -64], [-486, 120], [-396, 330], [-306, 436], [306, 436], [396, 322], [486, 100], [424, -84]], P, { base: P.a, sw: 60, rw: 12, seed: 5 });

  const lift = [14, -34, -22, 26];
  for (let i = 0; i < 4; i++) {
    const x = -446 + i * 224, d = lift[i];
    plate(g, [[x + 62, -352 + d], [x + 92, -428 + d], [x + 122, -500 + d, 1], [x + 138, -420 + d], [x + 160, -352 + d]], P, { base: P.horn, rim: P.hornRim, rw: 8 });
    plate(g, [[x + 4, -244 + d], [x + 18, -336 + d], [x + 108, -396 + d], [x + 198, -336 + d], [x + 212, -244 + d], [x + 108, -214 + d]], P, { base: P.b, sw: 34, rw: 11 });
    plate(g, [[x + 4, -240 + d], [x + 108, -212 + d], [x + 212, -240 + d], [x + 216, -54 + d], [x + 192, 26], [x + 108, 48], [x + 22, 26], [x - 2, -54 + d]], P, { base: P.a, sw: 40, rw: 9 });
    plate(g, [[x + 38, -176 + d], [x + 108, -156 + d], [x + 180, -178 + d], [x + 170, -76 + d], [x + 108, -48 + d], [x + 46, -76 + d]], P, { base: P.b, sw: 24, rw: 5 });
    plate(g, [[x + 12, 38], [x + 108, 62], [x + 204, 38], [x + 198, 128], [x + 108, 160], [x + 18, 128]], P, { base: P.b, sw: 28, rw: 7 });
    plate(g, [[x + 30, 140], [x + 108, 168], [x + 186, 140], [x + 172, 212], [x + 108, 238], [x + 44, 212]], P, { base: P.c, rw: 5 });
  }
  plate(g, [[472, 28], [494, 190], [392, 314], [206, 348], [-56, 318], [-204, 260, 1], [-196, 156], [-42, 120], [140, 144], [260, 100], [330, -12], [420, -34]], P, { base: P.a, sw: 52, rw: 12, seed: 8 });
  plate(g, [[300, 56], [422, 16], [470, 108], [412, 218], [302, 206], [250, 128]], P, { base: P.b, sw: 28 });
  plate(g, [[-188, 200], [-152, 166], [-52, 162], [-30, 222], [-86, 268], [-176, 252]], P, { base: P.horn, rim: P.hornRim });
  plate(g, [[0, 168], [150, 176], [230, 146], [228, 262], [120, 310], [4, 290]], P, { base: P.b, sw: 24 });
  drawCracks(g.x, g.e, CR_FIST, 14, pulse);

  rope(g, [[-420, 430], [-250, 508], [0, 540], [250, 508], [420, 430]], 128, P, t);
  const wind = o.wind === undefined ? 0 : o.wind;
  for (const [sx, sy, ph] of [[-240, 560, .4], [0, 590, 2.2], [240, 560, 4]]) shide(g, sx, sy, 1.25, t, ph, P, wind);

  for (const c of [g.x, g.e]) c.restore();
}
