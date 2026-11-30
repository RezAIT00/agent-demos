// shots_after.js : the city feels it, the god breaks, morning
'use strict';

// =================================================================== 17. seen from across the city
const DC = [880, 368];
const domeR = f => 34 + 1560 * Math.pow(clamp(f / 74), .74);
const arriveAt = d => d <= 34 ? 0 : 74 * Math.pow((d - 34) / 1560, 1 / .74);
const LAYER_DY = [8, 16, 44];

const sprites = new Map();
function buildingSprite(b, pal) {
  const key = b.seed + pal;
  let s = sprites.get(key);
  if (!s) {
    const top = Math.min(...b.top.map(q => q[1]));
    const c = newCanvas(Math.ceil(b.w + 180), Math.ceil(b.baseY - top + 250));
    const ctx = c.getContext('2d');
    ctx.translate(90 - b.x, 160 - top);
    drawBuilding(ctx, b, CITY_PAL[pal][b.depth], 1);
    s = { c, ox: b.x - 90, oy: top - 160, top };
    sprites.set(key, s);
  }
  return s;
}
function blockEmit(g, fn) {   // cut the same shape out of the glow layer
  g.e.save(); fn(g.e); g.e.restore();
}
// every building stands until the front of the dome reaches it, then comes apart
function breakingCity(g, depth, f) {
  const dy = LAYER_DY[depth];
  for (const b of CITY[depth]) {
    if (b.x + b.w < -60 || b.x > W + 60) continue;
    const s = buildingSprite(b, 'night');
    const bx = b.x + b.w / 2, by = (s.top + b.baseY) / 2 + dy;
    const fa = arriveAt(Math.hypot(bx - DC[0], (by - DC[1]) * 1.18)) + depth * 1.5;
    if (f < fa) {
      g.x.drawImage(s.c, s.ox, s.oy + dy);
      g.e.save(); g.e.globalCompositeOperation = 'source-over'; g.e.drawImage(tintedCache(s), s.ox, s.oy + dy); g.e.restore();
      continue;
    }
    const tau = (f - fa) / FPS;
    const nx = 3, ny = 4, x0 = b.x - 40, x1 = b.x + b.w + 40, y0 = s.top - 90 + dy, y1 = b.baseY + 70 + dy;
    const pt = (i, j) => [lerp(x0, x1, i / nx) + (i && i < nx ? hs(b.seed + i * 13 + j * 7) * b.w * .15 : 0),
                          lerp(y0 + 60, y1, j / ny) + (j && j < ny ? hs(b.seed + i * 5 + j * 31) * (y1 - y0) * .09 : 0) - (j ? 0 : 60)];
    const side = bx >= DC[0] ? 1 : -1;
    for (let j = ny - 1; j >= 0; j--) {
      for (let i = 0; i < nx; i++) {
        const quad = [pt(i, j), pt(i + 1, j), pt(i + 1, j + 1), pt(i, j + 1)];
        const mx = (quad[0][0] + quad[2][0]) / 2, my = (quad[0][1] + quad[2][1]) / 2;
        const str = Math.pow(1 - j / ny, 1.35), r1 = hash(b.seed + i * 91 + j * 17), r2 = hash(b.seed + i * 43 + j * 71);
        const drift = (1 - Math.exp(-tau * 2.1)) / 2.1;
        const ox = side * (110 + 620 * r1) * str * drift;
        const oy = -(40 + 430 * r2) * str * drift + 190 * tau * tau * (j < ny - 1 ? 1 : .12);
        const rot = side * (r1 * 1.9 - .35) * tau * str + side * .07 * Math.min(1, tau * 3);
        const q = poly(quad);
        g.x.save();
        g.x.translate(mx + ox, my + oy); g.x.rotate(rot); g.x.translate(-mx, -my);
        g.x.clip(q);
        g.x.drawImage(s.c, s.ox, s.oy + dy);
        g.x.restore();
        const heat = Math.exp(-tau * 7.5);
        if (heat > .08 && j === 0) {
          g.e.save(); g.e.translate(mx + ox, my + oy); g.e.rotate(rot); g.e.translate(-mx, -my);
          brush(g.e, [quad[0], [(quad[0][0] + quad[1][0]) / 2, (quad[0][1] + quad[1][1]) / 2], quad[1]], 5, rgba('#ffd690', heat * .8), .3, .3);
          g.e.restore();
        }
      }
    }
  }
}
function tintedCache(s) {
  if (!s.black) {
    const c = newCanvas(s.c.width, s.c.height), ctx = c.getContext('2d');
    ctx.drawImage(s.c, 0, 0); ctx.globalCompositeOperation = 'source-in'; ctx.fillStyle = '#000'; ctx.fillRect(0, 0, c.width, c.height);
    s.black = c;
  }
  return s.black;
}

shot('dome', 78, g => {
  const f = g.f, t = g.t, fx = g.fx, x = g.x;
  fx.bars = 0;
  const R = domeR(f);
  paintSky(g, { pal: 'night', time: 55 + t * 2, moon: [232, 210, 92, 1], cloud: .68, hole: [DC[0], DC[1], R * .84, smooth(0, 7, f)], rays: .6 * smooth(4, 40, f), rayC: DC, rayCol: '#ffd9a0', flash: .5 * Math.exp(-f * .09) });

  // the god, reeling, still joined to the blow by its arm
  const reel = E.out(inv(6, 70, f));
  drawColossus(g, { x: 1560 + reel * 96, y: 566 + reel * 18, s: .37, t, eye: .55 + .45 * hash(on(f, 3)), mouth: 1, glow: 1, pal: 'night', rot: .09 + reel * .2, wind: .3 });
  const wristX = DC[0] + 128 + reel * 38, wristY = DC[1] + 62 + reel * 14;
  const joints = [[1590 + reel * 92, 786], [1372 + reel * 62, 646], [1210 + reel * 50, 540], [wristX + 18, wristY + 12]];
  const OP = OGRE_PAL.night;
  for (let i = 0; i < joints.length - 1; i++) {
    const a = joints[i], b = joints[i + 1], w0 = 172 - i * 38, w1 = 136 - i * 28;
    plate(g, limbPts(a, b, w0, w1, 18 - i * 3, 10, .36), OP, { base: i % 2 ? OP.b : OP.a, rw: 4, uw: 3, lw: 2.5, seed: 800 + i });
    const elbow = shape(move(rockPts(820 + i, w0 * .34, 7, .9), a[0], a[1]));
    occlude(g, elbow); cel(x, elbow, { base: OP.c, rim: OP.rim, rw: 3, line: OP.line, lw: 2.5 });
    drawCracks(x, g.e, crackTree(840 + i, a[0], a[1], Math.atan2(b[1] - a[1], b[0] - a[0]), Math.hypot(b[0] - a[0], b[1] - a[1]) * 1.05, 2), 6, 1);
  }
  const fp = fistAt(DC[0] + 20 + reel * 42, DC[1] + 6 + reel * 16, -1.08, .19);
  drawFist(g, { x: fp.x, y: fp.y, s: .19, t, rot: -1.08, glow: 1, pal: 'night', fire: .45 * Math.max(0, 1 - f * .03), wind: .4 });
  x.fillStyle = lin(x, 0, 420, 0, 1000, [[0, 'rgba(34,56,110,0)'], [1, 'rgba(34,56,110,.7)']]);
  x.fillRect(0, 420, W, 660);
  // one small figure, arm still out
  drawHeroRig(g, POSE_PUNCH, { pal: 'night', t: t * 1.3, x: DC[0], y: DC[1], px: 954, py: 552, scale: .24, rim: '#ffe9b0', eyeGlow: 1 });

  rain(g, { t: 31 + t * .4, n: 300, z1: .35, alpha: .7, blast: { x: DC[0], y: DC[1], r: R } });
  breakingCity(g, 0, f);
  breakingCity(g, 1, f);
  // dust thrown up where the front scrapes the ground
  const gk = clamp((R - 520) / 1100);
  if (gk > 0) {
    const col = { dark: '#131b36', mid: '#33436e', lit: '#b8ccf2' };
    for (const s of [-1, 1]) dustWall(g, { x: DC[0] + s * (80 + 900 * gk), y: 1016, w: 90 + 230 * gk, h: 80 + 110 * Math.sin(gk * 2.4), r: 24 + 56 * Math.min(1, gk * 1.7), n: 34, t, col, lx: -s * .55, seed: 120 + s });
  }
  breakingCity(g, 2, f);
  if (gk > .2) {
    const col = { dark: '#070c1c', mid: '#1a2545', lit: '#8aa4d8' };
    dustWall(g, { x: DC[0], y: 1150, w: 420 + 700 * gk, h: 60 + 90 * gk, r: 40 + 60 * gk, n: 46, t, col, lx: .1, seed: 130 });
  }
  debris(g, { x: DC[0], y: DC[1] + 40, n: 130, t: t * .75 + .04, speed: 1500, drag: 1.2, grav: 140, min: 2, max: 26, r0: 40, seed: 511, col: { base: '#121a34', lit: '#44598c', dark: '#04060f', rim: '#ffd890' } });
  debris(g, { x: DC[0], y: 1010, n: 40, t: Math.max(0, t - .9) * .6, speed: 620, drag: 1.4, ang: -Math.PI / 2, spread: 2.6, grav: 60, min: 10, max: 54, r0: 160, sx: 2.2, seed: 523, col: { base: '#0e152c', lit: '#3a4e80', dark: '#03050d', rim: '#ffc878' } });

  // the dome itself
  const ry = R / 1.18;
  const shell = new Path2D(); shell.ellipse(DC[0], DC[1], R, ry, 0, 0, TAU);
  const fade = clamp(1.15 - R / 1800);
  x.save(); x.globalCompositeOperation = 'lighter';
  x.save(); x.translate(DC[0], DC[1]); x.scale(1, 1 / 1.18);
  x.fillStyle = radial(x, 0, 0, 0, R, [[0, 'rgba(255,190,110,0)'], [.62, 'rgba(255,130,70,.03)'], [.9, `rgba(255,150,90,${.2 * fade})`], [1, `rgba(255,236,200,${.62 * fade})`]]);
  x.beginPath(); x.arc(0, 0, R, 0, TAU); x.fill();
  x.restore(); x.restore();
  stroke(x, shell, rgba('#fffaf0', .95 * fade), 5);
  stroke(g.e, shell, rgba('#ffb060', .8 * fade), 26);
  for (const [m, flat, a, w] of [[1.34, .13, .62 * fade, 4]]) {
    const disc = new Path2D(); disc.ellipse(DC[0], DC[1], R * m, R * m * flat, -.07, 0, TAU);
    stroke(x, disc, rgba('#fff2d8', a * fade), w);
    stroke(g.e, disc, rgba('#ffa850', a * .8 * fade), w * 3.4);
  }
  additive(g.e, () => { glow(g.e, DC[0], DC[1], 150 + 190 * Math.exp(-f * .06), '#fff0c0', .9); });
  burst(x, DC[0], DC[1], { n: 18, r0: 16, r1: 56, ex: 2.4, color: '#fffdf2', seed: on(f) + 3 });
  flare(g, DC[0], DC[1], 200 * (.4 + Math.exp(-f * .08)), '#ffd9a0', .8);
  for (let i = 0; i < 6; i++) {
    const a = hash(on(f) * 3 + i) * TAU, l = 80 + hash(on(f) + i * 7) * 240;
    arc(g, DC[0], DC[1], DC[0] + Math.cos(a) * l, DC[1] + Math.sin(a) * l, on(f) * 29 + i, 2, '#ffb050');
  }
  embers(g, { n: 130, t: t * 2.4, rise: 130, drift: 60, color: '#ffc060', size: 5, seed: 93, a: smooth(8, 30, f) });

  fx.cw = [DC[0], DC[1], R * .985, 1]; fx.cwPal = DAWN_MAP;
  fx.waves.push({ x: DC[0], y: DC[1], r: R + 6, amp: 34 * fade, w: 40, sq: 1 / 1.18 });
  if (f > 24) { const q = (f - 24) / 34; if (q < 1) fx.waves.push({ x: DC[0], y: DC[1], r: E.out(q) * 1500, amp: 30 * (1 - q), w: 50, sq: .8 }); }
  fx.zoom = lerp(1.16, 1.02, E.outExpo(inv(0, 64, f))); fx.zoomC = DC;
  fx.ca = 2 + 9 * Math.exp(-f * .1);
  fx.bloom = .9;
  flashFX(g, 0, 12, [1, .94, .8], 1);
  // light arrives first; the sound, and the shaking, a beat later
  shake(fx, f, [[3, 5, .1], [22, 46, .07], [44, 20, .06]], 121);
});

// =================================================================== 18. the god comes apart
const COL_X = newCanvas(), COL_E = newCanvas(), COL_HOT = newCanvas(), COL_TMP = newCanvas(), COL_DARK = newCanvas();
let colReady = false, CELLS = null;
const BREAK = 34;
function voronoi(seeds, x0, y0, x1, y1) {
  return seeds.map((s, i) => {
    let cell = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
    seeds.forEach((o, j) => {
      if (i === j || !cell.length) return;
      const mx = (s[0] + o[0]) / 2, my = (s[1] + o[1]) / 2, nx = o[0] - s[0], ny = o[1] - s[1];
      const side = p => (p[0] - mx) * nx + (p[1] - my) * ny;
      const out = [];
      for (let k = 0; k < cell.length; k++) {
        const a = cell[k], b = cell[(k + 1) % cell.length], da = side(a), db = side(b);
        if (da <= 0) out.push(a);
        if ((da < 0 && db > 0) || (da > 0 && db < 0)) { const u = da / (da - db); out.push([lerp(a[0], b[0], u), lerp(a[1], b[1], u)]); }
      }
      cell = out;
    });
    return { seed: s, pts: cell };
  });
}
function prepareColossus(g) {
  if (colReady) return;
  const cx = COL_X.getContext('2d'), ce = COL_E.getContext('2d'), ch = COL_HOT.getContext('2d');
  drawColossus({ x: cx, e: ce }, { x: 960, y: 520, s: .76, t: 3.2, eye: 1, mouth: .95, glow: 1, pal: 'dawn' });
  ch.drawImage(COL_X, 0, 0); ch.globalCompositeOperation = 'source-in';
  ch.fillStyle = lin(ch, 0, 100, 0, 1080, [[0, '#fff0b8'], [.5, '#ffab34'], [1, '#e04812']]); ch.fillRect(0, 0, W, H);
  const cd = COL_DARK.getContext('2d');
  cd.drawImage(COL_X, 0, 0); cd.globalCompositeOperation = 'source-in'; cd.fillStyle = '#1c0a2a'; cd.fillRect(0, 0, W, H);
  const r = rng(777), seeds = [];
  for (let i = 0; i < 74; i++) seeds.push([150 + r() * 1620, 40 + r() * 1090]);
  for (let i = 0; i < 52; i++) { const a = r() * TAU, d = Math.pow(r(), .8) * 390; seeds.push([960 + Math.cos(a) * d * 1.15, 520 + Math.sin(a) * d]); }
  const data = cx.getImageData(0, 0, W, H).data;
  const solid = (px, py) => px >= 0 && py >= 0 && px < W && py < H && data[((py | 0) * W + (px | 0)) * 4 + 3] > 40;
  CELLS = voronoi(seeds, -60, -60, W + 60, H + 60).filter(c => c.pts.length > 2).map((c, i) => {
    const mx = c.pts.reduce((a, p) => a + p[0], 0) / c.pts.length, my = c.pts.reduce((a, p) => a + p[1], 0) / c.pts.length;
    let hits = solid(mx, my) ? 1 : 0;
    for (const p of c.pts) for (const u of [.4, .75]) if (solid(lerp(mx, p[0], u), lerp(my, p[1], u))) hits++;
    return { pts: c.pts, path: poly(c.pts), mx, my, full: hits > 0, i };
  });
  colReady = true;
}
shot('shatter', 76, g => {
  const f = g.f, t = g.t, fx = g.fx, x = g.x, e = g.e;
  prepareColossus(g);
  fx.bars = 0;
  const after = Math.max(0, f - BREAK) / FPS;
  const dawn = smooth(BREAK - 6, 70, f);
  const SUN = [960, 560];
  paintSky(g, { pal: 'blood', pal2: 'dawn', palMix: dawn, time: 60 + t * 1.4, moonA: 0, moon: [960, 120, 140, 1], cloud: .62, hole: [960, 360, 420 + 380 * E.out(inv(0, 70, f)), 1], rays: .25 + .75 * smooth(BREAK - 4, BREAK + 20, f), rayC: SUN, rayCol: '#ffd48a' });
  additive(e, () => glow(e, SUN[0], SUN[1], 420 + 360 * dawn, '#ffb858', .2 + .38 * smooth(BREAK, BREAK + 16, f)));
  drawCity(g, dawn > .5 ? 'dawn' : 'blood', { depths: [0], dy: 150, mist: false });

  if (f < BREAK) {
    const k = inv(0, BREAK - 2, f);
    const jx = hs(f * 5.7) * (3 + 15 * k * k), jy = hs(f * 7.9) * (2 + 9 * k * k);
    x.drawImage(COL_X, jx, jy); e.drawImage(COL_E, jx, jy);
    // fracture lines race along the seams it is about to split on
    const tx = COL_TMP.getContext('2d');
    tx.globalCompositeOperation = 'source-over'; tx.clearRect(0, 0, W, H);
    const reach = 80 + 1500 * E.in2(inv(1, BREAK - 4, f));
    tx.lineCap = 'round'; tx.lineJoin = 'round';
    for (const c of CELLS) {
      for (let i = 0; i < c.pts.length; i++) {
        const a = c.pts[i], b = c.pts[(i + 1) % c.pts.length];
        const d = Math.hypot((a[0] + b[0]) / 2 - 470, (a[1] + b[1]) / 2 - 700);
        if (d > reach) continue;
        const path = [a];
        for (let m = 1; m < 4; m++) path.push([lerp(a[0], b[0], m / 4) + hs(a[0] + b[1] + m * 3.1) * 19, lerp(a[1], b[1], m / 4) + hs(a[1] + b[0] + m * 5.7) * 19]);
        path.push(b);
        const age = clamp((reach - d) / 620);
        const vary = .45 + hash(Math.round(a[0] + b[0] + a[1] + b[1])) * 1.1;
        for (const [w, col] of [[(3.5 + 9 * age) * vary, '#ff6a10'], [(1.6 + 4.2 * age) * vary, '#ffd050'], [(.6 + 1.7 * age) * vary, '#ffffff']]) {
          tx.strokeStyle = col; tx.lineWidth = w; tx.beginPath(); path.forEach((q, m) => m ? tx.lineTo(q[0], q[1]) : tx.moveTo(q[0], q[1])); tx.stroke();
        }
      }
    }
    tx.globalCompositeOperation = 'destination-in'; tx.drawImage(COL_X, 0, 0);
    x.drawImage(COL_TMP, jx, jy);
    additive(e, () => { e.globalAlpha = .55; e.drawImage(COL_TMP, jx, jy); e.globalAlpha = 1; });
    // light escaping from inside
    const r = rng(52);
    for (let i = 0; i < 34; i++) {
      const born = 6 + r() * 26, px = 600 + r() * 720, py = 260 + r() * 640, a = Math.atan2(py - 560, px - 960) + (r() - .5) * .5, w = .008 + r() * .026;
      const k2 = clamp((f - born) / 7);
      if (k2 <= 0) continue;
      const len = (280 + r() * 900) * k2;
      const p = poly([[px, py], [px + Math.cos(a - w) * len, py + Math.sin(a - w) * len], [px + Math.cos(a + w) * len, py + Math.sin(a + w) * len]]);
      e.save(); e.globalCompositeOperation = 'lighter'; e.fillStyle = radial(e, px, py, 0, len, [[0, 'rgba(255,238,190,.75)'], [1, 'rgba(255,150,50,0)']]); e.fill(p); e.restore();
    }
  } else {
    const drift = (1 - Math.exp(-after * 2.3)) / 2.3;
    // far pieces first, near ones last
    const order = CELLS.filter(c => c.full).sort((a, b) => hash(a.i * 3.3) - hash(b.i * 3.3));
    for (const c of order) {
      const dx = c.mx - 900, dy = c.my - 640, d = Math.hypot(dx, dy) || 1;
      const r1 = hash(c.i * 7.1), r2 = hash(c.i * 11.9), r3 = hash(c.i * 5.3);
      const sp = 150 + 980 * r1 * r1;
      const ox = (dx / d * sp + 110) * drift + dx / d * 40 * after;
      const oy = (dy / d * sp - 190) * drift + dy / d * 30 * after + 52 * after * after;
      const rot = (r2 - .5) * 1.7 * drift * 1.5 + (r2 - .5) * .22 * after;
      const sc = 1 + (r3 - .42) * .75 * drift;
      const place = k => { k.save(); k.translate(c.mx + ox, c.my + oy); k.rotate(rot); k.scale(sc, sc); k.translate(-c.mx, -c.my); k.clip(c.path); };
      place(x);
      const thick = 6 + 12 * r3;
      x.drawImage(COL_HOT, -thick * .6, thick);
      x.drawImage(COL_X, 0, 0);
      x.globalAlpha = .62 * clamp(after * 2.4); x.drawImage(COL_DARK, 0, 0); x.globalAlpha = 1;
      if (after < .5) { x.globalAlpha = .55 * (1 - after * 2); x.drawImage(COL_HOT, 0, 0); x.globalAlpha = 1; }
      x.restore();
      place(e);
      e.drawImage(COL_E, 0, 0);
      e.globalCompositeOperation = 'lighter'; e.globalAlpha = .3 * Math.exp(-after * 4.2); e.drawImage(COL_HOT, -thick * .6, thick); e.globalAlpha = 1; e.globalCompositeOperation = 'source-over';
      e.restore();
    }
    debris(g, { x: 900, y: 600, n: 210, t: after * .7 + .05, speed: 1700, drag: 1.7, grav: 130, min: 2, max: 30, r0: 100, stagger: .2, seed: 611, col: { base: '#38203c', lit: '#c06a4a', dark: '#12081a', rim: '#ffe0a0' } });
    const R = E.out(clamp(after / 2.2)) * 1900;
    fx.waves.push({ x: 900, y: 600, r: R, amp: 70 * Math.max(0, 1 - after / 1.5), w: 80, sq: .85 });
    for (const k of [x, e]) {
      k.strokeStyle = rgba('#fff0cc', .75 * Math.exp(-after * 2.4)); k.lineWidth = 3 + 20 * Math.exp(-after * 2);
      k.beginPath(); k.ellipse(900, 600, E.out(clamp(after * 1.2)) * 1500, E.out(clamp(after * 1.2)) * 420, -.06, 0, TAU); k.stroke();
    }
    additive(e, () => glow(e, 900, 600, 700, '#fff0c0', .85 * Math.exp(-after * 2.8)));
  }
  drawCity(g, dawn > .5 ? 'dawn' : 'blood', { depths: [2], dy: 215, mist: false });
  embers(g, { n: 170, t: t * 2 + 7, rise: 95, drift: 70, color: '#ffcf70', size: 7, seed: 97 });

  fx.zoom = f < BREAK ? lerp(1.04, 1.13, E.in2(inv(0, BREAK, f))) : lerp(1.2, 1.04, E.outExpo(clamp(after * .7)));
  fx.zoomC = [940, 540];
  fx.ca = f < BREAK ? 2 + 5 * inv(10, BREAK, f) : 2 + 14 * Math.exp(-after * 3);
  fx.radial = f < BREAK ? .03 * inv(18, BREAK, f) : .11 * Math.exp(-after * 4.5); fx.radC = [900, 600];
  fx.bloom = f < BREAK ? .8 : .46; fx.diffuse = f < BREAK ? .22 : .05; fx.baseBloom = f < BREAK ? .35 : .18; fx.con = 1.12; fx.sat = 1.14;
  if (f === BREAK - 2) { fx.mode = 1; fx.tones = ['#fff6e0', '#e0102a', '#0c0004']; fx.toneThr = [.3, .66]; }
  if (f === BREAK - 1) { fx.mode = 1; fx.tones = ['#12000a', '#ff8a14', '#fffdf0']; fx.toneThr = [.28, .62]; }
  flashFX(g, BREAK, 14, [1, .97, .86], 1);
  flashFX(g, 0, 7, [1, .9, .7], .75);
  shake(fx, f, [[0, 15, .12], [14, 7, -.05], [BREAK, 52, .085]], 131);
  if (f > 68) fx.flash = [1, .9, .72, inv(68, 76, f)];
});

// =================================================================== 19. morning
function steam(g, sx, sy, t, a) {
  for (let i = 0; i < 6; i++) {
    const pts = [];
    const ph = (t * (.32 + i * .035) + i * .17) % 1;
    for (let k = 0; k <= 12; k++) {
      const u = k / 12, h = ph * 90 + u * 190;
      pts.push([sx + (i - 2.5) * 7 + Math.sin(u * 5 + t * 2.4 + i * 2) * (8 + u * 34) + u * 62, sy - h]);
    }
    brush(g.x, pts, 9 + i * 2.4, `rgba(255,238,224,${a * .34 * Math.sin(ph * Math.PI)})`, .3, .6, .4, i);
  }
}
shot('morning', 128, g => {
  const f = g.f, t = g.t, fx = g.fx, x = g.x;
  const k = E.io(inv(0, 112, f));
  const SUN = [1210, 660];
  const LAND = 20;
  camera(g, { zoom: lerp(1.17, 1.02, k), px: 640, py: 640, y: lerp(46, 0, k) }, () => {
    paintSky(g, { pal: 'dawn', time: 80 + t, moonA: 0, moon: [SUN[0], SUN[1], 90, 1], cloud: .6, hole: [1230, 320, 430 + f * .9, 1], rays: .95, rayC: SUN, rayCol: '#ffd694', pan: [t * 12, lerp(-50, 0, k)], stars: .35 });
    // the sun clears the broken skyline
    const sy = lerp(880, 742, E.out(inv(0, 128, f)));
    glow(x, SUN[0], sy, 560, '#ffd07a', .6);
    const disc = new Path2D(); disc.arc(SUN[0], sy, 118, 0, TAU);
    fill(x, disc, '#fff4d2'); g.e.fillStyle = 'rgba(255,214,140,.62)'; g.e.fill(disc);
    additive(g.e, () => glow(g.e, SUN[0], sy, 470, '#ffa648', .34));
    // what is left of the god, still falling
    const r = rng(661);
    for (let i = 0; i < 34; i++) {
      const px = 560 + r() * 1400, py = 60 + r() * 520, sz = 6 + Math.pow(r(), 2.4) * 62, v = 14 + r() * 38;
      const y = py + v * t + 6 * t * t;
      if (y > 900) continue;
      rock(x, px + Math.sin(t * .5 + i) * 9, y, sz, i + t * (r() - .5) * .7, i + 700, { base: '#4a2a50', lit: '#a8606a', dark: '#2a1636', rim: '#ffd9a0', ang: .9 });
      g.e.fillStyle = '#000'; g.e.beginPath(); g.e.arc(px + Math.sin(t * .5 + i) * 9, y, sz * .55, 0, TAU); g.e.fill();
    }
    drawCity(g, 'dawn', { depths: [0], py: lerp(46, 0, k), dy: -2 });
    drawCity(g, 'dawn', { depths: [1], py: lerp(86, 0, k), dy: 34 });
    drawCity(g, 'dawn', { depths: [2], py: lerp(150, 0, k), dy: 120 });
    // the landing
    const fall = f < LAND ? 1 - E.in2(inv(2, LAND, f)) : 0;
    const impact = f >= LAND ? f - LAND : -1;
    drawLedge(g, 560, 880, 1.0, 'dawn');
    const squash = impact >= 0 ? .17 * Math.exp(-impact * .14) * Math.cos(impact * .22) : -.05 * (1 - fall);
    if (impact >= 0) {
      const R = E.out(clamp(impact / 18)) * 760;
      x.strokeStyle = `rgba(255,226,190,${.7 * Math.max(0, 1 - impact / 18)})`; x.lineWidth = 8;
      x.beginPath(); x.ellipse(560, 884, R, R * .17, 0, 0, TAU); x.stroke();
    }
    drawHeroBack(g, { x: 560, y: 872 - fall * 900, s: .9, t, pal: 'dawn', wind: .16 + (impact >= 0 ? .5 * Math.exp(-impact * .1) : -.9 * fall), L: [.86, -.5], squash });
    if (impact >= 0) {
      const dk = E.outExpo(clamp(impact / 28)), gone = clamp(1 - impact / 46);
      if (gone > 0) {
        const col = { dark: '#5a3458', mid: '#8e5670', lit: '#ffcf9a' };
        for (const s of [-1, 1]) {
          const cs = [];
          for (let i = 0; i < 13; i++) {
            const u = hash(i * 7 + s * 3);
            cs.push([560 + s * (70 + 300 * dk * (.3 + u)), 884 - hash(i * 11 + s) * 48 * dk + impact * .5, (12 + 36 * hash(i * 5 + s * 9)) * gone * (.4 + dk * .8)]);
          }
          billow(x, cs, col, -s * .4, -.9);
        }
      }
      debris(g, { x: 560, y: 878, n: 60, t: impact / FPS, speed: 780, drag: 2.2, grav: 1000, ang: -Math.PI / 2, spread: 2.9, min: 3, max: 17, r0: 80, sx: 1.7, seed: 701, col: { base: '#3c2248', lit: '#a2607a', dark: '#1a0c24', rim: '#ffd9a0' } });
      steam(g, 704, 676, t, smooth(8, 30, impact));
    }
  });
  embers(g, { n: 190, t: t * 1.2 + 11, rise: 38, drift: 52, color: '#ffd68a', size: 6.5, seed: 99 });
  if (f >= LAND && f - LAND < 20) fx.waves.push({ x: 600, y: 940, r: 130 + (f - LAND) * 64, amp: 9 * (1 - (f - LAND) / 20), w: 52, sq: .3 });
  drawTitle(g, 66);
  if (f >= 66 && f < 84) fx.waves.push({ x: 1456, y: 520, r: (f - 66) * 75, amp: 26 * (1 - (f - 66) / 18), w: 52 });
  flashFX(g, 66, 6, [1, .92, .82], .55);
  fx.bars = Math.round(138 * E.io(inv(28, 62, f)));
  fx.diffuse = .3; fx.bloom = .8; fx.vig = .34;
  fx.ca = 1.6 + (f >= 66 ? 8 * Math.exp(-(f - 66) * .3) : 0);
  shake(fx, f, [[LAND, 40, .17], [66, 17, .24]], 141);
  flashFX(g, 0, 16, [1, .9, .72], 1);
  if (f > 112) fx.flash = [0, 0, 0, inv(112, 126, f)];
});
