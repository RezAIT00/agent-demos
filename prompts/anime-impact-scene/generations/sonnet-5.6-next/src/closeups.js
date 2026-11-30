// closeups.js : the insert shots (eye, clenching fist, knuckle on rock, scream, take-off)
'use strict';

// ---------------------------------------------------------------- THE EYE
const EYE_PAL = {
  night: { skinA: '#b98a92', skinB: '#6a4670', skinSh: '#4d2f5c', deep: '#2a1840', rim: '#bfe6ff', sclera: '#c9d4ee', scleraSh: '#69709e', iris0: '#020c18', iris1: '#08466a', iris2: '#19a8cc', iris3: '#a4fbff', lash: '#070716', brow: '#10122a', hair: '#0b0e22', hairRim: '#7fd0ff', line: '#1c0c26', lid: '#8c5c78' },
  blood: { skinA: '#ff9a78', skinB: '#8a1c2c', skinSh: '#5a0a22', deep: '#240210', rim: '#fff2c8', sclera: '#ffd8c4', scleraSh: '#a8384a', iris0: '#06121c', iris1: '#0a5a80', iris2: '#2ad8f0', iris3: '#e8ffff', lash: '#0c0004', brow: '#160006', hair: '#0e0004', hairRim: '#ffb050', line: '#240008', lid: '#b8404a' }
};
function drawEye(g, o) {
  const P = EYE_PAL[o.pal || 'night'], t = o.t || 0, open = o.open === undefined ? 1 : o.open, ig = o.ignite || 0;
  const x = g.x, e = g.e;
  const bg = lin(x, 200, 1060, 1760, 60, [[0, P.skinB], [.55, mix(P.skinA, P.skinB, .45)], [1, P.skinA]]);
  x.fillStyle = bg; x.fillRect(-200, -200, 2320, 1480);
  // nose bridge and socket shadows
  const nose = shape([[-200, -200, 1], [470, -200], [400, 220], [486, 540], [372, 760], [236, 930], [196, 1280, 1], [-200, 1280, 1]]);
  fill(x, nose, P.skinSh);
  fill(x, shape([[-200, -200, 1], [300, -200], [214, 300], [300, 600], [150, 860], [80, 1280, 1], [-200, 1280, 1]]), P.deep);
  ink(x, [[486, 470], [470, 600], [372, 770], [262, 880], [300, 940]], 12, rgba(P.line, .85), .35, .4);
  ink(x, [[540, 520], [508, 660], [420, 790]], 5, rgba(P.rim, .5), .4, .5);
  fill(x, shape([[380, 420], [640, 250], [1000, 160], [1440, 190], [1760, 330], [1520, 380], [1180, 300], [860, 330], [640, 470], [520, 640]]), rgba(P.skinSh, .66));
  // lids
  const base = px => lerp(652, 498, (px - 556) / 1012);
  const up = [[556, 652, 1], [690, 556], [868, 442], [1118, 396], [1368, 416], [1498, 458], [1568, 498, 1]]
    .map(([px, py, c]) => { const y = base(px) + (py - base(px)) * open; return c ? [px, y, 1] : [px, y]; });
  const lo = [[1448, 636], [1246, 738], [962, 764], [742, 728], [622, 682]]
    .map(([px, py]) => [px, base(px) + (py - base(px)) * (.8 + .2 * open)]);
  const opening = shape(up.concat(lo));
  // crease
  ink(x, up.map(([px, py]) => [px - 6, py - 108 - 20 * Math.sin((px - 556) / 1012 * Math.PI)]).slice(1, 6), 13, rgba(P.line, .88), .35, .35);
  ink(x, up.map(([px, py]) => [px + 4, py - 134]).slice(2, 6), 4, rgba(P.rim, .45), .4, .5);
  ink(x, [[700, 880], [940, 912], [1220, 868], [1420, 768]], 5, rgba(P.line, .5), .45, .45);
  ink(x, [[760, 930], [1000, 962], [1200, 936]], 3, rgba(P.line, .35), .5, .5);

  fill(x, opening, P.sclera);
  clipped(x, opening, () => {
    const band = shape(up.map(([px, py, c]) => c ? [px, py + 8, 1] : [px, py + 92]).concat([[1700, 100], [500, 100]]));
    fill(x, band, P.scleraSh);
    x.fillStyle = radial(x, 1060, 570, 150, 540, [[0, rgba(P.scleraSh, 0)], [1, rgba(P.scleraSh, .85)]]);
    x.fillRect(500, 300, 1120, 520);
    for (const [a, b] of [[[620, 662], [760, 640]], [[640, 690], [790, 672]], [[1500, 530], [1380, 556]], [[1470, 592], [1350, 580]]])
      ink(x, [a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - 12], b], 3, 'rgba(190,40,70,.45)', .1, .8);

    const dx = (o.dx || 0), cx = 1058 + dx, cy = 562, rx = 204, ry = 226;
    const iris = new Path2D(); iris.ellipse(cx, cy, rx, ry, 0, 0, TAU);
    fill(x, iris, lin(x, 0, cy - ry, 0, cy + ry, [[0, P.iris0], [.42, P.iris1], [.78, P.iris2], [1, P.iris3]]));
    clipped(x, iris, () => {
      x.fillStyle = radial(x, cx, cy + 205, 10, 190, [[0, rgba(P.iris3, .95)], [1, rgba(P.iris3, 0)]]);
      x.fillRect(cx - rx, cy, rx * 2, ry);
      const r = rng(61);
      for (let i = 0; i < 150; i++) {
        const a = i / 150 * TAU + r() * .05, r0 = .3 + r() * .24, r1 = .68 + r() * .31;
        const light = r() < .5 && Math.sin(a) > -.2;
        ink(x, [[cx + Math.cos(a) * rx * r0, cy + Math.sin(a) * ry * r0], [cx + Math.cos(a + .015) * rx * (r0 + r1) / 2, cy + Math.sin(a + .015) * ry * (r0 + r1) / 2], [cx + Math.cos(a) * rx * r1, cy + Math.sin(a) * ry * r1]],
          2 + r() * 5.5, light ? rgba(P.iris3, .22 + r() * .5) : rgba(P.iris0, .35 + r() * .45), .25, .55);
      }
      for (const [k, w, a] of [[.86, 5, .5], [.7, 2.5, .35], [.52, 3, .5]]) {
        x.strokeStyle = rgba(P.iris0, a); x.lineWidth = w; x.beginPath(); x.ellipse(cx, cy, rx * k, ry * k, 0, 0, TAU); x.stroke();
      }
      burst(x, cx, cy, { n: 54, r0: 80, r1: 104, ex: .35, color: rgba(P.iris3, .38 + .3 * ig), sy: 1.1, seed: 12 });
    });
    stroke(x, iris, P.iris0, 17);
    // pupil
    const prx = lerp(70, 27, ig), pry = lerp(102, 108, ig);
    const pup = new Path2D(); pup.ellipse(cx, cy, prx, pry, 0, 0, TAU);
    fill(x, pup, '#01030a');
    stroke(x, pup, rgba(P.iris2, .8), 4);

    // reflection of the colossus
    const ref = o.reflect === undefined ? 1 : o.reflect;
    if (ref > 0) {
      x.save(); x.translate(cx - 42, cy + 68); x.scale(.2, .2); x.globalAlpha = .9 * ref;
      for (const s of [1, -1]) {
        const m = pts => s > 0 ? pts : mir(pts);
        fill(x, shape(m([[188, -196], [428, -262], [562, -498], [538, -690, 1], [420, -430], [228, -290]])), '#07020a');
        fill(x, shape(m([[250, 150], [640, 190], [900, 480], [700, 620], [200, 480]])), '#07020a');
      }
      fill(x, shape(sym(HEAD_HALF)), '#07020a');
      for (const s of [1, -1]) { const m = pts => s > 0 ? pts : mir(pts); fill(x, shape(m([[60, -54, 1], [112, -96], [210, -124, 1], [174, -52], [110, -26]])), '#ff6a20'); }
      fill(x, shape([[0, -290, 1], [30, -220], [0, -146, 1], [-30, -220]]), '#ff6a20');
      stroke(x, shape(sym(HEAD_HALF)), rgba(P.iris3, .55), 9);
      x.restore();
      additive(e, () => { glow(e, cx - 18, cy + 56, 38, '#ff3a10', .75 * ref); glow(e, cx - 66, cy + 56, 38, '#ff3a10', .75 * ref); });
    }
    // awakening sigil
    if (ig > 0) {
      for (const c of [x, e]) {
        c.save(); c.translate(cx, cy); c.scale(1, ry / rx); c.rotate(t * 2.4);
        c.lineCap = 'butt';
        const R = lerp(60, 148, E.outExpo(clamp(ig * 1.2)));
        c.strokeStyle = rgba(c === e ? '#39e8ff' : '#effeff', ig * (c === e ? .9 : 1));
        for (let i = 0; i < 3; i++) { c.lineWidth = c === e ? 20 : 8; c.beginPath(); c.arc(0, 0, R, i * TAU / 3 + .16, (i + 1) * TAU / 3 - .16); c.stroke(); }
        c.rotate(-t * 4.1); c.lineWidth = c === e ? 8 : 3;
        c.beginPath(); c.arc(0, 0, R * .76, 0, TAU); c.setLineDash([24, 12, 5, 12]); c.stroke(); c.setLineDash([]);
        c.fillStyle = c.strokeStyle;
        for (let i = 0; i < 6; i++) { c.save(); c.rotate(i * TAU / 6); c.fill(poly([[0, -R - 40], [-11, -R - 9], [11, -R - 9]])); c.restore(); }
        c.restore();
      }
      additive(e, () => glow(e, cx, cy, 330, '#18c8ff', .55 * ig));
    }
    // shade cast by the upper lid
    x.fillStyle = lin(x, 0, 400, 0, 560, [[0, 'rgba(4,2,20,.82)'], [1, 'rgba(4,2,20,0)']]);
    x.fillRect(500, 300, 1120, 300);
    // catch lights
    const hl = (hx, hy, a, b, rot, al = 1) => {
      const p = new Path2D(); p.ellipse(hx + dx, hy, a, b, rot, 0, TAU);
      fill(x, p, rgba('#ffffff', al)); e.fillStyle = rgba('#dff6ff', .55 * al); e.fill(p);
    };
    hl(1148, 478, 52, 35, -.5); hl(1204, 536, 15, 12, 0); hl(942, 670, 19, 11, .5, .85); hl(988, 698, 7, 6, 0, .7);
    fill(x, poly([[905 + dx, 492], [948 + dx, 468], [962 + dx, 484], [920 + dx, 512]]), 'rgba(255,255,255,.5)');
  });
  // lower lid
  const lowLine = [[1566, 504]].concat(lo);
  brush(x, sample(lowLine), 13, rgba(P.lash, .96), .05, .6);
  ink(x, lowLine.map(([a, b]) => [a - 2, b + 22]).slice(0, 5), 5, rgba(P.rim, .5), .2, .4);
  for (let i = 0; i < 9; i++) {
    const s = sample(lowLine), k = s[4 + i * 4];
    ink(x, [k, [k[0] + 22 - i, k[1] + 19], [k[0] + 48 - i * 2, k[1] + 27]], 7 - i * .45, P.lash, .05, .9);
  }
  // upper lash line
  const top = up.slice().reverse().map(([px, py, c], i, a) => {
    const u = (px - 556) / 1012, th = 20 + 58 * smooth(0, .62, u);
    return [px + 4, py - th];
  });
  const lash = shape(up.map(q => [q[0], q[1] + 7, q[2] || 0]).concat([[1650, base(1650) - 66 * open - 18, 1], [1560, 470 - 20 * open], [1668, base(1560) - 150 * open, 1], [1500, 420 - 40 * open, 1], [1564, base(1500) - 196 * open, 1]], top.slice(1, -1), [[540, 640, 1]]));
  fill(x, lash, P.lash);
  e.fillStyle = '#000'; e.fill(lash);
  for (let i = 0; i < 12; i++) {
    const s = sample(up), k = s[18 + i * 5], len = 30 + i * 3;
    ink(x, [[k[0], k[1] - 20], [k[0] + len * .55, k[1] - 46 - i * 4], [k[0] + len * 1.5, k[1] - 56 - i * 5]], 15, P.lash, .02, .95);
  }
  // brow, drawn hair by hair over a solid core
  const bdrop = (o.brow || 0);
  const brow = shape([[446, 398 + bdrop * 1.4, 1], [640, 258 + bdrop], [940, 152 + bdrop * .6], [1300, 126], [1590, 170], [1790, 268, 1], [1560, 232], [1290, 214], [980, 238 + bdrop * .6], [720, 320 + bdrop], [520, 434 + bdrop * 1.4, 1]]);
  fill(x, brow, P.brow);
  const rb = rng(88);
  for (let i = 0; i < 120; i++) {
    const u = rb(), bx = lerp(470, 1740, u), by = lerp(400 + bdrop, 150, smooth(0, .55, u)) + smooth(.65, 1, u) * 90 + rb() * 56 - 14;
    const a = lerp(-.95, .22, u) + (rb() - .5) * .25, len = 40 + rb() * 74;
    ink(x, [[bx, by], [bx + Math.cos(a) * len * .5, by + Math.sin(a) * len * .5 - 5], [bx + Math.cos(a) * len, by + Math.sin(a) * len]], 5 + rb() * 6, rb() < .8 ? P.brow : rgba(P.hairRim, .42), .15, .85);
  }
  // scar through the brow
  ink(x, [[1330, 60], [1362, 150], [1396, 232], [1420, 330]], 17, mix(P.skinA, '#ffffff', .3), .3, .3);
  ink(x, [[1339, 66], [1371, 152], [1404, 232], [1427, 322]], 4, rgba('#8a2a40', .7), .3, .3);
  // cel highlight on the cheek, with a few dry-brush strain lines
  for (let i = 0; i < 5; i++) ink(x, [[1320 + i * 36, 902 + (i % 2) * 10], [1298 + i * 36, 934], [1270 + i * 36, 962]], 3.5, rgba(P.line, .32), .3, .6);
  fill(x, shape([[1920, 360], [1780, 620], [1690, 880], [1740, 1280], [2100, 1280], [2100, 360]]), rgba(P.rim, .2));
  ink(x, [[1918, 360], [1778, 620], [1690, 880], [1736, 1120]], 9, rgba(P.rim, .75), .3, .3);
  // a rain drop running down the cheek
  const dy = 812 + t * 62;
  const drop = shape([[1432, dy - 70, 1], [1450, dy - 22], [1456, dy + 6], [1436, dy + 22], [1416, dy + 6], [1420, dy - 24]]);
  ink(x, [[1500, 640], [1456, 700], [1448, dy - 100], [1432, dy - 64]], 8, rgba('#ffffff', .22), .5, .2);
  fill(x, drop, 'rgba(190,220,255,.42)');
  crescent(x, drop, 'rgba(20,6,40,.5)', -5, -9);
  stroke(x, drop, rgba('#e8f6ff', .85), 3);
  const gl = new Path2D(); gl.ellipse(1442, dy - 3, 5, 9, .3, 0, TAU); fill(x, gl, '#ffffff');
  // hair falling across the frame
  const wind = o.wind || 0;
  const strands = [
    [-80, 40, 300, 90, 470, 430, 130], [60, -60, 520, 40, 640, 300, 120], [330, -90, 640, 30, 880, 250, 76],
    [1960, -40, 1740, 150, 1750, 600, 170], [1700, -90, 1520, 80, 1590, 330, 84], [-90, 210, 130, 330, 190, 760, 150],
    [880, -120, 1150, -10, 1520, 66, 60], [2010, 180, 1850, 480, 1905, 910, 90], [140, -110, 260, 190, 330, 560, 60]
  ];
  strands.forEach(([ax, ay, bx, by, cx2, cy2, w], i) => {
    const sw = Math.sin(t * 2.6 + i * 1.9) * 24 + wind * (60 + i * 9);
    const sp = sample([[ax, ay], [bx + sw * .35, by], [cx2 + sw, cy2 + sw * .2]], false, 24);
    brush(x, sp, w, P.hair, .02, .86);
    brush(e, sp, w, '#000', .02, .86);
    brush(x, sp.map(([a, b]) => [a + w * .16, b - w * .06]), w * .1, rgba(P.hairRim, .72), .1, .75);
    brush(x, sp.map(([a, b]) => [a - w * .2, b + w * .04]), w * .05, rgba(P.hairRim, .3), .2, .7);
    brush(x, sample([[ax + 60, ay], [bx + sw * .5 + 55, by + 60], [cx2 + sw * 1.5 + 55, cy2 + 110]], false, 18), w * .1, P.hair, .02, .9);
  });
}

// ---------------------------------------------------------------- knuckles biting into living rock
const CR_BITE = [];
for (let i = 0; i < 13; i++) {
  const a = -1.5 + i * .25 + hs(i) * .1;
  CR_BITE.push({ d: i, tree: crackTree(300 + i * 7, 0, 0, a, 520 + hash(i * 3) * 620, 2) });
}
function drawBiteRock(g, o) {
  const P = OGRE_PAL[o.pal || 'blood'], cx = o.cx, cy = o.cy, grow = o.grow;
  // the curved face of one colossal knuckle fills the right of frame
  const face = shape([[cx + 190, -300], [cx + 30, 130], [cx + 6, cy - 150], [cx - 12, cy], [cx + 6, cy + 150], [cx + 52, 960], [cx + 240, 1400], [2300, 1400], [2300, -300]]);
  occlude(g, face);
  fill(g.x, face, P.a);
  clipped(g.x, face, () => {
    g.x.fillStyle = radial(g.x, cx, cy, 30, 760, [[0, rgba(P.rim, .85)], [.32, rgba(P.rim, .24)], [1, rgba(P.shadow, .9)]]);
    g.x.fillRect(0, 0, W, H);
    const r = rng(501);
    for (let i = 0; i < 210; i++) {
      const px = cx - 40 + r() * 1100, py = -100 + r() * 1300, rr = 8 + r() * r() * 66;
      const pts = move(rockPts(600 + i, rr, 6, .7), px, py);
      fill(g.x, poly(pts), r() < .55 ? rgba(P.shadow, .55) : rgba(P.rim, .1));
      if (r() < .4) ink(g.x, [pts[0], pts[1], pts[2]], 3 + r() * 3, rgba(P.line, .8), .2, .4);
    }
    for (const [a, b] of [[190, 250], [470, 560], [-90, 880]]) {
      ink(g.x, [[cx + 30, b - 40], [cx + 380, a + 60], [cx + 1100, a - 40]], 20, P.line, .05, .3);
      ink(g.x, [[cx + 34, b - 18], [cx + 384, a + 82], [cx + 1100, a - 18]], 7, rgba(P.rim, .6), .1, .4);
    }
  });
  crescent(g.x, face, o.edge || rgba('#fff2d0', .95), 11, 0);
  crescent(g.x, face, rgba(P.rim, .8), 30, 0);
  stroke(g.x, face, P.line, 6);
  // fractures spreading out from the dent
  g.x.save(); g.e.save(); g.x.clip(face); g.e.clip(face);
  for (const c of CR_BITE) {
    const k = clamp(grow * 1.5 - c.d * .035);
    if (k <= 0) continue;
    const cracks = c.tree.map(cr => ({ w: cr.w, pts: cr.pts.slice(0, Math.max(2, Math.ceil(cr.pts.length * k))).map(([px, py]) => [px * lerp(.5, 1, k) + cx, py * lerp(.5, 1, k) + cy]) }));
    drawCracks(g.x, g.e, cracks, 30 * (o.wm || 1), 1, o.crackPal || ['#ff8a10', '#ffe060', '#ffffff']);
  }
  g.x.restore(); g.e.restore();
}
// the hero's striking fist seen from the side at close range; knuckles end at (cx,cy)
function drawBiteHand(g, o) {
  const P = HERO_PAL[o.pal || 'blood'], t = o.t || 0, cx = o.cx, cy = o.cy;
  const st = { L: [.97, -.24], rim: o.rim || P.rim, rw: 12 };
  const skin = (base, sw = 60) => ({ base, shadow: P.skinSh, sw, rim: st.rim, rw: st.rw, rim2: P.rim2, rw2: 6, line: P.line, lw: 6.5, light: st.L });
  const cloth = (sw = 46) => ({ base: P.wrap, shadow: P.wrapSh, sw, rim: st.rim, rw: 9, rim2: P.rim2, rw2: 5, line: P.line, lw: 5.5, light: st.L });
  const T = pts => move(pts, cx, cy, o.s || 1);
  // forearm
  const fore = shape(T([[-420, -150], [-620, -150], [-900, -60], [-1300, 40], [-1300, 560], [-880, 380], [-600, 250], [-420, 170]]));
  part(g, fore, skin(P.skin, 90));
  const sleeve = shape(T([[-446, -158, 1], [-700, -128], [-1000, -20], [-1300, 60, 1], [-1300, 540, 1], [-940, 396], [-660, 284], [-470, 196, 1]]));
  part(g, sleeve, cloth(100));
  clipped(g.x, sleeve, () => {
    for (let i = 0; i < 12; i++) {
      const x = -470 - i * 76, lean = (i % 2 ? 60 : -40);
      ink(g.x, T([[x - lean, -250], [x + 24, 90], [x + lean, 470]]), 11, P.line, .05, .05);
      ink(g.x, T([[x - lean - 24, -250], [x, 90], [x + lean - 24, 470]]), 17, rgba(P.wrapSh, .85), .1, .1);
    }
  });
  // hand
  const hand = shape(T([[-452, -168], [-300, -214], [-160, -236], [-58, -214], [-12, -150, 1], [-34, -112, 1], [0, -70, 1], [-2, -18], [-30, 4, 1], [4, 36, 1], [-4, 98], [-42, 116, 1], [-18, 150, 1], [-46, 204], [-150, 224], [-300, 210], [-460, 196]]));
  part(g, hand, skin(P.skin, 80));
  for (const [a, b, c] of [[[-190, -122], [-96, -116], [-30, -112]], [[-200, -4], [-100, 0], [-26, 4]], [[-196, 110], [-100, 112], [-40, 116]]]) {
    ink(g.x, T([a, b, c]), 12, P.line, .35, .05);
    ink(g.x, T([[a[0] + 20, a[1] + 16], [b[0], b[1] + 18], [c[0] - 6, c[1] + 12]]), 7, rgba(P.skinSh, .9), .3, .2);
  }
  for (const y of [-186, -66, 56, 164]) ink(g.x, T([[-96, y - 18], [-62, y - 4], [-52, y + 28]]), 5, rgba(P.line, .7), .3, .5);
  const wrap = shape(T([[-460, -172, 1], [-330, -212], [-214, -232, 1], [-188, -100], [-216, 40], [-196, 214, 1], [-320, 214], [-470, 200, 1], [-428, 20]]));
  part(g, wrap, cloth(60));
  clipped(g.x, wrap, () => {
    for (let i = 0; i < 5; i++) {
      ink(g.x, T([[-440 + i * 58, -250], [-392 + i * 52, -10], [-444 + i * 60, 246]]), 9, P.line, .05, .05);
      ink(g.x, T([[-418 + i * 58, -250], [-372 + i * 52, -10], [-422 + i * 60, 246]]), 14, rgba(P.wrapSh, .75), .1, .1);
    }
  });
  stroke(g.x, wrap, P.line, 5.5);
  const open = o.open || 0;
  for (const k of [g.x, g.e]) {
    const [bx0, by0] = T([[-340, 130]])[0];
    k.save(); k.translate(bx0 + open * 30, by0 + open * 64); k.rotate(open * .62); k.translate(-bx0, -by0);
  }
  const thumb = shape(T([[-330, 70], [-232, 34], [-120, 62], [-72, 104], [-64, 160], [-130, 190], [-232, 168], [-330, 176], [-356, 124]]));
  part(g, thumb, skin(P.skin, 44));
  ink(g.x, T([[-128, 92], [-96, 118], [-98, 156]]), 6, rgba(P.line, .75), .2, .4);
  for (const k of [g.x, g.e]) k.restore();
  // veins under strain
  ink(g.x, T([[-420, -60], [-366, -84], [-344, -128], [-292, -146]]), 7, rgba(P.skinSh, .9), .3, .6);
  // torn bandage whipping back
  const flap = { base: P.wrap, shadow: P.wrapSh, hi: '#fff0dc', line: P.line, lw: 4.5, rim: st.rim };
  for (const [px, py, ang, len, wd, sd] of [[-430, -150, 3.5, 760, 90, 4], [-520, 196, 2.78, 620, 66, 9], [-640, -128, 3.36, 520, 48, 15], [-300, -214, 3.78, 440, 40, 21]]) {
    const at = T([[px, py]])[0];
    const sp = ribbonPts(at[0], at[1], ang, len, t, { wave: .5, freq: 10, speed: 21, seed: sd, phase: sd });
    ribbon(g.x, sp, wd, wd * .6, flap, t, sd);
    brush(g.e, sp, wd * .9, '#000', .02, .2);
  }
}

// ---------------------------------------------------------------- profile, screaming into the blow
function drawProfile(g, o) {
  const P = HERO_PAL[o.pal || 'blood'], t = o.t || 0, m = o.mouth === undefined ? 1 : o.mouth;
  const st = { L: [.96, -.28], rim: o.rim || '#fff4d4' };
  const x = g.x;
  const step = Math.floor(t * 12);
  const jt = (pts, a, seed) => pts.map((q, i) => q[2] ? [q[0] + hs(i * 7 + step * 3 + seed) * a, q[1] + hs(i * 11 + step * 5 + seed) * a, 1] : q);
  const sty = (base, shadow, sw, rw = 15) => ({ base, shadow, sw, rim: st.rim, rw, rim2: P.rim2, rw2: 9, line: P.line, lw: 7, light: st.L });
  // rear mass of hair
  part(g, shape(jt([[1010, 190], [940, 40, 1], [830, 130], [640, -70, 1], [590, 120], [300, -20, 1], [420, 190], [40, 110, 1], [330, 310], [-120, 360, 1], [300, 450], [-90, 640, 1], [350, 590], [90, 860, 1], [430, 740], [300, 1010, 1], [560, 820], [590, 960, 1], [720, 760], [900, 460]], 17, 5)),
    { ...sty(P.hair, '#000000', 60), rim2: P.hairHi, rw2: 22 });
  // neck
  const neck = shape([[720, 640], [880, 860], [1010, 940], [986, 1040], [1030, 1250], [560, 1250], [640, 900]]);
  part(g, neck, sty(mix(P.skin, P.skinSh, .45), P.skinSh, 90));
  ink(x, [[800, 800], [900, 940], [962, 1130]], 12, rgba(P.line, .75), .2, .5);
  ink(x, [[750, 830], [800, 990], [816, 1130]], 8, rgba(P.line, .6), .2, .6);
  // face
  const jaw = (m - 1) * -58;
  const face = shape([[760, 190], [948, 160], [1066, 244], [1124, 356], [1136, 402], [1110, 436], [1152, 500], [1232, 566, 1], [1162, 590, 1], [1156, 616], [1184, 648, 1], [1138, 668, 1], [1018, 702, 1], [1096, 796 - jaw, 1], [1136, 818 - jaw, 1], [1108, 850 - jaw], [1122, 898 - jaw], [1076, 946 - jaw], [924, 928 - jaw * .6], [796, 842], [716, 690], [662, 450]]);
  part(g, face, sty(P.skin, P.skinSh, 100, 18));
  clipped(x, face, () => {
    fill(x, shape([[640, 150], [1000, 230], [1040, 350], [984, 430], [1000, 520], [920, 596], [962, 700], [900, 800], [1000, 960], [600, 1000]]), rgba(P.skinSh, .93));
    fill(x, shape([[980, 366], [1060, 388], [1146, 408], [1116, 436], [1126, 468], [1046, 440], [984, 436]]), rgba(P.skinSh, .75));
    for (let i = 0; i < 3; i++) ink(x, [[1002 + i * 10, 496 + i * 22], [1050 + i * 8, 502 + i * 20], [1092 + i * 4, 494 + i * 20]], 4, rgba(P.line, .55), .3, .7);
    ink(x, [[1140, 548], [1120, 570], [1132, 590]], 6, P.line, .2, .4);
    ink(x, [[1066, 590], [1012, 650], [1006, 696]], 7, rgba(P.line, .75), .5, .2);
    ink(x, [[866, 760], [960, 880 - jaw * .6], [1072, 924 - jaw]], 6, rgba(P.line, .5), .3, .6);
  });
  // mouth
  const mouth = shape([[1184, 648, 1], [1138, 668, 1], [1018, 702, 1], [1096, 796 - jaw, 1], [1136, 818 - jaw, 1], [1160, 760 - jaw * .6], [1168, 690]]);
  fill(x, mouth, '#2a030c'); occlude(g, mouth);
  clipped(x, mouth, () => {
    fill(x, shape([[1050, 790 - jaw], [1110, 744 - jaw], [1200, 756 - jaw], [1170, 860 - jaw], [1070, 850 - jaw]]), '#8a2032');
    const tu = shape([[1200, 630, 1], [1196, 676, 1], [1126, 694], [1060, 712], [1028, 704, 1], [1100, 660, 1]]);
    cel(x, tu, { base: '#fff2e6', shadow: '#c88a8a', sw: 16, line: P.line, lw: 4, light: st.L });
    const tl = shape([[1180, 786 - jaw, 1], [1128, 776 - jaw], [1066, 748 - jaw * .8], [1038, 728 - jaw * .4, 1], [1084, 800 - jaw, 1], [1160, 830 - jaw, 1]]);
    cel(x, tl, { base: '#f4ddd4', shadow: '#b4707a', sw: 14, line: P.line, lw: 4, light: st.L });
    for (const px of [1158, 1128, 1098, 1070]) {
      ink(x, [[px, 664 + (1158 - px) * .3], [px - 3, 678 + (1158 - px) * .3], [px - 4, 692 + (1158 - px) * .28]], 3, rgba(P.line, .55), .1, .3);
    }
    fill(x, poly([[1170, 676], [1156, 716], [1138, 686]]), '#fff2e6');
  });
  stroke(x, mouth, P.line, 6);
  ink(x, [[1018, 702], [990, 712], [972, 736]], 8, P.line, .05, .8);
  // eye
  const eye = shape([[1006, 458, 1], [1048, 436], [1096, 432], [1126, 446, 1], [1108, 470], [1062, 482], [1030, 476]]);
  fill(x, eye, '#fff6f0'); occlude(g, eye);
  clipped(x, eye, () => {
    const iris = new Path2D(); iris.ellipse(1096, 454, 20, 29, .1, 0, TAU);
    fill(x, iris, lin(x, 0, 425, 0, 482, [[0, '#042c44'], [1, P.eye]]));
    stroke(x, iris, '#041420', 5);
    const pu = new Path2D(); pu.ellipse(1099, 454, 5, 15, .1, 0, TAU); fill(x, pu, '#02060c');
    const h = new Path2D(); h.arc(1105, 442, 5.5, 0, TAU); fill(x, h, '#ffffff');
    g.e.fillStyle = rgba('#40e8ff', .85); g.e.fill(iris);
  });
  additive(g.e, () => glow(g.e, 1098, 454, 110, '#20d8ff', .6));
  ink(x, [[990, 468], [1032, 430], [1092, 422], [1140, 442]], 17, P.line, .12, .25);
  ink(x, [[1024, 482], [1066, 490], [1112, 474]], 6, P.line, .2, .5);
  const brow = shape([[958, 372, 1], [1050, 372], [1120, 396], [1152, 428, 1], [1090, 418], [1020, 402], [966, 394, 1]]);
  fill(x, brow, P.brow || P.hair); stroke(x, brow, P.line, 4);
  ink(x, [[1122, 368], [1146, 388], [1154, 414]], 6, rgba(P.line, .8), .2, .4);
  ink(x, [[1104, 352], [1134, 366]], 5, rgba(P.line, .6), .3, .4);
  // ear
  const ear = shape([[758, 506], [806, 488], [830, 526], [818, 590], [786, 636], [758, 616], [736, 548]]);
  part(g, ear, sty(P.skin, P.skinSh, 28, 8));
  ink(x, [[766, 524], [800, 520], [806, 560], [784, 590], [770, 572]], 6, P.line, .15, .4);
  // fringe torn backward by the pressure
  const fr = jt([[880, 148], [1040, 160], [1130, 250], [1190, 340, 1], [1092, 294], [1104, 420, 1], [1030, 300], [962, 446, 1], [942, 312], [812, 450, 1], [850, 316], [690, 520, 1], [730, 360], [600, 490, 1], [640, 300], [500, 360, 1], [650, 190], [760, 120]], 15, 40);
  part(g, shape(fr), { ...sty(P.hair, '#000000', 40, 12), rim2: P.hairHi, rw2: 18 });
  part(g, shape(jt([[780, 190], [850, 60, 1], [900, 130], [1050, 40, 1], [1020, 130], [1180, 140, 1], [1080, 196], [1196, 262, 1], [1030, 218], [900, 190]], 15, 90)), sty(P.hair, '#000000', 30, 11));
  for (const a of [[[1040, 190], [920, 220], [760, 370]], [[1090, 230], [1060, 300], [990, 390]], [[860, 140], [640, 150], [380, 240]], [[800, 230], [600, 300], [330, 420]], [[760, 330], [520, 470], [280, 520]], [[700, 440], [520, 600], [300, 730]], [[920, 120], [760, 60], [660, -10]]]) {
    ink(x, a, 11, P.hairHi, .15, .75);
  }
  // collar and scarf
  part(g, shape([[560, 1020], [700, 940], [900, 996], [1060, 940], [1120, 1260], [480, 1260]]), sty(P.jacket, P.jacketSh, 60));
  const sc = { base: P.scarf, shadow: P.scarfSh, hi: P.scarfHi, line: P.line, lw: 6, rim: '#ffe2c8' };
  for (const [ax, ay, ang, len, w0, sd] of [[700, 960, 3.52, 1000, 190, 3], [720, 1040, 3.0, 900, 150, 7]]) {
    const sp = ribbonPts(ax, ay, ang, len, t, { wave: .45, freq: 8, speed: 18, seed: sd, phase: sd });
    ribbon(x, sp, w0, w0 * .7, sc, t, sd);
    brush(g.e, sp, w0 * .8, '#000', .02, .2);
  }
  part(g, shape([[600, 900], [760, 884], [900, 960], [1080, 906], [1104, 1000], [970, 1066], [760, 1046], [590, 990]]), sty(P.scarf, P.scarfSh, 60));
  ink(x, [[610, 936], [780, 940], [920, 1008], [1094, 950]], 12, P.scarfSh, .05, .2);
  ink(x, [[650, 984], [780, 996], [900, 1040]], 9, P.scarfSh, .1, .6);
  // beads of sweat and rain flung backwards
  const r = rng(66);
  for (let i = 0; i < 26; i++) {
    const ph = (r() + t * (1.1 + r())) % 1;
    const px = 1180 - ph * 1000 - r() * 120, py = 220 + r() * 560 - ph * 130 * r(), s = 2.5 + r() * r() * 9;
    const d = shape([[px + s, py], [px, py - s * .75], [px - s * 3.4, py - s * .2, 1], [px, py + s * .75]]);
    fill(x, d, 'rgba(255,226,214,.52)'); stroke(x, d, rgba(P.line, .6), 1.5);
  }
}

// ---------------------------------------------------------------- take-off: the roof cannot hold
const CR_ROOF = [];
for (let i = 0; i < 16; i++) CR_ROOF.push(...crackTree(900 + i * 5, 0, 0, i / 16 * TAU + hs(i) * .2, 460 + hash(i * 9) * 640, 2));
function drawLaunch(g, o) {
  const x = g.x, t = o.t, go = o.go, P = HERO_PAL.night;
  const C = CITY_PAL.night[2], rimC = CITY_PAL.night[1].rim;
  const gx = 900, gy = 842, after = Math.max(0, t - go), launched = t >= go;
  const roof = poly([[-300, 676], [380, 650], [760, 668], [1300, 640], [2220, 690], [2220, 1380], [-300, 1380]]);
  occlude(g, roof);
  fill(x, roof, lin(x, 0, 640, 0, 1100, [[0, '#2a437a'], [.35, '#152445'], [1, '#050914']]));
  crescent(x, roof, rimC, 0, 7);
  clipped(x, roof, () => {
    x.strokeStyle = '#070d1f'; x.lineWidth = 5;
    for (let i = -8; i <= 8; i++) { x.beginPath(); x.moveTo(960 + i * 150, 640); x.lineTo(960 + i * 560, 1120); x.stroke(); }
    for (const y of [690, 752, 842, 976]) { x.beginPath(); x.moveTo(-100, y); x.lineTo(2020, y + 8); x.stroke(); }
    const r = rng(44);
    for (let i = 0; i < 280; i++) {
      const py = 650 + Math.pow(r(), 1.4) * 460, px = r() * W, s = 2 + (py - 640) * .03 * r();
      fill(x, poly(move(rockPts(i, s, 5, .4), px, py)), r() < .5 ? '#050a18' : 'rgba(120,170,230,.2)');
    }
    // the wet roof reflects the energy
    glow(x, gx, gy + 30, 600, '#30c8ff', .28 + (launched ? .45 * Math.exp(-after * 3) : .2 * inv(0, go, t)), .34);
  });
  // fractures
  const grow = launched ? clamp(.35 + E.outExpo(clamp(after * 2.6))) : inv(go * .35, go, t) * .34;
  if (grow > 0) {
    const cr = CR_ROOF.map(c => ({ w: c.w, pts: c.pts.slice(0, Math.max(2, Math.ceil(c.pts.length * clamp(grow)))).map(([a, b]) => [gx + a * Math.min(1.2, grow + .12), gy + b * .3 * Math.min(1.2, grow + .12)]) }));
    x.save(); g.e.save(); x.clip(roof); g.e.clip(roof);
    drawCracks(x, g.e, cr, 17, launched ? 1 : .75, ['#168ad8', '#5fe0ff', '#efffff']);
    x.restore(); g.e.restore();
  }
  if (!launched) {
    // pebbles lifting as the energy builds
    const r = rng(8), k = inv(0, go, t);
    for (let i = 0; i < 38; i++) {
      const bx = gx + (r() - .5) * 900, by = gy + (r() - .5) * 130, delay = r() * .6;
      const lift = Math.max(0, k - delay) * (120 + r() * 360);
      rock(x, bx + Math.sin(t * 9 + i) * 3, by - lift, 4 + r() * r() * 24, i + t * (r() - .5) * 4, i + 40, { base: C.fill, lit: '#3a5a96', dark: '#03050c', rim: '#8fe6ff' });
    }
  }
  // the boot: pressing down, then gone
  const press = launched ? 0 : E.in2(inv(go - .22, go, t)) * 20;
  const by = launched ? gy - 70 - E.out(clamp(after * 7)) * 1500 : gy - 78 + press;
  const bx = gx - 80 + (launched ? after * 900 : 0);
  if (by > -600) {
    const st = { L: [.45, -.89], rim: '#a8ecff', rim2: 'rgba(60,90,220,.6)', rw: 9 };
    const fl = Math.sin(t * 17) * (launched ? 26 : 5 + 12 * inv(0, go, t));
    // ankle first, so the hem hangs over it
    wraps(g, [bx - 18, by - 300], [bx - 2, by - 36], 176, 150, P, { ...st, rw: 8 }, 0, 1, 33);
    const leg = shape([[bx - 150, by - 1000], [bx - 235, by - 700], [bx - 262, by - 470], [bx - 232, by - 322], [bx - 268 - fl, by - 196, 1],
      [bx - 168, by - 238, 1], [bx - 126 - fl * .5, by - 160, 1], [bx - 56, by - 226, 1], [bx + 8 + fl * .4, by - 166, 1], [bx + 66, by - 232, 1],
      [bx + 152 + fl, by - 186, 1], [bx + 190, by - 250], [bx + 148, by - 360], [bx + 196, by - 520], [bx + 176, by - 720], [bx + 128, by - 1000]]);
    part(g, leg, { base: P.pants, shadow: '#04050c', sw: 120, rim: st.rim, rw: 10, rim2: st.rim2, line: P.line, lw: 6, light: st.L });
    clipped(x, leg, () => {
      fill(x, shape([[bx - 40, by - 1000], [bx + 30, by - 640], [bx - 10, by - 420], [bx + 44, by - 180], [bx - 70, by - 150], [bx - 96, by - 440], [bx - 120, by - 760]].map(q => [q[0], q[1]])), '#0a0d1e');
      for (const a of [[[-60, -940], [-150, -640], [-176, -420], [-218, -220]], [[30, -820], [-20, -560], [-80, -400], [-112, -190]], [[90, -900], [118, -600], [70, -400], [64, -214]], [[-180, -700], [-96, -520], [-30, -470]], [[176, -520], [96, -430], [42, -300], [10, -190]], [[130, -330], [150, -270], [156, -196]]])
        ink(x, a.map(([p, q]) => [bx + p, by + q]), 13, '#02030a', .08, .5);
      for (const a of [[[-88, -930], [-176, -640], [-204, -420], [-244, -230]], [[112, -880], [142, -600], [96, -410], [92, -220]]])
        ink(x, a.map(([p, q]) => [bx + p, by + q]), 5, 'rgba(110,170,240,.5)', .25, .5);
    });
    wraps(g, [bx - 22, by - 190], [bx - 4, by - 36], 190, 156, P, { ...st, rw: 8 }, 0, 1, 33);
    drawBoot(g, [bx, by], [bx + 200, by + 8], 3.1, P, { ...st, rw: 13 });
    if (!launched) glow(g.e, gx, gy - 6, 330, '#30d8ff', .3 + .45 * inv(0, go, t), .22);
    if (launched && after < .25) {
      for (let i = 0; i < 9; i++) ink(x, [[bx - 150 + i * 42, by + 40], [gx - 190 + i * 46, gy - 140], [gx - 200 + i * 48, gy]], 16 - Math.abs(i - 4) * 2, i % 2 ? '#d8fbff' : '#35cdf4', .4, .15);
    }
  }
  if (launched) {
    // slabs heaving up
    const r = rng(77);
    for (let i = 0; i < 15; i++) {
      const a = i / 15 * TAU + r() * .3, d = 150 + r() * 430;
      const px = gx + Math.cos(a) * (d + after * 160 * r()), py0 = gy + Math.sin(a) * d * .28;
      const up = E.out(clamp(after * 2.2)) * (70 + r() * 230) * (1 - d / 760) + after * 34;
      const s = 50 + r() * 92;
      rock(x, px, py0 - up, s, (r() - .5) * 1.4 + after * (r() - .5) * 1.1, 130 + i, { base: C.fill, lit: '#2c4678', dark: '#02040a', rim: '#9fefff' });
    }
    debris(g, { x: gx, y: gy, n: 150, t: after, speed: 1900, drag: 2.4, grav: 900, ang: -Math.PI / 2, spread: 2.8, min: 3, max: 28, seed: 91, col: { base: '#101c3a', lit: '#3a5a96', dark: '#03050c', rim: '#9fefff' } });
    const dk = E.outExpo(clamp(after * 1.7));
    const dc = { dark: '#16233f', mid: '#2e4570', lit: '#7fa6d4' };
    for (const s of [-1, 1]) dustWall(g, { x: gx + s * (180 + 640 * dk), y: gy + 90, w: 130 + 260 * dk, h: 140 * dk, r: 40 + 78 * dk, n: 30, t, col: dc, lx: -s * .3, seed: 60 + s });
    const pw = 260 * Math.exp(-after * 2.4) + 18;
    additive(g.e, () => {
      g.e.fillStyle = lin(g.e, gx - pw, 0, gx + pw, 0, [[0, 'rgba(20,150,255,0)'], [.5, `rgba(150,240,255,${.95 * Math.exp(-after * 1.8)})`], [1, 'rgba(20,150,255,0)']]);
      g.e.fillRect(gx - pw, -100, pw * 2, gy + 100);
    });
    const R = E.outExpo(clamp(after * 1.5)) * 1500;
    for (const c of [x, g.e]) {
      c.strokeStyle = rgba('#bff4ff', .85 * Math.exp(-after * 2.6)); c.lineWidth = 26 * Math.exp(-after * 1.6) + 3;
      c.beginPath(); c.ellipse(gx, gy, R, R * .24, 0, 0, TAU); c.stroke();
    }
  }
}
