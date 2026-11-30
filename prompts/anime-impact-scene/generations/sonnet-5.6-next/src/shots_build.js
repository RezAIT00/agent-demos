// shots_build.js : everything before the two fists meet
'use strict';

const sec = f => f / FPS;
function paintSky(g, o) { g.x.drawImage(g.sky(o), 0, 0); }
function flashFX(g, f0, len, color = [1, 1, 1], a = 1) {
  const k = g.f - f0;
  if (k >= 0 && k < len) g.fx.flash = [...color, a * Math.pow(1 - k / len, 1.7)];
}
function wash(ctx, color, a) { ctx.fillStyle = rgba(color, a); ctx.fillRect(-400, -400, W + 800, H + 800); }

// =================================================================== 1. the city, and what rises behind it
shot('establish', 108, g => {
  const f = g.f, t = g.t, fx = g.fx;
  const k = E.io(inv(0, 100, f));
  const bolt1 = f >= 46 && f < 58 ? [1, .25, .85, .5, .62, .3, .4, .18, .22, .1, .08, .04][f - 46] : 0;
  const rise = E.io(inv(38, 98, f));
  const pal = { pal: 'night', pal2: 'omen', palMix: smooth(54, 100, f) };
  camera(g, { zoom: lerp(1.11, 1.0, k), y: lerp(34, 0, k) }, () => {
    paintSky(g, { ...pal, time: t, moon: [1390, 300, 176, 1], cloud: .54, flash: bolt1, pan: [t * 9, lerp(-60, 0, k)] });
    drawCity(g, 'night', { depths: [0], px: lerp(30, -20, k), py: lerp(-40, 0, k), dy: -20 });
    if (bolt1 > .2) { arc(g, 300, -40, 520, 690, 4411 + (f >> 1), 7, '#7ab8ff'); }
    if (f >= 40) {
      const eye = smooth(86, 91, f);
      drawColossus(g, { x: 590, y: lerp(1330, 588, rise), s: .6, t, eye, glow: lerp(.18, .85, smooth(80, 100, f)), mouth: 0, pal: 'night', noMane: false });
      // distance haze keeps it huge and far away
      g.x.fillStyle = lin(g.x, 0, 420, 0, 960, [[0, 'rgba(46,70,128,0)'], [.22, 'rgba(46,70,128,.12)'], [1, 'rgba(52,86,140,.86)']]);
      g.x.fillRect(-100, 420, W + 200, 800);
    }
    drawCity(g, 'night', { depths: [1], px: lerp(60, -34, k), py: lerp(-90, 0, k), dy: -4 });
    rain(g, { t: t * .95, n: 300, z1: .45, alpha: .7 });
    drawCity(g, 'night', { depths: [2], px: lerp(110, -52, k), py: lerp(-170, 0, k), dy: 42 });
    drawLedge(g, 1450 - k * 40, 826 - lerp(-84, 0, k), .86, 'night');
    drawHeroBack(g, { x: 1452 - k * 40, y: 812 - lerp(-84, 0, k), s: .47, t, pal: 'night', wind: .12 });
  });
  rain(g, { t, n: 360, z0: .35 });
  shake(fx, f, [[47, 7, .12], [60, 5, .02, 34]], 3);
  fx.flash = [.82, .9, 1, bolt1 > .8 ? .4 : 0];
  flashFX(g, 87, 7, [1, .35, .1], .22);
  fx.diffuse = .28;
  const fade = 1 - smooth(0, 20, f);
  if (fade > 0) fx.flash = [0, 0, 0, fade];
});

// =================================================================== 2. the face of it
shot('colossus', 60, g => {
  const f = g.f, t = g.t, fx = g.fx;
  const roar = smooth(24, 31, f) * (1 - .12 * smooth(52, 60, f));
  const push = E.io(inv(0, 60, f));
  const jitter = roar * hs(f * 3.1) * 7;
  camera(g, { zoom: lerp(1.035, 1.14, push) + .05 * E.outExpo(inv(24, 40, f)), py: 470, rot: lerp(-.025, .012, push) }, () => {
    paintSky(g, { pal: 'omen', time: t + 4, moon: [1560, 250, 150, 1], cloud: .6, pan: [t * 16, 0] });
    drawColossus(g, { x: 960 + jitter, y: lerp(556, 522, push), s: .8, t: t + roar * f * .03, eye: smooth(2, 7, f), third: smooth(10, 14, f), mouth: roar, glow: .55 + .45 * roar, pal: 'night', wind: roar * .1 * hs(f * 7) });
    if (roar > .1) {
      additive(g.e, () => glow(g.e, 960, lerp(556, 522, push) + 190, 520 * roar, '#ff4a10', .32 * roar));
      embers(g, { n: 120, t: t * 5.5, rise: 190, drift: 90, color: '#ff7a2a', size: 7, seed: 3, a: roar });
    }
  });
  rain(g, { t, n: 430, blast: roar > .05 ? { x: 960, y: 690, r: 40 + E.out(inv(24, 50, f)) * 1500 } : null });
  for (const f0 of [25, 33, 41, 49]) {
    const k = (f - f0) / 20;
    if (k > 0 && k < 1) fx.waves.push({ x: 960, y: 700, r: 60 + E.out(k) * 1300, amp: 30 * (1 - k), w: 55, sq: .85 });
  }
  if (roar > .05) {
    additive(g.e, () => radialLines(g.e, 960, 660, { n: 70, r0: 640, color: `rgba(255,120,80,${.17 * roar})`, seed: on(f) + 3, w: .006 }));
    fx.radial = .035 * roar * (f % 4 < 2 ? 1 : .55);
    fx.radC = [960, 640]; fx.ca = 1.6 + 5 * roar;
    fx.gain = [1 + .14 * roar, 1 - .05 * roar, 1 - .1 * roar];
  }
  flashFX(g, 3, 8, [1, .42, .1], .38);
  flashFX(g, 25, 5, [1, .55, .3], .4);
  shake(fx, f, [[3, 9, .2], [25, 25, .045, 20]], 11);
});

// =================================================================== 3. the eye
shot('eye', 58, g => {
  const f = g.f, t = g.t, fx = g.fx;
  // narrowed -> closes -> snaps open and ignites
  let open = .8 + .015 * Math.sin(t * 8);
  if (f >= 24) open = lerp(.8, .03, E.in2(inv(24, 29, f)));
  if (f >= 34) open = lerp(.03, 1.13, E.back(inv(34, 39, f)));
  const ig = smooth(35, 39, f);
  const z = lerp(1.0, 1.09, E.io(inv(0, 34, f))) + .1 * E.outExpo(inv(35, 46, f)) + inv(46, 58, f) * .035;
  camera(g, { zoom: z, px: 1058, py: 565 }, () => {
    drawEye(g, { t, open, ignite: ig, reflect: 1 - ig * .35, wind: smooth(35, 40, f) * (1 - .4 * inv(40, 58, f)), brow: (1 - open) * 18 + ig * 10, dx: f < 22 ? Math.round(hs(Math.floor(f / 5)) * 5) : 0 });
  });
  rain(g, { t: t * .5, n: 70, z0: .5, alpha: .55 });
  if (f >= 35) {
    const k = f - 35;
    streak(g, 1100, 560, 1500, 22 * Math.exp(-k * .09) + 3, '#35dcff', Math.exp(-k * .085));
    if (k < 20) fx.waves.push({ x: 1058, y: 565, r: 100 + k * 95, amp: 20 * (1 - k / 20), w: 60 });
    fx.radial = .11 * Math.exp(-k * .35); fx.radC = [1058, 565];
    fx.ca = 1.6 + 16 * Math.exp(-k * .3);
  }
  flashFX(g, 35, 7, [.62, .96, 1], .72);
  shake(fx, f, [[35, 22, .24]], 7);
  fx.diffuse = .3; fx.vig = .55;
  if (f < 6) fx.flash = [0, 0, 0, 1 - f / 6];
});

// =================================================================== 4. the fist closes
shot('clench', 42, g => {
  const f = g.f, t = g.t, fx = g.fx;
  const close = .66 + .05 * smooth(0, 7, f) + .29 * E.in2(inv(8, 15, f));
  const hit = f >= 17, k = f - 17;
  const jit = hit ? 5 * Math.exp(-k * .05) : 0;
  camera(g, { zoom: lerp(1.05, 1.15, E.io(inv(0, 42, f))) + (hit ? .07 * Math.exp(-k * .2) : 0), rot: lerp(.045, -.02, inv(0, 42, f)) }, () => {
    paintSky(g, { pal: 'night', time: t + 8, moonA: 0, moon: [1560, 160, 150, 1], cloud: .6, pan: [t * 40, 0] });
    if (hit) {
      wash(g.x, '#020616', .45);
      aura(g, 950, 470, 430, 430, t, { len: .95 * E.outExpo(clamp(k / 8)), n: 38, a: .55, solid: .42 });
      radialLines(g.x, 950, 470, { n: 85, r0: 640, color: 'rgba(150,225,255,.32)', seed: on(f), w: .005 });
    }
    rain(g, { t, n: 260, z1: .6 });
    {
      const kx = 1085 + hs(f * 3) * jit, ky = 268 + hs(f * 5) * jit;
      const squeeze = 1.17 * (1 + .03 * (1 - close) - (hit ? .035 * Math.exp(-k * .4) : 0));
      for (const c of [g.x, g.e]) { c.save(); c.translate(kx, ky); c.rotate(-1.19 + (1 - close) * .09); c.translate(-kx, -ky); }
      drawBiteHand(g, { cx: kx, cy: ky, s: squeeze, t: t * 1.1 + (hit ? k * .02 : 0), pal: 'night', rim: '#cdfaff', open: clamp((1 - close) / .34) });
      for (const c of [g.x, g.e]) c.restore();
    }
    if (hit) {
      const r = rng(on(f) * 13 + 5);
      for (let i = 0; i < 6; i++) {
        const a = r() * TAU, x0 = 960 + Math.cos(a) * (90 + r() * 200), y0 = 480 + Math.sin(a) * (90 + r() * 220), l = 150 + r() * 330;
        arc(g, x0, y0, x0 + Math.cos(a + r() - .5) * l, y0 + Math.sin(a + r() - .5) * l, on(f) * 7 + i, 3.4 + r() * 3.5);
      }
    } else if (f > 8) {
      for (let i = 0; i < 3; i++) arc(g, 760 + i * 150, 330 + (i % 2) * 250, 840 + i * 190 + hs(f + i) * 90, 420 + hs(f * 2 + i) * 200, f * 11 + i, 2.2, '#4fd8ff');
    }
  });
  rain(g, { t, n: 220, z0: .45, blast: hit ? { x: 955, y: 480, r: 80 + E.outExpo(clamp(k / 14)) * 780 + k * 6 } : null });
  if (hit && k < 18) fx.waves.push({ x: 955, y: 470, r: 110 + E.out(k / 18) * 1250, amp: 42 * (1 - k / 18), w: 55 });
  flashFX(g, 17, 5, [.75, .97, 1], .56);
  fx.ca = 1.6 + (hit ? 14 * Math.exp(-k * .22) : 0);
  fx.radial = hit ? .09 * Math.exp(-k * .3) : 0; fx.radC = [955, 480];
  shake(fx, f, [[17, 28, .17]], 21);
});

// =================================================================== 5. the mountain comes down
shot('descent', 52, g => {
  const f = g.f, t = g.t, fx = g.fx;
  const raise = E.out(inv(0, 24, f)), drop = E.in(inv(28, 50, f));
  const hang = f >= 22 && f < 30 ? 1 : 0;
  const s = lerp(.34, .5, raise) + drop * 2.9;
  const x = lerp(1180, 1000, raise) - drop * 20 + hang * hs(f * 9) * 5;
  const y = lerp(1400, 520, raise) + drop * 640;
  camera(g, { zoom: 1.04 + drop * .1, py: 380, rot: lerp(.03, -.04, inv(0, 52, f)) }, () => {
    paintSky(g, { pal: 'omen', time: t + 12, moon: [420, 240, 165, 1], cloud: .62, pan: [0, lerp(40, -30, raise)] });
    drawColossus(g, { x: 560, y: 760 + drop * 80, s: .5, t, eye: 1, mouth: .25 + .6 * smooth(28, 34, f), glow: .8, pal: 'night' });
    g.x.fillStyle = lin(g.x, 0, 300, 0, 1000, [[0, 'rgba(46,12,40,.12)'], [1, 'rgba(46,12,40,.66)']]);
    g.x.fillRect(-200, 0, W + 400, H + 200);
    drawCity(g, 'night', { depths: [1], dy: 150 + drop * 120 });
    drawFist(g, { x, y, s, t: t * (1 + drop), rot: lerp(.34, -.04, raise) - drop * .1, fire: .35 + .65 * smooth(8, 30, f), glow: .7 + .3 * raise });
    if (drop > .03) {
      additive(g.e, () => radialLines(g.e, x, y - 120 * s, { n: 80, r0: 560 * (1 - drop * .4), color: `rgba(255,96,50,${.4 * drop})`, seed: on(f) + 77, w: .007 }));
      radialLines(g.x, x, y - 100 * s, { n: 55, r0: 620 * (1 - drop * .35), color: `rgba(10,0,6,${.72 * drop})`, seed: on(f) + 21, w: .011 });
    }
    embers(g, { n: 90, t: t * 3, rise: -240, color: '#ff6a2a', size: 8, seed: 9, a: .85 });
  });
  rain(g, { t, n: 420, slant: -.22 - drop * .5, blast: drop > .1 ? { x, y: y - 200 * s, r: 120 + drop * 900 } : null });
  fx.radial = .12 * drop; fx.radC = [x, y - 160 * s];
  fx.ca = 1.6 + 9 * drop;
  fx.gain = [1 + .16 * drop, 1 - .1 * drop, 1 - .16 * drop];
  shake(fx, f, [[2, 6, .03, 18], [28, 8, -.045, 0]], 31);
  fx.vig = .36 + .4 * drop;
  if (f >= 50) fx.flash = [0, 0, 0, f === 50 ? .6 : 1];
});

// =================================================================== 6. take-off
shot('launch', 34, g => {
  const f = g.f, t = g.t, fx = g.fx;
  const go = sec(17), after = Math.max(0, t - go);
  camera(g, { zoom: 1.1 - .05 * inv(0, 17, f) + (f >= 17 ? .03 : 0), py: 760, y: f >= 17 ? -E.out(clamp(after * 1.6)) * 26 : inv(0, 17, f) * 14 }, () => {
    paintSky(g, { pal: 'night', time: t + 15, moon: [1560, 210, 112, 1], cloud: .55, flash: f >= 17 ? .5 * Math.exp(-after * 6) : 0 });
    drawCity(g, 'night', { depths: [0, 1], dy: -225 });
    rain(g, { t: f < 17 ? sec(f) * .35 : go * .35 + after * 1.2, n: 300, z1: .55, freeze: f < 17 ? .35 : 0, blast: f >= 17 ? { x: 900, y: 800, r: 60 + after * 2100 } : null });
    drawLaunch(g, { t, go });
  });
  rain(g, { t: f < 17 ? sec(f) * .35 : go * .35 + after * 1.2, n: 140, z0: .55, freeze: f < 17 ? .35 : 0, blast: f >= 17 ? { x: 900, y: 800, r: 40 + after * 2500 } : null });
  if (f >= 17) {
    const k = f - 17;
    fx.waves.push({ x: 900, y: 840, r: 60 + E.out(clamp(k / 16)) * 1400, amp: 55 * Math.max(0, 1 - k / 16), w: 65, sq: .5 });
    fx.radial = .1 * Math.exp(-k * .25); fx.radC = [900, 820];
    fx.ca = 1.6 + 13 * Math.exp(-k * .24);
  }
  flashFX(g, 17, 6, [.8, .97, 1], .85);
  shake(fx, f, [[7, 3, -.05, 0], [17, 46, .17]], 41);
});

// =================================================================== 7. the flight
function chargeScene(g, close) {
  const f = g.f, t = g.t;
  const hx = 1010 + Math.sin(t * 5) * 14 + hs(on(f) * 3) * 5, hy = 590 + Math.cos(t * 4.3) * 12 + hs(on(f) * 5) * 5;
  paintSky(g, { pal: 'night', time: t * 7 + 20, moonA: 0, moon: [1850, 90, 160, 1], cloud: .62, scale: 1.25, pan: [t * 520, -t * 260 - 120], stars: .4 });
  wash(g.x, '#03102c', .3);
  dirLines(g.x, -.47, { n: 90, color: 'rgba(170,220,255,.34)', t, speed: 6200, len: 520, w: 4, seed: 5 });
  // comet trail
  for (let i = 0; i < 9; i++) {
    const off = (i - 4) * 46 + hs(on(f) * 7 + i) * 16;
    const sp = sample([[hx - 40 + off * .45, hy - 10 + off], [hx - 460 + off * .5, hy + 215 + off * 1.15], [hx - 1500 + off, hy + 760 + off * 1.5]], false, 18);
    brush(g.x, sp, 20 + (4 - Math.abs(i - 4)) * 13, i % 2 ? 'rgba(60,190,255,.5)' : 'rgba(214,250,255,.62)', .02, .75);
    brush(g.e, sp, 26 + (4 - Math.abs(i - 4)) * 14, 'rgba(24,150,255,.5)', .02, .75);
  }
  additive(g.e, () => glow(g.e, hx + 40, hy - 20, 380, '#1496ff', .36));
  drawHeroRig(g, POSE_CHARGE, { pal: 'night', t, x: hx, y: hy, px: 880, py: 640, scale: close ? .98 : .92, rot: -.07, L: [.88, -.47], rim: '#c6f6ff', eyeGlow: 1 });
  const r = rng(on(f) * 5);
  for (let i = 0; i < 4; i++) {
    const x0 = hx - 90 + (r() - .5) * 140, y0 = hy - 140 + (r() - .5) * 150;
    arc(g, x0, y0, x0 + (r() - .65) * 420, y0 + (r() - .35) * 300, on(f) * 19 + i, 3 + r() * 3);
  }
  dirLines(g.x, -.47, { n: 26, color: 'rgba(225,246,255,.6)', t, speed: 9800, len: 800, w: 7, seed: 9 });
}
shot('charge', 38, g => {
  const f = g.f, fx = g.fx;
  if (f < 21) {
    camera(g, { zoom: lerp(1.05, 1.16, E.in2(inv(0, 21, f))), rot: .03 }, () => chargeScene(g, false));
  } else {
    // snap in tight on the face and the cocked fist
    camera(g, { zoom: lerp(2.15, 2.42, inv(21, 38, f)), px: 970, py: 470, x: -10, y: 70, rot: -.035 }, () => chargeScene(g, true));
  }
  rain(g, { t: g.t * 2.3, n: 240, slant: -2.1, alpha: .75 });
  fx.radial = f < 21 ? .028 : .04; fx.radC = f < 21 ? [1150, 470] : [1060, 500];
  fx.ca = 3.5;
  flashFX(g, 0, 4, [.7, .94, 1], .5);
  flashFX(g, 21, 3, [1, 1, 1], .55);
  shake(fx, f, [[0, 10, .01, 30], [21, 17, .07]], 51);
});

// =================================================================== 8. split screen
const SPLIT_A = [[-400, -200], [1240, -200], [1240, 138], [760, 942], [760, 1300], [-400, 1300]];
const SPLIT_B = [[1240, -200], [2320, -200], [2320, 1300], [760, 1300], [760, 942], [1240, 138]];
function panel(g, ptsArr, dx, dy, fn) {
  const p = poly(move(ptsArr, dx, dy));
  for (const c of [g.x, g.e]) { c.save(); c.clip(p); }
  g.x.fillStyle = '#000'; g.x.fillRect(-400, -200, 2800, 1600);
  g.e.fillStyle = '#000'; g.e.fillRect(-400, -200, 2800, 1600);
  for (const c of [g.x, g.e]) { c.save(); c.translate(dx, dy); }
  fn();
  for (const c of [g.x, g.e]) { c.restore(); c.restore(); }
}
shot('split', 28, g => {
  const f = g.f, t = g.t, fx = g.fx;
  g.x.fillStyle = '#000'; g.x.fillRect(0, 0, W, H);
  const ia = 1 - E.out5(inv(0, 7, f)), ib = 1 - E.out5(inv(3, 11, f));
  const creep = inv(0, 28, f);
  panel(g, SPLIT_A, -1500 * ia, 0, () => {
    for (const c of [g.x, g.e]) { c.save(); c.translate(540 + creep * 26, 548); c.scale(.8 + creep * .05, .8 + creep * .05); c.translate(-1058, -562); }
    drawEye(g, { t: t + 3, open: .88, ignite: 1, reflect: .35, wind: .8, brow: 26 });
    for (const c of [g.x, g.e]) c.restore();
    dirLines(g.x, 0, { n: 34, color: 'rgba(205,248,255,.46)', t, speed: 7000, len: 420, w: 4, seed: 2 });
    wash(g.x, '#0a3a6a', .1);
  });
  panel(g, SPLIT_B, 1500 * ib, 0, () => {
    g.x.fillStyle = radial(g.x, 1450, 540, 60, 900, [[0, '#b4101c'], [.55, '#52040e'], [1, '#120003']]);
    g.x.fillRect(0, 0, W, H);
    radialLines(g.x, 1440, 540, { n: 130, r0: 260, color: 'rgba(0,0,0,.72)', seed: on(f) + 40, w: .012 });
    drawColossus(g, { x: 1452 - creep * 30, y: 540 + 82 * 2.05, s: 2.05 + creep * .14, t, eye: 1, third: 1, mouth: .8, glow: 1, pal: 'blood', noMane: true });
  });
  // the jagged seam between the two
  const seam = [[1240 + 6, 100], [1130, 330], [1156, 342], [1000, 560], [1030, 576], [760 - 6, 980]];
  const sk = Math.min(1 - ia, 1 - ib);
  if (sk > .5) {
    brush(g.x, seam, 30 + hs(f) * 8, '#ffffff', .05, .05);
    brush(g.e, seam, 54, '#bfe4ff', .05, .05);
    for (let i = 0; i < 3; i++) arc(g, 1130 - i * 130, 340 + i * 220, 1130 - i * 130 + hs(f * 3 + i) * 260, 300 + i * 240 + hs(f + i * 5) * 160, f * 3 + i, 3, i % 2 ? '#ff3050' : '#5fe8ff');
  }
  fx.ca = 3 + (f > 22 ? (f - 22) * 4 : 0);
  fx.radial = f > 21 ? (f - 21) * .022 : 0;
  shake(fx, f, [[7, 20, .22], [11, 22, .2], [20, 5, -.2]], 61);
  if (f >= 26) fx.flash = [1, 1, 1, f === 26 ? .75 : 1];
});

// =================================================================== 9. the held breath
shot('breath', 40, g => {
  const f = g.f, t = g.t, fx = g.fx;
  const k = inv(0, 38, f);
  const gap = 16 + 400 * Math.pow(1 - k, 2.4);
  const mid = 980;
  const lhs = mid - gap / 2, rhs = mid + gap / 2 + 12;
  g.x.fillStyle = radial(g.x, mid, 540, 20, 1100, [[0, '#0a1538'], [.5, '#040716'], [1, '#000002']]);
  g.x.fillRect(0, 0, W, H);
  camera(g, { zoom: lerp(1.0, 1.1, E.io(k)), px: mid, py: 540 }, () => {
    drawBiteRock(g, { cx: rhs, cy: 540, grow: 0, pal: 'night', edge: 'rgba(255,100,90,.95)' });
    drawBiteHand(g, { cx: lhs, cy: 540, t: sec(f) * (.55 - .45 * k), pal: 'night', s: 1, rim: '#bff4ff' });
    g.x.fillStyle = 'rgba(0,0,8,.36)'; g.x.fillRect(-200, -200, W + 400, H + 400);
    // the edges that still catch light
    ink(g.x, [[lhs - 40, 250 + 80], [lhs - 4, 468], [lhs - 1, 540], [lhs - 8, 640], [lhs - 44, 740]], 7, rgba('#dffcff', .95), .3, .3);
    ink(g.e, [[lhs - 40, 330], [lhs - 4, 468], [lhs - 1, 540], [lhs - 8, 640], [lhs - 44, 740]], 12, rgba('#30d8ff', .75), .3, .3);
    ink(g.e, [[rhs + 40, 240], [rhs - 4, 400], [rhs - 10, 540], [rhs - 2, 700], [rhs + 44, 860]], 12, rgba('#ff3040', .75), .3, .3);
    // pressure builds a thread of light in what is left of the gap
    const press = Math.pow(k, 2.2);
    additive(g.e, () => glow(g.e, mid + 4, 540, 40 + 200 * press, '#ffffff', .85 * press, 1.9));
    glow(g.x, mid + 4, 540, 8 + 40 * press, '#ffffff', press);
    // one raindrop, caught between them and squeezed flat
    const dw = Math.min(30, gap * .42), dh = Math.min(120, 900 / (dw + 6));
    const dy = lerp(404, 540, E.out(inv(0, 25, f)));
    const drop = new Path2D(); drop.ellipse(mid + 3, dy, Math.max(2, dw * .5), dh * .5, 0, 0, TAU);
    fill(g.x, drop, 'rgba(176,214,255,.62)'); stroke(g.x, drop, '#f4fbff', 2.5);
    const glint = new Path2D(); glint.ellipse(mid + 3 - dw * .14, dy - dh * .2, Math.max(1, dw * .1), dh * .13, 0, 0, TAU); fill(g.x, glint, '#ffffff');
    g.e.fillStyle = 'rgba(160,220,255,.55)'; g.e.fill(drop);
    // motes holding perfectly still
    const r = rng(333);
    for (let i = 0; i < 70; i++) {
      const px = r() * W, py = r() * H, s = 1 + r() * r() * 5;
      const pull = k * k * .12;
      const x = lerp(px, mid, pull), y = lerp(py, 540, pull);
      g.x.fillStyle = rgba('#cfe8ff', .2 + r() * .5); g.x.beginPath(); g.x.arc(x, y, s, 0, TAU); g.x.fill();
    }
  });
  fx.vig = .5 + .45 * k; fx.sat = 1 - .55 * smooth(14, 36, f);
  fx.ca = 1.2 + 5 * Math.pow(k, 4);
  fx.bloom = .8 + .5 * k;
  fx.grain = .06;
  if (f > 30) { fx.shake = [hs(f * 7) * (f - 30) * .45, hs(f * 11) * (f - 30) * .45]; fx.zoom = 1.01; }
  if (f < 3) fx.flash = [1, 1, 1, 1 - f / 3];
  if (f >= 38) fx.flash = [0, 0, 0, 1];
});
