// fx.js : rain, fracture, lightning, debris, embers, aura, flares
'use strict';

// Rain is a pure function of "rain time", so it can slow, stop dead, or be blown apart.
function rain(g, o = {}) {
  const t = o.t === undefined ? g.T : o.t, freeze = o.freeze || 0;
  const n = o.n || 520, slant = o.slant === undefined ? -.22 : o.slant;
  const col = o.color || '#bfe0ff', B = o.blast, z0 = o.z0 || 0, z1 = o.z1 === undefined ? 1 : o.z1;
  const x = g.x, e = g.e;
  x.save(); x.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const z = z0 + (z1 - z0) * Math.pow(hash(i * 3.17 + 1), 2.2);
    const speed = lerp(1100, 3300, z);
    let py = ((hash(i * 7.31 + 2) * (H + 500) + speed * t) % (H + 500)) - 250;
    let px = ((hash(i * 1.93 + 3) * (W + 700)) % (W + 700)) - 200 + slant * (py - 540);
    let len = lerp(20, 120, z) * (1 - freeze * .91);
    let wd = lerp(.8, 3.2, z) * (1 + freeze * .9);
    let a = lerp(.12, .5, z) * (o.alpha === undefined ? 1 : o.alpha);
    let dx = -slant, dy = -1;
    if (B) {
      const rx = px - B.x, ry = py - B.y, d = Math.hypot(rx, ry) || 1;
      if (d < B.r) {
        const nd = B.r - (B.r - d) * .1 - hash(i) * 60;
        px = B.x + rx / d * nd; py = B.y + ry / d * nd;
        dx = -rx / d; dy = -ry / d;
        len = lerp(30, 190, z) * clamp(1 - B.r / 2600);
        a *= 1.5 * clamp(1 - B.r / 2300);
        if (hash(i * 11.7) < .35) continue;
      }
    }
    if (a <= .01) continue;
    const m = Math.hypot(dx, dy);
    const ex = px + dx / m * len, ey = py + dy / m * len;
    x.strokeStyle = rgba(col, a); x.lineWidth = wd;
    x.beginPath(); x.moveTo(px, py); x.lineTo(ex, ey); x.stroke();
    if (freeze > .5 && z > .35) {      // suspended droplets catch the light like glass beads
      x.fillStyle = rgba('#ffffff', .85 * freeze);
      x.beginPath(); x.arc(px - wd * .15, py - wd * .2, wd * .42, 0, TAU); x.fill();
      e.fillStyle = rgba(col, .35 * freeze * z);
      e.beginPath(); e.arc(px, py, wd * 1.3, 0, TAU); e.fill();
    }
  }
  x.restore();
}

// ---------- fractured space ----------
function makeShatter(cx, cy, seed, nr = 21) {
  const r = rng(seed), radii = [0, 62, 140, 255, 405, 610, 880, 1250, 1750, 2500];
  const angs = [];
  for (let i = 0; i < nr; i++) angs.push((i + (r() - .5) * .75) / nr * TAU);
  const P = angs.map(a => radii.map((rr, j) => {
    const aa = a + (j ? (r() - .5) * .13 : 0), k = rr * (j ? 1 + (r() - .5) * .3 : 1);
    return [cx + Math.cos(aa) * k, cy + Math.sin(aa) * k];
  }));
  const shards = [], lines = [];
  for (let i = 0; i < nr; i++) {
    const i2 = (i + 1) % nr;
    for (let j = 0; j < radii.length - 1; j++) {
      const q = [P[i][j], P[i2][j], P[i2][j + 1], P[i][j + 1]];
      const parts = r() < .45 ? [[q[0], q[1], q[2]], [q[0], q[2], q[3]]] : [q];
      for (const pts of parts) shards.push({ pts, rad: radii[j], dx: r() * 2 - 1, dy: r() * 2 - 1, b: r() * r() * (r() < .5 ? -1 : 1) });
      const jag = (a, b, amt) => {
        const mx = (a[0] + b[0]) / 2 + (r() - .5) * amt, my = (a[1] + b[1]) / 2 + (r() - .5) * amt;
        return [a, [mx, my], b];
      };
      lines.push({ pts: jag(P[i][j], P[i][j + 1], radii[j] * .07 + 8), rad: radii[j], w: (r() < .3 ? 1.9 : 1), ray: true });
      if (j && r() < (j < 4 ? .8 : .38)) lines.push({ pts: jag(P[i][j], P[i2][j], radii[j] * .1), rad: radii[j] + 30, w: .6 + r() * .5 });
      if (parts.length === 2 && j < 6) lines.push({ pts: jag(q[0], q[2], 10), rad: radii[j] + 40, w: .45 });
    }
  }
  return { cx, cy, shards, lines };
}
function drawShatter(g, sh, grow, o = {}) {
  const s = g.s, k = o.disp === undefined ? 90 : o.disp;
  s.save(); s.scale(.5, .5);
  for (const sd of sh.shards) {
    if (sd.rad >= grow) continue;
    const near = clamp(1.2 - sd.rad / 1900);
    const R = Math.round(128 + sd.dx * k * near), G = Math.round(128 + sd.dy * k * near), B = Math.round(128 + sd.b * 70 * near);
    s.fillStyle = `rgb(${R},${G},${B})`;
    s.fill(poly(sd.pts));
  }
  s.restore();
  const col = o.color || '#ffffff', gcol = o.glow || '#6fdcff', wmul = o.width || 1;
  for (const ln of sh.lines) {
    if (ln.rad >= grow) continue;
    const reach = clamp((grow - ln.rad) / 160);
    const a = ln.pts;
    const pts = reach < .5 ? [a[0], [lerp(a[0][0], a[1][0], reach * 2), lerp(a[0][1], a[1][1], reach * 2)]]
      : [a[0], a[1], [lerp(a[1][0], a[2][0], reach * 2 - 1), lerp(a[1][1], a[2][1], reach * 2 - 1)]];
    const w = ln.w * wmul * lerp(7.5, 1.1, clamp(ln.rad / 1100));
    const dense = [];
    for (let i = 0; i < pts.length - 1; i++) for (let u = 0; u < 5; u++)
      dense.push([lerp(pts[i][0], pts[i + 1][0], u / 5), lerp(pts[i][1], pts[i + 1][1], u / 5)]);
    dense.push(pts[pts.length - 1]);
    const ta = ln.ray ? .04 : .3;
    g.x.save(); g.x.translate(2.5, 3);
    brush(g.x, dense, w * 1.5, 'rgba(8,0,10,.75)', ta, ta);
    g.x.restore();
    brush(g.x, dense, w, col, ta, ta);
    brush(g.e, dense, w * 1.6, rgba(gcol, .55 * clamp(1.25 - ln.rad / 1500)), ta, ta);
  }
}

// black lightning with a hot coloured edge
function blackBolt(g, x0, y0, x1, y1, seed, w, edge = '#ff1440') {
  const pts = boltPts(x0, y0, x1, y1, seed, .34, 6);
  brush(g.e, pts, w * 3.2, rgba(edge, .5), .02, .75);
  brush(g.x, pts, w * 2.3, edge, .02, .75);
  brush(g.x, pts, w * 1.5, '#ffd9e0', .03, .75);
  brush(g.x, pts, w * 1.12, '#06000a', .02, .72);
  brush(g.e, pts, w * 1.12, '#000000', .02, .72);
  const r = rng(seed + 5);
  for (let i = 0; i < 3; i++) {
    const a = pts[6 + Math.floor(r() * 40)], ang = Math.atan2(y1 - y0, x1 - x0) + (r() - .5) * 2.4, len = Math.hypot(x1 - x0, y1 - y0) * (.12 + r() * .25);
    const b = boltPts(a[0], a[1], a[0] + Math.cos(ang) * len, a[1] + Math.sin(ang) * len, seed + 31 * i, .36, 4);
    brush(g.x, b, w * .95, edge, .03, .9);
    brush(g.x, b, w * .45, '#06000a', .03, .9);
  }
}
// bright energy arc: glow on the emissive layer, white core on the colour layer
function arc(g, x0, y0, x1, y1, seed, w, color = '#5fe8ff', core = '#f4ffff', o = {}) {
  bolt(g.e, x0, y0, x1, y1, seed, w * 3.4, rgba(color, .6 * (o.a === undefined ? 1 : o.a)), o);
  bolt(g.x, x0, y0, x1, y1, seed, w * 1.5, color, o);
  bolt(g.x, x0, y0, x1, y1, seed, w * .62, core, o);
}

// rocks thrown from an origin; heavy things turn slowly
function debris(g, o) {
  const r = rng(o.seed || 5), t = o.t;
  for (let i = 0; i < o.n; i++) {
    const a = o.ang !== undefined ? o.ang + (r() - .5) * (o.spread || 2) : r() * TAU;
    const sp = (o.speed || 700) * (.15 + r() * r() * 1.25);
    const big = Math.pow(r(), 3);
    const size = lerp(o.min || 4, o.max || 46, big);
    const delay = r() * (o.stagger || 0);
    const off = (o.r0 || 30) * (.4 + r() * 1.2);
    const spin = (r() - .5) * 5 * (1.2 - big);
    const tt = Math.max(0, t - delay);
    if (t < delay) continue;
    const drag = o.drag === undefined ? 1.5 : o.drag;
    const d = off + sp * (drag ? (1 - Math.exp(-drag * tt)) / drag : tt);
    const x = o.x + Math.cos(a) * d * (o.sx || 1);
    const y = o.y + Math.sin(a) * d * (o.sy || 1) + (o.grav || 0) * tt * tt * .5 - (o.lift || 0) * tt;
    if (x < -150 || x > W + 150 || y < -150 || y > H + 150) continue;
    const rot = i + spin * tt;
    rock(g.x, x, y, size, rot, i + (o.seed || 5), o.col);
    g.e.save(); g.e.translate(x, y); g.e.rotate(rot);
    g.e.fillStyle = '#000'; g.e.fill(poly(rockPts(i + (o.seed || 5), size, 6 + ((i + (o.seed || 5)) % 4), .78)));
    g.e.restore();
  }
}

function embers(g, o) {
  const t = o.t === undefined ? g.T : o.t, r = rng(o.seed || 21);
  for (let i = 0; i < o.n; i++) {
    const z = Math.pow(r(), 2);
    const x0 = r() * (W + 200) - 100, y0 = r() * (H + 200);
    const vy = -(o.rise === undefined ? 60 : o.rise) * (.4 + r()), vx = (o.drift || 25) * (r() - .3);
    const y = (((y0 + vy * t) % (H + 200)) + H + 200) % (H + 200) - 100;
    const x = x0 + vx * t + noise1(t * .8 + i, 4) * 38;
    const s = lerp(1.2, o.size || 6, z) * (.7 + .3 * Math.sin(t * 9 + i));
    const col = o.color || '#ff9a4a';
    g.x.fillStyle = rgba(mix(col, '#ffffff', .45), (o.a || .9) * (.35 + z * .65));
    g.x.beginPath(); g.x.ellipse(x, y, s * .65, s * .38, i + t * 2, 0, TAU); g.x.fill();
    g.e.fillStyle = rgba(col, (o.a || .9) * .6);
    g.e.beginPath(); g.e.arc(x, y, s * 1.25, 0, TAU); g.e.fill();
  }
}

// anamorphic lens streak
function streak(g, x, y, len, th, color, a = 1) {
  additive(g.e, () => {
    glow(g.e, x, y, len, color, a, th / len);
    glow(g.e, x, y, len * .45, '#ffffff', a * .8, th * .6 / len);
  });
}
function flare(g, x, y, s, color, a = 1) {
  additive(g.e, () => { glow(g.e, x, y, s, color, a); glow(g.e, x, y, s * .32, '#ffffff', a); });
  streak(g, x, y, s * 3.4, s * .12, color, a);
  streak(g, x, y, s * 1.4, s * .035, '#ffffff', a);
}

// jagged anime aura: tongues of energy licking upward off an ellipse
function aura(g, cx, cy, rx, ry, t, o = {}) {
  const n = o.n || 34, step = Math.floor(t * 12);
  const up = o.up || [0, -1];
  for (let layer = 0; layer < 3; layer++) {
    const k = 1 - layer * .17, pts = [];
    for (let i = 0; i < n; i++) {
      const a = i / n * TAU, h = hash(i * 13.7 + step * 3.3 + layer * 41);
      const nx = Math.cos(a), ny = Math.sin(a);
      const face = Math.max(0, nx * up[0] + ny * up[1]);
      const ext = (.12 + h * h * .85) * (.35 + face * 1.7) * (o.len || 1);
      pts.push([cx + nx * rx * k, cy + ny * ry * k, 1]);
      const a2 = a + TAU / n * .5;
      pts.push([cx + Math.cos(a2) * rx * k + up[0] * ext * rx + Math.cos(a2) * rx * ext * .25,
                cy + Math.sin(a2) * ry * k + up[1] * ext * ry + Math.sin(a2) * ry * ext * .25, 1]);
    }
    const p = shape(pts);
    const cols = o.cols || ['#1263c8', '#3fd2ff', '#e9ffff'];
    g.e.fillStyle = rgba(cols[layer], (o.a || .4) * (layer === 2 ? .5 : 1));
    g.e.fill(p);
    if (o.solid) { g.x.fillStyle = rgba(cols[layer], o.solid); g.x.fill(p); }
  }
}

// ground-hugging dust wall made of billows
function dustWall(g, o) {
  const r = rng(o.seed || 44), circles = [];
  for (let i = 0; i < o.n; i++) {
    const u = r() * 2 - 1;
    const x = o.x + u * o.w + noise1(o.t * .9 + i, 7) * 14;
    const rr = o.r * (.35 + r() * .9) * (1 - Math.abs(u) * .35);
    const y = o.y - r() * o.h * (1 - Math.abs(u) * .5) + rr * .2;
    circles.push([x, y, rr]);
  }
  circles.sort((a, b) => a[1] - b[1]);
  billow(g.x, circles, o.col, o.lx === undefined ? .5 : o.lx, o.ly === undefined ? -.85 : o.ly);
  g.e.fillStyle = '#000';
  for (const [x, y, rr] of circles) { g.e.beginPath(); g.e.arc(x, y, rr * .96, 0, TAU); g.e.fill(); }
}
