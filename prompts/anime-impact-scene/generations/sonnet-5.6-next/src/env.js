// env.js : the ruined city, the broken tower, rooftops
'use strict';

const CITY_PAL = {
  night: [
    { fill: '#27447a', side: '#1d3462', rim: '#6f9fd6', win: '#bfe3ff', line: '#1b2f59', haze: '#4b77ab' },
    { fill: '#142447', side: '#0d1934', rim: '#4c7cb8', win: '#ffd79a', line: '#0a1229', haze: '#274372' },
    { fill: '#080d1f', side: '#040713', rim: '#33588f', win: '#ffbe72', line: '#02040b', haze: '#101c3a' }
  ],
  blood: [
    { fill: '#6e0a14', side: '#52060f', rim: '#ff8a4a', win: '#ffd9a0', line: '#3a020a', haze: '#c4261c' },
    { fill: '#33030c', side: '#240208', rim: '#ff5a2a', win: '#ffb061', line: '#150004', haze: '#6e0a14' },
    { fill: '#0c0003', side: '#050001', rim: '#d8301a', win: '#ff8a3d', line: '#000000', haze: '#1c0206' }
  ],
  dawn: [
    { fill: '#8d5a86', side: '#744873', rim: '#ffd9a0', win: '#fff0c8', line: '#5a3660', haze: '#e08a7a' },
    { fill: '#4a2e57', side: '#392245', rim: '#ffb877', win: '#ffe2a8', line: '#2a1735', haze: '#8d5278' },
    { fill: '#1c1029', side: '#12091c', rim: '#f2955f', win: '#ffc980', line: '#08030f', haze: '#2f1c3d' }
  ]
};

function makeBuilding(r, x, baseY, w, h, depth) {
  const top = [];
  const broken = r() < .62;
  if (broken) {
    const n = 4 + Math.floor(r() * 5);
    const tilt = (r() - .5) * h * .32;
    for (let i = 0; i <= n; i++) {
      const u = i / n;
      top.push([x + w * u, baseY - h + tilt * (u - .5) + (i && i < n ? (r() - .5) * h * .17 : 0)]);
    }
  } else {
    top.push([x, baseY - h], [x + w * .3, baseY - h], [x + w * .3, baseY - h - 14 - r() * 22],
      [x + w * .68, baseY - h - 14 - r() * 12], [x + w * .68, baseY - h], [x + w, baseY - h]);
  }
  return { x, baseY, w, h, top, broken, lean: r() < .14 ? (r() - .5) * .17 : 0, seed: Math.floor(r() * 1e6), depth };
}
function buildingPath(b) {
  return poly([[b.x, b.baseY + 60], ...b.top, [b.x + b.w, b.baseY + 60]]);
}
function drawBuilding(ctx, b, pal, lightDir = 1) {
  const r = rng(b.seed);
  ctx.save();
  ctx.translate(b.x + b.w / 2, b.baseY); ctx.rotate(b.lean); ctx.translate(-b.x - b.w / 2, -b.baseY);
  const p = buildingPath(b);
  const topY = Math.min(...b.top.map(q => q[1]));
  fill(ctx, p, pal.fill);
  clipped(ctx, p, () => {
    // side face
    ctx.fillStyle = pal.side;
    const sw = b.w * (.24 + r() * .2);
    ctx.fillRect(lightDir > 0 ? b.x : b.x + b.w - sw, topY - 40, sw, b.baseY - topY + 140);
    // floors and windows
    const fh = Math.max(9, 26 - b.depth * -4 - (2 - b.depth) * 6);
    const cw = fh * (.62 + r() * .5);
    ctx.strokeStyle = pal.line; ctx.lineWidth = 1;
    for (let y = topY + fh * .6; y < b.baseY + 40; y += fh) {
      ctx.beginPath(); ctx.moveTo(b.x - 4, y); ctx.lineTo(b.x + b.w + 4, y); ctx.stroke();
      for (let xx = b.x + 5; xx < b.x + b.w - 5; xx += cw) {
        const q = r();
        if (q < .019) { ctx.fillStyle = rgba(pal.win, .85); ctx.fillRect(xx, y + 3, cw * .58, fh * .55); }
        else if (q < .55) { ctx.fillStyle = pal.line; ctx.fillRect(xx, y + 3, cw * .58, fh * .55); }
        else if (q < .6) { ctx.fillStyle = rgba(pal.rim, .32); ctx.fillRect(xx, y + 3, cw * .58, 2); }
      }
    }
    // blast holes
    const holes = Math.floor(r() * 3);
    for (let i = 0; i < holes; i++) {
      const hx = b.x + r() * b.w, hy = topY + r() * (b.baseY - topY) * .75;
      const hp = poly(move(rockPts(b.seed + i, b.w * (.12 + r() * .2), 9, .9), hx, hy));
      fill(ctx, hp, pal.line);
      crescent(ctx, hp, rgba(pal.rim, .5), 0, 4);
    }
    // vertical atmosphere
    ctx.fillStyle = lin(ctx, 0, b.baseY - b.h * .55, 0, b.baseY + 30, [[0, rgba(pal.haze, 0)], [1, rgba(pal.haze, .85)]]);
    ctx.fillRect(b.x - 20, topY - 20, b.w + 40, b.baseY - topY + 120);
  });
  crescent(ctx, p, pal.rim, -lightDir * 2.6, 2.6);
  // rebar, antennae, water tanks
  ctx.strokeStyle = pal.line; ctx.lineCap = 'round';
  if (b.broken) {
    for (let i = 1; i < b.top.length - 1; i++) {
      if (r() < .55) continue;
      const [tx, ty] = b.top[i];
      for (let k = 0; k < 3; k++) {
        ctx.lineWidth = 1.2 + r() * 1.4;
        ctx.beginPath(); ctx.moveTo(tx + k * 5 - 5, ty + 3);
        ctx.quadraticCurveTo(tx + k * 6 - 6 + (r() - .5) * 14, ty - 14 - r() * 14, tx + (r() - .5) * 44, ty - 10 - r() * 34);
        ctx.stroke();
      }
    }
  } else if (r() < .7) {
    const ax = b.x + b.w * (.35 + r() * .3), ay = topY, ah = 30 + r() * 90;
    ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(ax, ay - ah);
    for (let k = 1; k < 4; k++) { ctx.moveTo(ax - 12 + k * 2, ay - ah * k / 4); ctx.lineTo(ax + 12 - k * 2, ay - ah * k / 4); }
    ctx.stroke();
  }
  ctx.restore();
}

function makeCity(seed) {
  const r = rng(seed), layers = [];
  const spec = [
    { base: 900, w: [34, 90], h: [50, 230], gap: -6 },
    { base: 985, w: [60, 150], h: [70, 300], gap: 4 },
    { base: 1090, w: [110, 250], h: [70, 270], gap: 40 }
  ];
  spec.forEach((s, d) => {
    const list = [];
    let x = -300;
    while (x < W + 300) {
      const w = lerp(s.w[0], s.w[1], r());
      let h = lerp(s.h[0], s.h[1], Math.pow(r(), 1.5));
      if (r() < .07) h *= 1.75;
      list.push(makeBuilding(r, x, s.base + (r() - .5) * 20, w, h, d));
      x += w + s.gap + r() * 14 - 5;
    }
    layers.push(list);
  });
  return layers;
}
const CITY = makeCity(1107);
const cityCache = {};
function cityLayer(d, palName) {
  const key = d + palName;
  if (!cityCache[key]) {
    const c = newCanvas(W + 800, H + 300), ctx = c.getContext('2d');
    ctx.translate(400, 100);
    const pal = CITY_PAL[palName][d];
    if (d === 1) drawTorii(ctx, 395, 1000, 1.0, pal);
    for (const b of CITY[d]) drawBuilding(ctx, b, pal, 1);
    cityCache[key] = c;
  }
  return cityCache[key];
}
// a colossal half-fallen torii gate in the middle distance
function drawTorii(ctx, x, y, s, pal) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s); ctx.rotate(-.045);
  const parts = [
    [[-150, 40], [-128, -330, 1], [-98, -330, 1], [-106, 40]],
    [[112, 40], [104, -205, 1], [122, -232, 1], [118, -190, 1], [138, -214, 1], [150, 40]],
    [[-196, -262, 1], [60, -262, 1], [74, -243, 1], [52, -236, 1], [-196, -236, 1]],
    [[-232, -372], [-120, -346], [40, -344], [96, -352, 1], [82, -326, 1], [112, -312, 1], [-120, -306], [-216, -330, 1]]
  ];
  for (const pts of parts) {
    const p = shape(pts);
    cel(ctx, p, { base: pal.side, rim: pal.rim, rw: 3, line: pal.line, lw: 2 });
  }
  ctx.restore();
}
function drawCity(g, pal, o = {}) {
  const px = o.px || 0, py = o.py || 0;
  const depths = o.depths || [0, 1, 2];
  for (const d of depths) {
    const k = [.35, .62, 1][d];
    const c = cityLayer(d, pal);
    const dx = -400 + px * k, dy = -100 + py * k + (o.dy || 0);
    g.x.drawImage(c, dx, dy);
    g.e.save(); g.e.globalCompositeOperation = 'destination-out'; g.e.drawImage(c, dx, dy); g.e.restore();
    g.e.save(); g.e.globalCompositeOperation = 'destination-over'; g.e.fillStyle = '#000'; g.e.fillRect(0, 0, W, H); g.e.restore();
    if (o.mist !== false && d < 2) {
      const hz = CITY_PAL[pal][d].haze;
      g.x.fillStyle = lin(g.x, 0, 780 + d * 80 + py, 0, 1010 + d * 70 + py, [[0, rgba(hz, 0)], [1, rgba(hz, .62)]]);
      g.x.fillRect(0, 700 + py, W, 500);
    }
  }
}

// the broken tower the hero stands on (top surface centred near x,y)
function drawLedge(g, x, y, s, pal) {
  const P = CITY_PAL[pal][2], rimC = CITY_PAL[pal][1].rim;
  const front = move([[-230, 0, 1], [-190, -14, 1], [-120, -6, 1], [-60, -22, 1], [40, -4, 1], [96, -16, 1], [170, 4, 1], [250, 52, 1],
    [196, 120, 1], [232, 330, 1], [205, 700, 1], [-170, 700, 1], [-188, 360, 1], [-150, 160, 1], [-262, 66, 1]], x, y, s);
  const p = poly(front);
  occlude(g, p);
  fill(g.x, p, P.fill);
  clipped(g.x, p, () => {
    const side = poly(move([[40, -4], [250, 52], [232, 330], [205, 700], [60, 700], [86, 250], [30, 90]], x, y, s));
    fill(g.x, side, mix(P.fill, rimC, .16));
    const r = rng(909);
    g.x.strokeStyle = P.line; g.x.lineWidth = 5 * s;
    for (let i = 0; i < 9; i++) {
      const yy = y + (90 + i * 72) * s;
      g.x.beginPath(); g.x.moveTo(x - 280 * s, yy + 10 * s); g.x.lineTo(x + 40 * s, yy); g.x.lineTo(x + 280 * s, yy + 26 * s); g.x.stroke();
      for (let k = 0; k < 5; k++) {
        const xx = x + (-160 + k * 62) * s;
        g.x.fillStyle = r() < .08 ? rgba(P.win, .55) : '#02030a';
        g.x.fillRect(xx, yy + 18 * s, 34 * s, 40 * s);
      }
    }
    for (let i = 0; i < 12; i++) {
      const cx = x + (r() - .5) * 420 * s, cy = y + r() * 520 * s;
      for (const c of crackTree(700 + i, cx, cy, 1.2 + r(), 110 * s, 1)) brush(g.x, c.pts, 3 * s * c.w, '#000', .05, .6);
    }
  });
  crescent(g.x, p, rimC, -4 * s, 5 * s);
  stroke(g.x, p, '#010207', 4 * s);
  const r = rng(17);
  g.x.strokeStyle = '#05070f';
  for (let i = 0; i < 16; i++) {
    const bx = x + (r() < .5 ? -1 : 1) * (150 + r() * 95) * s, by = y + (r() * 50 + 5) * s;
    g.x.lineWidth = (2 + r() * 3) * s;
    g.x.beginPath(); g.x.moveTo(bx, by);
    g.x.quadraticCurveTo(bx + (r() - .5) * 70 * s, by - (30 + r() * 40) * s, bx + (r() - .5) * 150 * s, by - (r() * 70 - 20) * s);
    g.x.stroke();
  }
  for (let i = 0; i < 20; i++) {
    const rx = x + (r() - .5) * 360 * s, rr = (5 + r() * r() * 24) * s;
    rock(g.x, rx, y - rr * .35, rr, r() * 6, 300 + i, { base: P.fill, lit: mix(P.fill, rimC, .35), dark: '#02030a', rim: rimC });
  }
}
