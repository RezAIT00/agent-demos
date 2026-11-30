// shots_impact.js : the collision, from first touch to the world repainted
'use strict';

const CPT = [968, 546];                     // where the two fists meet
const AXIS = -.5;                           // direction of the punch (radians)
const GF_ROT = -2.18, GF_S = .9;
function fistAt(cx, cy, rot, s, lx = -3, ly = -428) {
  const c = Math.cos(rot), n = Math.sin(rot);
  return { x: cx - (lx * c - ly * n) * s, y: cy - (lx * n + ly * c) * s };
}
const SHATTER = makeShatter(CPT[0], CPT[1], 12);

// gold fractures that crawl from the point of contact up into the giant
const CR_DMG = [];
for (let i = 0; i < 11; i++) CR_DMG.push({ d: hash(i * 5.7) * .3, tree: crackTree(1200 + i * 11, 0, 0, -1.55 + i * .19 + hs(i) * .08, 340 + hash(i * 2.9) * 520, 2) });
function impactCracks(g, cx, cy, k, pal = ['#ff8a10', '#ffe468', '#ffffff'], w = 19) {
  if (k <= 0) return;
  const wedge = poly([[cx - 6, cy + 4], [cx - 90, cy - 430], [cx + 330, cy - 800], [cx + 1300, cy - 900], [cx + 1100, cy + 130], [cx + 260, cy + 300], [cx + 20, cy + 70]]);
  g.x.save(); g.e.save(); g.x.clip(wedge); g.e.clip(wedge);
  for (const c of CR_DMG) {
    const u = clamp((k - c.d) / .7);
    if (u <= 0) continue;
    drawCracks(g.x, g.e, c.tree.map(cr => ({ w: cr.w, pts: cr.pts.slice(0, Math.max(2, Math.ceil(cr.pts.length * u))).map(([a, b]) => [cx + a * Math.min(1.15, k), cy + b * Math.min(1.15, k)]) })), w * (.65 + .35 * Math.min(1.4, k)), 1, pal);
  }
  g.x.restore(); g.e.restore();
}

// the two bodies of the clash
function clashBodies(g, o) {
  const t = o.t || 0, rec = o.recoil || 0, push = o.push || 0;
  const cx = CPT[0] + 8 + rec * .82, cy = CPT[1] - 6 - rec * .57;
  const rot = o.fistRot === undefined ? GF_ROT : o.fistRot;
  const fp = fistAt(cx, cy, rot, GF_S);
  drawFist(g, { x: fp.x + (o.fjx || 0), y: fp.y + (o.fjy || 0), s: GF_S, rot, t, fire: o.fire === undefined ? 1 : o.fire, pal: o.fistPal || 'blood', glow: o.glow === undefined ? 1 : o.glow, wind: .35 });
  if (o.damage > 0) impactCracks(g, cx + (o.fjx || 0), cy + (o.fjy || 0), o.damage);
  drawHeroRig(g, POSE_PUNCH, { pal: o.heroPal || 'clash', t, x: push * .88 + (o.hjx || 0), y: -push * .48 + (o.hjy || 0), L: [.9, -.43], mouth: o.mouth, eyeGlow: 1 });
}

// the burning point itself: star, discs of compressed air, two colours of light fighting
function impactCore(g, cx, cy, o = {}) {
  const k = o.k === undefined ? 1 : o.k, f = o.f || 0, heat = o.heat === undefined ? 1 : o.heat;
  additive(g.e, () => {
    glow(g.e, cx - 90, cy + 50, 480 * k, '#18b8ff', .42 * k * heat);
    glow(g.e, cx + 110, cy - 70, 500 * k, '#ff1838', .42 * k * heat);
    glow(g.e, cx, cy, 120 * k, '#ffffff', .7 * k * heat);
  });
  burst(g.x, cx, cy, { n: 22, r0: 30 * k, r1: 108 * k, ex: 1.9, color: 'rgba(255,40,70,.82)', seed: on(f) + 1, rot: .2 });
  burst(g.x, cx, cy, { n: 20, r0: 24 * k, r1: 80 * k, ex: 1.8, color: '#8df2ff', seed: on(f) + 2 });
  burst(g.x, cx, cy, { n: 18, r0: 16 * k, r1: 50 * k, ex: 1.6, color: '#ffffff', seed: on(f) + 3, rot: .5 });
  burst(g.e, cx, cy, { n: 18, r0: 14 * k, r1: 56 * k, ex: 2.2, color: rgba('#ebfcff', .8 * heat), seed: on(f) + 4 });
  // pressure discs, standing square to the line of the punch
  for (const c of [g.x, g.e]) { c.save(); c.translate(cx, cy); c.rotate(AXIS + Math.PI / 2); }
  const rings = o.rings || [[150, 9, '#ffffff'], [262, 5, '#9defff'], [385, 3, '#ff7a8a']];
  const ringA = o.ringA === undefined ? 1 : o.ringA;
  rings.forEach(([R, w, col], i) => {
    const rr = R * k * (1 + .03 * hs(f * 3 + i));
    for (const [c, mul, a] of [[g.x, 1, .9 * ringA], [g.e, 2.4, .7 * ringA]]) {
      c.strokeStyle = rgba(col, a); c.lineWidth = w * mul; c.lineCap = 'round';
      c.beginPath(); c.ellipse((i - 1) * 16, 0, rr, rr * .23, 0, .12 + i, TAU - .35 + i); c.stroke();
    }
  });
  for (const c of [g.x, g.e]) c.restore();
  streak(g, cx, cy, 1250 * k, 11 * k, '#bff4ff', .6 * k * heat);
}
function clashLightning(g, cx, cy, step, amt = 1) {
  const r = rng(step * 31 + 7);
  const n = Math.round(6 * amt);
  for (let i = 0; i < n; i++) {
    const a = Math.PI - .5 + (r() - .5) * 2.6, l = 230 + r() * 560;
    arc(g, cx, cy, cx + Math.cos(a) * l, cy + Math.sin(a) * l, step * 13 + i, 3.2 + r() * 4.5, i % 3 ? '#35d4ff' : '#7a8cff');
  }
  for (let i = 0; i < n - 1; i++) {
    const a = -.55 + (r() - .5) * 2.8, l = 240 + r() * 620;
    blackBolt(g, cx, cy, cx + Math.cos(a) * l, cy + Math.sin(a) * l, step * 17 + i + 3, 5 + r() * 9, i % 3 ? '#ff1038' : '#ff5a14');
  }
}

// ---------- tools for hand-drawn impact frames ----------
const ART = newCanvas(), AX = ART.getContext('2d');
const TINT = newCanvas(), TX = TINT.getContext('2d');
const VOIDC = newCanvas(), VX = VOIDC.getContext('2d');
function renderArt(g, fn) {
  AX.reset(); VX.reset();

  fn({ x: AX, e: VX, s: S, t: g.t, f: g.f, fx: g.fx });
  return ART;
}
function tinted(src, color) {
  TX.globalCompositeOperation = 'source-over'; TX.clearRect(0, 0, W, H); TX.drawImage(src, 0, 0);
  TX.globalCompositeOperation = 'source-in'; TX.fillStyle = color; TX.fillRect(0, 0, W, H);
  TX.globalCompositeOperation = 'source-over';
  return TINT;
}
function silStamp(ctx, src, fillC, edgeC, ew = 7, ox = 0, oy = 0) {
  if (edgeC) {
    const e = tinted(src, edgeC);
    for (let i = 0; i < 10; i++) ctx.drawImage(e, ox + Math.cos(i / 10 * TAU) * ew, oy + Math.sin(i / 10 * TAU) * ew);
  }
  if (fillC) ctx.drawImage(tinted(src, fillC), ox, oy);
}
function inkStamp(ctx, src, filter, ox = 0, oy = 0) { ctx.save(); ctx.filter = filter; ctx.drawImage(src, ox, oy); ctx.restore(); }
const fistOnly = gg => { const fp = fistAt(CPT[0] + 8, CPT[1] - 6, GF_ROT, GF_S); drawFist(gg, { x: fp.x, y: fp.y, s: GF_S, rot: GF_ROT, t: 2.1, fire: 0, pal: 'night', glow: 1, wind: .35 }); };
const heroOnly = gg => drawHeroRig(gg, POSE_PUNCH, { pal: 'clash', t: 2.1, L: [.9, -.43] });

function splatter(ctx, cx, cy, color, seed, o = {}) {
  const r = rng(seed);
  for (let i = 0; i < (o.strokes || 70); i++) {
    const a = r() * TAU, r0 = (o.r0 || 60) + r() * 260, len = 60 + r() * r() * (o.len || 900), w = 4 + r() * r() * (o.w || 70);
    const bend = (r() - .5) * .22;
    const pts = [];
    for (let k = 0; k <= 8; k++) {
      const u = k / 8, d = r0 + len * u;
      pts.push([cx + Math.cos(a + bend * u) * d, cy + Math.sin(a + bend * u) * d]);
    }
    brush(ctx, pts, w, color, .04, .8, .55, seed + i);
  }
  ctx.fillStyle = color;
  for (let i = 0; i < (o.dots || 130); i++) {
    const a = r() * TAU, d = 120 + Math.pow(r(), .7) * 900, s = 1.5 + r() * r() * r() * 28;
    ctx.beginPath(); ctx.ellipse(cx + Math.cos(a) * d, cy + Math.sin(a) * d, s * 1.7, s * .75, a, 0, TAU); ctx.fill();
  }
}
// settings that keep a drawn frame crisp instead of glowing
function flatFX(fx) {
  fx.bars = 0; fx.bloom = .22; fx.diffuse = 0; fx.baseBloom = 0; fx.vig = .12; fx.grain = .075; fx.ca = 2.5; fx.sat = 1.1; fx.con = 1.06;
}

// =================================================================== 10. first touch
shot('touch', 4, g => {
  const f = g.f, fx = g.fx, x = g.x;
  flatFX(fx);
  x.fillStyle = '#000'; x.fillRect(0, 0, W, H);
  if (f < 2) {
    fx.bars = 138;
    const s = f ? 2.4 : 1;
    burst(x, CPT[0], CPT[1], { n: 4, r0: 4 * s, r1: 90 * s, longP: 1, ex: .8, color: '#ffffff', seed: 2, rot: .02 });
    x.fillStyle = '#ffffff'; x.fillRect(CPT[0] - 520 * s, CPT[1] - 1.5, 1040 * s, 3);
    flare(g, CPT[0], CPT[1], 90 * s, '#bff4ff', .9);
    fx.bloom = 1.3;
  } else {
    x.fillStyle = '#ffffff'; x.fillRect(0, 0, W, H);
    burst(x, CPT[0], CPT[1], { n: f === 2 ? 30 : 46, r0: f === 2 ? 70 : 150, r1: f === 2 ? 240 : 520, ex: 1.7, color: '#000000', seed: f * 9 });
    burst(x, CPT[0], CPT[1], { n: 16, r0: f === 2 ? 26 : 60, r1: f === 2 ? 80 : 190, ex: 1.4, color: '#ffffff', seed: f * 5 });
  }
});

// =================================================================== 11. the impact frames
shot('impact-frames', 22, g => {
  const f = g.f, fx = g.fx, x = g.x, [cx, cy] = CPT;
  flatFX(fx);
  const beat = Math.floor(f / 2);
  const paint = c => { x.fillStyle = c; x.fillRect(-400, -400, W + 800, H + 800); };
  const pushIn = z => { x.translate(cx, cy); x.scale(z, z); x.translate(-cx, -cy); };
  const sub = f % 2;
  x.save();
  if (beat === 0 || beat === 1) {             // A : white ink on black
    paint('#000');
    pushIn(1.02 + sub * .035 + (beat ? .06 : 0));
    radialLines(x, cx, cy, { n: 190, r0: 330, color: '#ffffff', seed: f * 3 + 1, w: .0055 });
    burst(x, cx, cy, { n: 52, r0: 110, r1: 330, ex: 1.5, color: '#ffffff', seed: f + 8 });
    const a = renderArt(g, fistOnly); silStamp(x, a, '#000000', '#ffffff', 11); inkStamp(x, a, 'grayscale(1) brightness(.92) contrast(14)');
    const b = renderArt(g, heroOnly); silStamp(x, b, '#000000', '#ffffff', 12); inkStamp(x, b, 'grayscale(1) brightness(.98) contrast(14)');
    splatter(x, cx, cy, '#ffffff', 40 + beat, { strokes: 26, w: 34, r0: 20, len: 520, dots: 70 });
    burst(x, cx, cy, { n: 20, r0: 30, r1: 110, ex: 1.6, color: '#000000', seed: f });
  } else if (beat === 2) {                    // B : black on white, one red wound
    paint('#ffffff');
    pushIn(1.12 + sub * .03);
    radialLines(x, cx, cy, { n: 150, r0: 380, color: '#000000', seed: f * 5 + 2, w: .007 });
    burst(x, cx, cy, { n: 40, r0: 150, r1: 420, ex: 1.35, color: '#ff0030', seed: 91 + f });
    silStamp(x, renderArt(g, fistOnly), '#000000', '#ffffff', 9);
    silStamp(x, renderArt(g, heroOnly), '#000000', '#ffffff', 10);
    burst(x, cx, cy, { n: 24, r0: 36, r1: 150, ex: 1.8, color: '#ffffff', seed: f * 7 });
    splatter(x, cx, cy, '#000000', 51 + sub, { strokes: 22, w: 46, r0: 150, dots: 90 });
  } else if (beat === 3) {                    // C : crimson field
    paint('#e3001c');
    pushIn(1.0 + sub * .05);
    radialLines(x, cx, cy, { n: 100, r0: 460, color: '#2a0004', seed: f * 11, w: .012 });
    silStamp(x, renderArt(g, fistOnly), '#0a0000', null);
    const b = renderArt(g, heroOnly); silStamp(x, b, '#0a0000', '#ffffff', 5);
    for (let i = 0; i < 11; i++) {
      const a = i / 11 * TAU + hs(f + i) * .3, l = 420 + hash(i + f) * 700;
      bolt(x, cx, cy, cx + Math.cos(a) * l, cy + Math.sin(a) * l, f * 7 + i, 30, '#000000', { branches: 2 });
      bolt(x, cx, cy, cx + Math.cos(a) * l, cy + Math.sin(a) * l, f * 7 + i, 13, '#ffffff', { branches: 2 });
    }
    burst(x, cx, cy, { n: 18, r0: 40, r1: 170, ex: 1.7, color: '#ffffff', seed: f + 4 });
  } else if (beat === 4) {                    // D : extreme close-up, black / gold / white
    paint('#050005');
    pushIn(2.7 + sub * .22);
    x.translate(sub * 8, -sub * 6);
    paint('#000');
    radialLines(x, cx, cy, { n: 90, r0: 120, r1: 1400, color: '#8a8a8a', seed: f * 3, w: .012 });
    const a = renderArt(g, fistOnly); silStamp(x, a, '#4a4a4a', '#ffffff', 3); inkStamp(x, a, 'grayscale(1) brightness(1.5) contrast(2.4)');
    const b = renderArt(g, heroOnly); silStamp(x, b, '#808080', '#000000', 4); inkStamp(x, b, 'grayscale(1) brightness(1.5) contrast(2.2)');
    for (let i = 0; i < 9; i++) bolt(x, cx, cy, cx + Math.cos(i * .75 + f) * 420, cy + Math.sin(i * .75 + f) * 300, f * 13 + i, 9, '#ffffff', { branches: 3 });
    burst(x, cx, cy, { n: 14, r0: 14, r1: 70, ex: 1.8, color: '#ffffff', seed: f });
    fx.mode = 1; fx.tones = ['#070006', '#ffc414', '#fffdf0']; fx.toneThr = [.24, .66];
  } else if (beat === 5) {                    // E : pure brush explosion
    paint(sub ? '#000000' : '#f6f2ea');
    pushIn(1.0 + sub * .16);
    splatter(x, cx, cy, sub ? '#f6f2ea' : '#050505', 77, { strokes: 150, w: 130, r0: 30, len: 1200, dots: 260 });
    splatter(x, cx, cy, '#ff1034', 78, { strokes: 34, w: 60, r0: 20, len: 640, dots: 50 });
    burst(x, cx, cy, { n: 30, r0: 100, r1: 250, ex: 1.3, color: '#00d8ff', seed: 12 });
    burst(x, cx, cy, { n: 22, r0: 56, r1: 150, ex: 1.4, color: '#ffffff', seed: 14 });
  } else if (beat === 6) {                    // F : the two wills as flat colour
    paint('#02000a');
    pushIn(1.08);
    radialLines(x, cx, cy, { n: 120, r0: 300, color: 'rgba(120,60,255,.5)', seed: f, w: .006 });
    const a = renderArt(g, fistOnly);
    silStamp(x, a, '#ff1468', null, 0, 26 + sub * 12, -18 - sub * 8); silStamp(x, a, '#3c0020', '#ff3c80', 9);
    inkStamp(x, a, 'grayscale(1) contrast(12) brightness(.5) sepia(1) saturate(30) hue-rotate(295deg) opacity(.55)');
    const b = renderArt(g, heroOnly);
    silStamp(x, b, '#00e4ff', null, 0, -20 - sub * 12, 14 + sub * 8); silStamp(x, b, '#00101c', '#8af8ff', 4);
    burst(x, cx, cy, { n: 36, r0: 80, r1: 310, ex: 1.8, color: '#ffffff', seed: f * 3 });
    burst(x, cx, cy, { n: 20, r0: 34, r1: 120, ex: 1.3, color: '#000000', seed: f * 5 });
  } else if (beat === 7) {                    // G : negative of the real drawing
    paintSky(g, { pal: 'blood', time: 40, moon: [300, 230, 150, 1], cloud: .6, hole: [cx, cy, 150, 1] });
    pushIn(1.2 + sub * .05);
    clashBodies(g, { t: 2.1 + sub * .1, fire: 1 });
    impactCore(g, cx, cy, { k: 1.25, f });
    clashLightning(g, cx, cy, f, 1.3);
    fx.mode = 3;
  } else if (beat === 8) {                    // H : linework only, with the scarf in spot red
    paint('#f2eee6');
    pushIn(1.05 + sub * .02);
    radialLines(x, cx, cy, { n: 130, r0: 520, color: '#0a0a0a', seed: 400 + sub, w: .0045 });
    splatter(x, cx, cy, '#0a0a0a', 88, { strokes: 40, w: 54, r0: 90, dots: 100 });
    const a = renderArt(g, fistOnly); silStamp(x, a, '#0a0a0a', '#0a0a0a', 5); inkStamp(x, a, 'grayscale(1) invert(1) brightness(.55) contrast(11) invert(1)');
    const b = renderArt(g, heroOnly); silStamp(x, b, '#0a0a0a', '#f2eee6', 8); inkStamp(x, b, 'grayscale(1) brightness(1.12) contrast(10)');
    const red = { base: '#ff0a28', shadow: '#a00018', line: '#0a0a0a', lw: 4 };
    ribbon(x, ribbonPts(560, 640, Math.PI + .3, 660, 2.1, { wave: .42, freq: 8, seed: 37 }), 82, 54, red, 2.1, 0);
    ribbon(x, ribbonPts(545, 658, Math.PI + .14, 520, 2.1, { wave: .42, freq: 8, seed: 31, phase: 2 }), 62, 40, red, 2.1, 2);
    burst(x, cx, cy, { n: 26, r0: 40, r1: 190, ex: 1.6, color: '#0a0a0a', seed: 6 + sub });
    burst(x, cx, cy, { n: 18, r0: 22, r1: 96, ex: 1.6, color: '#ffffff', seed: 9 + sub });
  } else {                                    // whiteout that falls into the held frame
    paint('#ffffff');
    if (f < 20) {
      burst(x, cx, cy, { n: 44, r0: 190, r1: 640, ex: 1.6, color: '#ff2a48', seed: f });
      burst(x, cx, cy, { n: 44, r0: 150, r1: 470, ex: 1.6, color: '#ffffff', seed: f + 1 });
    }
    fx.flash = [1, 1, 1, f >= 20 ? 1 : .15];
  }
  x.restore();
  const hit = [0, 4, 6, 8, 10, 12, 14, 16];
  shake(fx, f, hit.map(h => [h, 30, .55]), 71);
});

// =================================================================== 12. everything stops
shot('hitstop', 54, g => {
  const f = g.f, fx = g.fx, [cx, cy] = CPT;
  fx.bars = 0;
  const k = E.io(inv(0, 54, f));
  const strain = .45 + .55 * smooth(28, 53, f);
  const hold = on(f, 2);
  const jx = hs(f * 7.7) * 4.5 * strain, jy = hs(f * 9.1) * 3.5 * strain;
  const clothT = 6 + hold / FPS * .75;
  camera(g, { zoom: lerp(1.035, 1.19, k), px: cx, py: cy, rot: lerp(-.028, .018, k) }, () => {
    paintSky(g, { pal: 'blood', time: 40 + f * .004, moon: [300, 236, 152, 1], cloud: .62, hole: [cx, cy, 130 + 360 * E.out(inv(0, 40, f)) + f * 1.6, 1], stars: .15 });
    drawCity(g, 'blood', { depths: [0], dy: 205, mist: false });
    // rain hangs where it was when the fists met
    rain(g, { t: 31 + f * .0012, n: 330, z1: .55, freeze: 1, color: '#ffc2a8', alpha: .9 });
    radialLines(g.x, cx, cy, { n: 46, r0: 640, color: 'rgba(16,0,2,.42)', seed: on(f, 3) + 5, w: .007 });
    clashBodies(g, { t: clothT, damage: .24 + .5 * E.out(inv(2, 30, f)) + .3 * smooth(36, 54, f), fjx: -jx * 1.2, fjy: -jy * 1.2, hjx: jx, hjy: jy, push: 10 * smooth(30, 54, f), mouth: .8 + .2 * hash(hold) });
    // chips drifting off the knuckles, barely moving
    debris(g, { x: cx + 40, y: cy - 20, n: 64, t: .16 + f / FPS * .15, speed: 1500, drag: 1.5, ang: -.45, spread: 3.4, min: 3, max: 34, r0: 80, seed: 211, col: { base: '#2a040a', lit: '#8a1a14', dark: '#080001', rim: '#ffb060' } });
    debris(g, { x: cx - 30, y: cy + 20, n: 24, t: .2 + f / FPS * .2, speed: 900, drag: 1.5, ang: 2.5, spread: 2.2, min: 2, max: 13, r0: 90, seed: 223, col: { base: '#2a040a', lit: '#8a1a14', dark: '#080001', rim: '#bff4ff' } });
    clashLightning(g, cx, cy, hold, .72 + .55 * smooth(36, 54, f));
    impactCore(g, cx + jx, cy + jy, { k: .66 + .08 * hash(hold * 3) + .4 * smooth(42, 54, f), f, heat: .55 + .45 * Math.exp(-f * .14) + .5 * smooth(42, 54, f) });
    rain(g, { t: 31 + f * .0012, n: 80, z0: .6, freeze: 1, color: '#ffe0d0', alpha: .85 });
  });
  // space itself gives way
  const grow = 60 + 720 * E.outExpo(inv(1, 15, f)) + f * 3.2 + 1100 * E.in(inv(40, 54, f));
  drawShatter(g, SHATTER, grow, { color: '#ffffff', glow: '#ff4a6a', width: .68 });
  fx.shard = 15 + 16 * Math.exp(-f * .12) + 22 * smooth(42, 54, f);
  for (const f0 of [0, 13, 26, 38, 46]) {
    const q = (f - f0) / 15;
    if (q >= 0 && q < 1) fx.waves.push({ x: cx, y: cy, r: 70 + E.out(q) * 1050, amp: (f0 === 0 ? 52 : 24) * (1 - q), w: 48, sq: .88 });
  }
  fx.ca = 3.5 + 10 * Math.exp(-f * .16) + 6 * smooth(40, 54, f);
  fx.radial = .075 * Math.exp(-f * .16) + .028 * smooth(38, 54, f); fx.radC = CPT;
  fx.bloom = .68; fx.diffuse = .16; fx.baseBloom = .22; fx.vig = .5; fx.con = 1.1; fx.sat = 1.12;
  flashFX(g, 0, 7, [1, 1, 1], 1);
  // two single-frame negatives, like the heartbeat of the blow
  if (f === 13 || f === 38) { fx.mode = 3; }
  if (f === 14 || f === 39) { fx.mode = 1; fx.tones = ['#050000', '#d8001c', '#fff4ec']; fx.toneThr = [.27, .62]; }
  shake(fx, f, [[0, 38, .075]], 81);
  const rumble = 3 + 15 * Math.pow(inv(18, 54, f), 2);
  fx.shake[0] += (f % 2 ? 1 : -1) * rumble * .8; fx.shake[1] += hs(f * 2.2) * rumble * .6;
  fx.zoom *= 1 + rumble / 900;
});

// =================================================================== 13. knuckles into stone
shot('bite', 32, g => {
  const f = g.f, t = g.t, fx = g.fx;
  fx.bars = 0;
  const sink = 30 * E.outExpo(inv(0, 5, f)) + 74 * E.in2(inv(12, 30, f));
  const cx = 1086 + sink, cy = 548;
  const jx = hs(f * 6.1) * (3 + f * .24), jy = hs(f * 8.3) * (3 + f * .2);
  const grow = .16 + .3 * E.out(inv(0, 9, f)) + .64 * E.in2(inv(11, 31, f));
  camera(g, { zoom: lerp(1.06, 1.2, E.io(inv(0, 32, f))), px: cx, py: cy, rot: lerp(.07, .035, inv(0, 32, f)) }, () => {
    g.x.fillStyle = radial(g.x, cx, cy, 40, 1500, [[0, '#c8101c'], [.4, '#5a0210'], [1, '#0c0002']]);
    g.x.fillRect(-500, -500, W + 1000, H + 1000);
    radialLines(g.x, cx, cy, { n: 120, r0: 420, color: 'rgba(0,0,0,.62)', seed: on(f) + 111, w: .011 });
    radialLines(g.x, cx, cy, { n: 36, r0: 520, color: 'rgba(255,170,90,.4)', seed: on(f) + 131, w: .004 });
    // the rock face caves in around the knuckles
    drawBiteRock(g, { cx: cx - sink * .55 + jx * .4, cy: cy + jy * .4, grow });
    const lip = [];
    for (let i = 0; i <= 18; i++) {
      const a = -1.75 + i / 18 * 3.5, rr = (110 + sink * 1.1) * (1 + hs(i * 3 + on(f, 4)) * .12) * (i % 2 ? 1.22 : .9);
      lip.push([cx + Math.cos(a) * rr * .55 - 20, cy + Math.sin(a) * rr * 1.25, 1]);
    }
    const dent = poly(lip.concat([[cx - 40, cy + 120, 1], [cx - 40, cy - 120, 1]]));
    fill(g.x, dent, 'rgba(14,0,2,.82)');
    stroke(g.x, dent, '#ffd070', 6); stroke(g.e, dent, 'rgba(255,150,30,.8)', 13);
    drawBiteHand(g, { cx: cx + jx, cy: cy + jy, t: 3 + t * 1.1, pal: 'blood' });
    // slabs prised off the knuckle
    debris(g, { x: cx + 20, y: cy, n: 52, t: .04 + t * .62, speed: 1250, drag: 1.2, ang: Math.PI * 0 - .1, spread: 4.4, min: 5, max: 70, r0: 120, grav: 120, stagger: .35, seed: 311, col: { base: '#26040a', lit: '#9a2416', dark: '#0a0001', rim: '#ffd27a' } });
    // sparks
    const r = rng(on(f) * 3 + 9);
    for (let i = 0; i < 70; i++) {
      const a = (r() - .5) * 4.4, d = 90 + r() * 620, len = 26 + r() * 170;
      const p0 = [cx + Math.cos(a) * d, cy + Math.sin(a) * d], p1 = [cx + Math.cos(a) * (d + len), cy + Math.sin(a) * (d + len)];
      ink(g.x, [p0, p1], 3 + r() * 4, r() < .5 ? '#fff6c8' : '#ffb020', .1, .8);
      ink(g.e, [p0, p1], 6 + r() * 5, 'rgba(255,170,40,.75)', .1, .8);
    }
    additive(g.e, () => { glow(g.e, cx + 6, cy, 180 + 150 * grow, '#ffb030', .34); glow(g.e, cx + 10, cy, 56, '#ffffff', .4); });
    burst(g.x, cx + 8, cy, { n: 14, r0: 12, r1: 50 + 22 * hash(on(f)), ex: 2.1, color: '#fffbe8', seed: on(f) + 51, sy: 1.5 });
    for (let i = 0; i < 5; i++) {
      const a = Math.PI + (hash(i * 3 + on(f)) - .5) * 3.4, l = 220 + hash(i + on(f) * 2) * 420;
      arc(g, cx, cy, cx + Math.cos(a) * l, cy + Math.sin(a) * l, on(f) * 23 + i, 3 + hash(i) * 3, '#35d4ff');
    }
  });
  for (const f0 of [0, 11, 20, 27]) {
    const q = (f - f0) / 11;
    if (q >= 0 && q < 1) fx.waves.push({ x: cx, y: cy, r: 40 + E.out(q) * 900, amp: 34 * (1 - q), w: 46, sq: 1.5 });
  }
  fx.ca = 3 + 9 * smooth(18, 32, f) + 7 * Math.exp(-f * .3);
  fx.radial = .007 + .055 * smooth(25, 32, f) + .06 * Math.exp(-f * .35); fx.radC = [cx, cy];
  fx.vig = .5; fx.con = 1.1; fx.bloom = .72; fx.diffuse = .16;
  flashFX(g, 0, 4, [1, .92, .8], .8);
  if (f === 18 || f === 19) { fx.mode = 1; fx.tones = f === 18 ? ['#060000', '#e00020', '#ffffff'] : ['#fff4e8', '#12000a', '#ff0a30']; fx.toneThr = [.3, .66]; }
  shake(fx, f, [[0, 26, .2], [11, 22, .17], [20, 30, .1], [27, 24, .1]], 91);
});

// =================================================================== 14. everything he has
shot('scream', 28, g => {
  const f = g.f, t = g.t, fx = g.fx;
  fx.bars = 0;
  if (f >= 20 && f < 25) {                       // a flash of the eye, burning
    camera(g, { zoom: 1.34 + (f - 20) * .035, px: 1058, py: 565, rot: -.04 }, () => {
      drawEye(g, { t: 9 + t, open: 1.16, ignite: 1, reflect: .25, wind: 1.5, brow: 30, pal: 'blood' });
      dirLines(g.x, 0, { n: 40, color: 'rgba(255,240,214,.55)', t, speed: 9000, len: 520, w: 5, seed: 12 });
    });
    streak(g, 1070, 566, 1800, 30, '#5ff0ff', .9);
    fx.ca = 12; fx.radial = .05; fx.radC = [1058, 565];
    if (f === 20) fx.mode = 3;
    shake(fx, f, [[20, 26, .2]], 99);
    return;
  }
  const alt = f % 6 < 3;
  camera(g, { zoom: lerp(1.04, 1.17, E.out(inv(0, 28, f))) + (f >= 25 ? .12 : 0), px: 1100, py: 520, x: lerp(70, -10, E.out(inv(0, 28, f))), rot: -.03 }, () => {
    g.x.fillStyle = radial(g.x, 1800, 480, 60, 1900, [[0, '#ffcf8a'], [.16, '#ff3418'], [.45, '#86040f'], [1, '#140002']]);
    g.x.fillRect(-500, -500, W + 1000, H + 1000);
    dirLines(g.x, Math.PI + .05, { n: 62, color: alt ? 'rgba(8,0,2,.8)' : 'rgba(30,0,4,.66)', t, speed: 8600, len: 780, w: 18, seed: 31 });
    dirLines(g.x, Math.PI + .05, { n: 30, color: 'rgba(255,190,130,.5)', t, speed: 12000, len: 600, w: 6, seed: 33 });
    drawProfile(g, { t: 4 + t * 1.1, mouth: .5 + .6 * E.out(inv(2, 11, f)) + .06 * hs(on(f)) });
    embers(g, { n: 150, t: t * 3, rise: 0, drift: -1500, color: '#ffb050', size: 9, seed: 61 });
    dirLines(g.x, Math.PI + .05, { n: 12, color: 'rgba(255,232,206,.62)', t, speed: 15000, len: 900, w: 9, seed: 35 });
    additive(g.e, () => glow(g.e, 2000, 420, 900, '#ff8a3a', .45 + .4 * smooth(18, 28, f)));
  });
  fx.ca = 4.5 + 5 * smooth(20, 28, f);
  fx.radial = .022 + .07 * smooth(23, 28, f); fx.radC = [1700, 500];
  fx.con = 1.1; fx.vig = .48; fx.haze = 3;
  flashFX(g, 0, 3, [1, 1, 1], .65);
  if (f >= 26) fx.flash = [1, .96, .9, f === 26 ? .5 : .92];
  shake(fx, f, [[0, 18, .05, 6], [11, 14, .02, 20]], 95);
});

// =================================================================== 15. black flash
shot('breakthrough', 18, g => {
  const f = g.f, fx = g.fx, x = g.x, [cx, cy] = CPT;
  flatFX(fx);
  const beat = Math.floor(f / 2);
  const zoomTo = z => { for (const c of [x, g.e]) { c.translate(cx, cy); c.scale(z, z); c.translate(-cx, -cy); } };
  x.save(); g.e.save();
  const bolts = (n, w, edge, seed) => {
    for (let i = 0; i < n; i++) {
      const a = i / n * TAU + hs(seed + i) * .35, l = 380 + hash(seed * 3 + i) * 820;
      blackBolt(g, cx, cy, cx + Math.cos(a) * l, cy + Math.sin(a) * l, seed * 19 + i, w * (.5 + hash(i + seed) * .9), edge);
    }
  };
  const paint = c => { x.fillStyle = c; x.fillRect(-400, -400, W + 800, H + 800); };
  if (beat === 0) {
    zoomTo(1.3);
    paintSky(g, { pal: 'void', time: 41, moonA: 0, moon: [300, 236, 150, 1], cloud: .5 });
    clashBodies(g, { t: 7, damage: 1.15, push: 26 });
    impactCore(g, cx, cy, { k: .55, f });
    bolts(12, 30, '#ff0a34', 3);
    fx.bloom = .9;
  } else if (beat === 1) {
    zoomTo(1.42 + (f % 2) * .04);
    paint('#000');
    const a = renderArt(g, fistOnly); silStamp(x, a, '#000', '#ff0028', 6); inkStamp(x, a, 'grayscale(1) brightness(1.1) contrast(9)');
    const b = renderArt(g, heroOnly); silStamp(x, b, '#000', '#ff0028', 7); inkStamp(x, b, 'grayscale(1) brightness(1.1) contrast(9)');
    bolts(14, 34, '#ff0028', 7);
    burst(x, cx, cy, { n: 26, r0: 34, r1: 150, ex: 1.8, color: '#ffffff', seed: f });
    fx.mode = 1; fx.tones = ['#030000', '#e6002a', '#ffffff']; fx.toneThr = [.18, .72];
  } else if (beat === 2) {
    zoomTo(1.22);
    paint('#ffffff');
    radialLines(x, cx, cy, { n: 120, r0: 330, color: '#000', seed: f * 9, w: .008 });
    silStamp(x, renderArt(g, fistOnly), '#e6002a', '#000', 9);
    silStamp(x, renderArt(g, heroOnly), '#000', '#e6002a', 9);
    bolts(11, 42, '#ff0028', 11 + f);
  } else if (beat === 3) {
    zoomTo(1.75 + (f % 2) * .12);
    paint('#d0001c');
    silStamp(x, renderArt(g, fistOnly), '#000', null);
    const b = renderArt(g, heroOnly); silStamp(x, b, '#ffffff', '#000', 5);
    bolts(16, 34, '#000000', 17 + f);
    burst(x, cx, cy, { n: 30, r0: 40, r1: 210, ex: 1.7, color: '#000', seed: f });
    burst(x, cx, cy, { n: 18, r0: 18, r1: 90, ex: 1.7, color: '#fff', seed: f + 2 });
  } else if (beat === 4) {
    zoomTo(1.1);
    paintSky(g, { pal: 'blood', time: 43, moon: [300, 236, 150, 1], cloud: .62, hole: [cx, cy, 620, 1] });
    clashBodies(g, { t: 7.6, damage: 1.35, push: 52 });
    bolts(13, 36, '#ff0a34', 23);
    impactCore(g, cx, cy, { k: 1.4, f });
    drawShatter(g, SHATTER, 2600, { color: '#ffffff', glow: '#ff3050', width: 1.3 });
    fx.shard = 52; fx.bloom = 1.1;
    if (f % 2) fx.mode = 2;
  } else if (beat === 5) {
    paint(f % 2 ? '#ffffff' : '#000000');
    splatter(x, cx, cy, f % 2 ? '#000000' : '#ffffff', 99 + f, { strokes: 130, w: 96, r0: 70, len: 1300, dots: 200 });
    bolts(9, 36, '#ff0028', 41 + f);
    burst(x, cx, cy, { n: 40, r0: 130, r1: 330, ex: 1.6, color: '#fff', seed: f });
  } else if (beat === 6) {
    // the instant of release: a single thin line, then nothing but light
    paint('#000');
    x.fillStyle = '#fff'; x.fillRect(-400, cy - 3 - (f % 2) * 14, W + 800, 6 + (f % 2) * 28);
    burst(x, cx, cy, { n: 4, r0: 14, r1: 420 + (f % 2) * 300, longP: 1, ex: 1.2, color: '#fff', seed: 4, rot: .02 });
    flare(g, cx, cy, 300, '#ffd0a0', 1);
    fx.bloom = 1.4;
  } else {
    paint('#ffffff');
    fx.flash = [1, 1, 1, 1];
  }
  x.restore(); g.e.restore();
  shake(fx, f, [[0, 40, .4], [4, 34, .4], [8, 52, .22]], 101);
});

// =================================================================== 16. release : the colour of the world changes
const DAWN_MAP = ['#1c0330', '#a80e5a', '#ff8420', '#fff3c4'];
shot('release', 52, g => {
  const f = g.f, t = g.t, fx = g.fx, [cx, cy] = CPT;
  fx.bars = 0;
  const burstK = E.outExpo(inv(0, 26, f));
  const rec = 36 + 285 * E.out(inv(0, 52, f));
  const push = 60 + 96 * burstK + f * .5;
  const z = lerp(1.3, 1.0, E.outExpo(inv(0, 30, f))) + inv(30, 52, f) * .035;
  const hx = cx + push * .88, hy = cy - push * .48;
  camera(g, { zoom: z, px: cx, py: cy, rot: .045 * Math.exp(-f * .07) }, () => {
    paintSky(g, { pal: 'blood', time: 44 + t * 5, moon: [300, 236, 152, 1], cloud: .64, hole: [cx, cy, 480 + 520 * burstK + f * 4, 1], rays: .5 * smooth(6, 30, f), rayC: [cx, cy], rayCol: '#ffb060' });
    drawCity(g, 'blood', { depths: [0], dy: 205 + 14 * hs(f) * Math.exp(-f * .08), mist: false });
    rain(g, { t: 31 + t * .25, n: 340, freeze: Math.max(0, 1 - f * .07), color: '#ffd8b0', blast: { x: cx, y: cy, r: 90 + f * 74 } });
    clashBodies(g, { t: 8 + t * 1.5, damage: 1.45 + f * .004, push, recoil: rec, fistRot: GF_ROT + .19 * E.out(inv(0, 52, f)), glow: 1, fire: Math.max(0, 1 - f * .045), mouth: 1, fjx: hs(f * 4) * 9 * Math.exp(-f * .06), fjy: hs(f * 6) * 9 * Math.exp(-f * .06) });
    // the knuckles burst
    debris(g, { x: cx + 150, y: cy - 90, n: 150, t: t * .8 + .03, speed: 2300, drag: 1.7, ang: -.58, spread: 2.5, min: 5, max: 92, r0: 60, grav: 90, seed: 411, col: { base: '#2c060c', lit: '#a02a14', dark: '#090001', rim: '#ffd98a' } });
    debris(g, { x: cx, y: cy, n: 90, t: t * .8 + .03, speed: 1700, drag: 1.8, min: 3, max: 34, r0: 50, seed: 433, col: { base: '#2c060c', lit: '#a02a14', dark: '#090001', rim: '#fff0c0' } });
    // a lance of force straight through the giant
    const beam = Math.exp(-f * .055) * (.55 + .45 * smooth(0, 7, f));
    for (const [wd, col, a] of [[250, '#ff2a50', .5], [140, '#ffc14a', .75], [58, '#ffffff', .95]]) {
      const pts = [[cx - 20, cy + 10], [cx + 420, cy - 225], [cx + 1000, cy - 538], [cx + 1800, cy - 970]];
      brush(g.e, sample(pts), wd * beam * (1 + .12 * hs(f * 3)), rgba(col, a * beam), .08, .1, .3, f);
      if (wd < 100) brush(g.x, sample(pts), wd * beam * .7, rgba(col, a * beam), .08, .1, .3, f + 3);
    }
    impactCore(g, hx, hy, { k: .92 * Math.exp(-f * .05) + .3, heat: .45 + .55 * smooth(2, 16, f), f, ringA: Math.exp(-f * .075), rings: [[170 + f * 15, 9, '#ffffff'], [120 + f * 33, 5, '#ffd070'], [60 + f * 52, 3, '#ff4a6a']] });
    if (f < 30) clashLightning(g, hx, hy, on(f), 1.5 - f * .04);
    embers(g, { n: Math.floor(60 + 200 * inv(0, 20, f)), t: t * 4 + 3, rise: 160, drift: 150, color: '#ffc45a', size: 8, seed: 71 });
  });
  if (f < 16) {
    drawShatter(g, SHATTER, 2600, { color: '#ffffff', glow: '#ffb050', width: 1.25 * (1 - f / 16), disp: 90 });
    fx.shard = 62 * Math.pow(1 - f / 16, 1.4);
  }
  for (const [f0, amp, life] of [[0, 125, 30], [7, 85, 28], [16, 60, 28], [29, 34, 22]]) {
    const q = (f - f0) / life;
    if (q >= 0 && q < 1) fx.waves.push({ x: cx, y: cy, r: 50 + E.out(q) * 1900, amp: amp * (1 - q), w: 85 + q * 60, sq: .82 });
  }
  // everything the wave has crossed is repainted
  fx.cw = [cx, cy, 2500 * E.io(inv(4, 31, f)), 1];
  fx.cwPal = DAWN_MAP;
  fx.ca = 3 + 18 * Math.exp(-f * .13);
  fx.radial = .15 * Math.exp(-f * .17) + .008; fx.radC = CPT;
  fx.bloom = .55 + .35 * smooth(3, 18, f); fx.diffuse = .1 + .12 * smooth(3, 18, f); fx.baseBloom = .2; fx.vig = .38; fx.con = 1.08;
  flashFX(g, 0, 5, [1, 1, 1], 1);
  shake(fx, f, [[0, 70, .085], [7, 34, .12], [16, 24, .12]], 111);
  if (f >= 49) fx.flash = [1, .93, .78, (f - 48) / 3.4];
});
