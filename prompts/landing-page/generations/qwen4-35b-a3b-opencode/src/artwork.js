/* ============ LUNARIUM artwork engine — Canvas 2D ============ */
(function () {
  const canvas = document.getElementById('dial');
  const ctx = canvas.getContext('2d');
  const TAU = Math.PI * 2;
  const lerp = (a, b, t) => a + (b - a) * t;
  const easeOutExpo = (t) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t));
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  // palettes [r,g,b]
  const P = {
    light: { ink: [33, 28, 22], accent: [180, 83, 9], hot: [255, 244, 214], amber: [240, 160, 40] },
    dark:  { ink: [236, 230, 218], accent: [227, 178, 92], hot: [255, 250, 235], amber: [227, 178, 92] },
  };
  const mix = (c1, c2, t) => [lerp(c1[0], c2[0], t), lerp(c1[1], c2[1], t), lerp(c1[2], c2[2], t)];
  const rgba = (c, a) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;

  // state
  let W = 0, H = 0, dpr = 1, R = 0, cx = 0, cy = 0;
  let T = 0, target = 0;            // theme progress 0=day 1=night
  let px = 0, py = 0, tpx = 0, tpy = 0; // parallax eased / target
  let spinVel = 0, orbHover = 0, toHover = 0;
  const ripples = [];
  let now = performance.now() / 1000;

  // stars (night sky inside the dial)
  const stars = [];
  { let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 130; i++) {
      const a = rnd() * TAU, r = 0.25 + rnd() * 1.05;
      stars.push({ x: Math.cos(a) * r, y: Math.sin(a) * r, s: 0.4 + rnd() * 1.1, tw: 0.6 + rnd() * 2.4, ph: rnd() * TAU });
    } }

  // armillary rings: [radiusFactor, baseSpeed, orientation, wobbleAmp, wobbleSpeed, beadSpeed, beadSize]
  const rings = [
    { rf: 0.80, sp: 0.05, o: 0.5,  wa: 0.16, ws: 0.21, bs: 0.42,  bsz: 4.6, a: 0 },
    { rf: 0.62, sp: -0.08, o: 2.1, wa: 0.22, ws: 0.16, bs: -0.30, bsz: 3.8, a: 2 },
    { rf: 0.44, sp: 0.12, o: 4.0,  wa: 0.12, ws: 0.27, bs: 0.55,  bsz: 3.2, a: 4 },
  ];

  function resize() {
    const rect = canvas.parentElement.getBoundingClientRect();
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = rect.width; H = rect.height;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    cx = W / 2; cy = H / 2;
    R = Math.min(W, H) * 0.44;
  }
  new ResizeObserver(resize).observe(canvas.parentElement);
  resize();

  function ringPoint(ring, ang, out) {
    const tilt = 0.30 + ring.wa * Math.sin(now * ring.ws + ring.o);
    const lx = Math.cos(ang) * R * ring.rf;
    const ly = Math.sin(ang) * R * ring.rf * tilt;
    const co = Math.cos(ring.o), si = Math.sin(ring.o);
    out.x = lx * co - ly * si; out.y = lx * si + ly * co;
    return out;
  }

  function drawOrb(r0) {
    // sun (day)
    if (T < 0.999) {
      const a = 1 - T;
      ctx.save(); ctx.translate(px * 4, py * 3); ctx.scale(1 + 0.05 * T, 1 + 0.05 * T);
      // corona
      let g = ctx.createRadialGradient(0, 0, r0 * 0.2, 0, 0, r0 * 2.1);
      g.addColorStop(0, rgba(mix(P.light.amber, P.dark.amber, T), 0.34 * a));
      g.addColorStop(0.55, rgba(P.light.amber, 0.10 * a));
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, r0 * 2.1, 0, TAU); ctx.fill();
      // rays
      ctx.strokeStyle = rgba(mix(P.light.amber, P.dark.amber, T), 0.5 * a);
      ctx.lineWidth = 1; ctx.lineCap = 'round';
      for (let i = 0; i < 24; i++) {
        const ang = (i / 24) * TAU + now * 0.05;
        const len = (i % 2 ? 0.16 : 0.30) * r0 * (0.8 + 0.2 * Math.sin(now * 1.3 + i));
        ctx.beginPath();
        ctx.moveTo(Math.cos(ang) * r0 * 1.18, Math.sin(ang) * r0 * 1.18);
        ctx.lineTo(Math.cos(ang) * (r0 * 1.18 + len), Math.sin(ang) * (r0 * 1.18 + len));
        ctx.stroke();
      }
      // core
      g = ctx.createRadialGradient(-r0 * 0.25, -r0 * 0.3, r0 * 0.08, 0, 0, r0);
      g.addColorStop(0, rgba([255, 253, 246], a));
      g.addColorStop(0.32, rgba(P.light.hot, a));
      g.addColorStop(0.62, rgba([250, 200, 90], a));
      g.addColorStop(1, rgba([226, 140, 30], 0.95 * a));
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, r0, 0, TAU); ctx.fill();
      ctx.restore();
    }
    // moon (night)
    if (T > 0.001) {
      const a = T;
      ctx.save(); ctx.translate(px * 4, py * 3 + Math.sin(now * 0.5) * 2);
      const sc = 0.94 + 0.06 * T; ctx.scale(sc, sc);
      // glow
      let g = ctx.createRadialGradient(0, 0, r0 * 0.3, 0, 0, r0 * 2.4);
      g.addColorStop(0, rgba(P.dark.amber, 0.30 * a));
      g.addColorStop(0.5, rgba(P.dark.amber, 0.08 * a));
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, r0 * 2.4, 0, TAU); ctx.fill();
      // crescent via offscreen
      const s = Math.ceil(r0 * 2.4 * dpr);
      if (!drawOrb._off || drawOrb._off.width !== s) {
        drawOrb._off = document.createElement('canvas');
        drawOrb._off.width = drawOrb._off.height = s;
      }
      const oc = drawOrb._off, ox = oc.getContext('2d');
      ox.clearRect(0, 0, s, s); ox.save();
      ox.translate(s / 2, s / 2); ox.scale(dpr, dpr);
      g = ox.createRadialGradient(-r0 * 0.3, -r0 * 0.3, r0 * 0.1, 0, 0, r0);
      g.addColorStop(0, rgba([255, 252, 242], 1));
      g.addColorStop(0.7, rgba([238, 230, 210], 1));
      g.addColorStop(1, rgba([214, 202, 176], 1));
      ox.fillStyle = g; ox.beginPath(); ox.arc(0, 0, r0, 0, TAU); ox.fill();
      ox.globalCompositeOperation = 'destination-out';
      ox.beginPath(); ox.arc(-r0 * 0.52, -r0 * 0.18, r0 * 0.92, 0, TAU); ox.fill();
      ox.globalCompositeOperation = 'source-atop';
      ox.fillStyle = 'rgba(120,104,80,0.16)';
      ox.beginPath(); ox.arc(r0 * 0.34, r0 * 0.30, r0 * 0.14, 0, TAU); ox.fill();
      ox.beginPath(); ox.arc(r0 * 0.52, -r0 * 0.05, r0 * 0.08, 0, TAU); ox.fill();
      ox.restore();
      ctx.globalAlpha = a;
      ctx.drawImage(oc, -s / (2 * dpr), -s / (2 * dpr), s / dpr, s / dpr);
      ctx.globalAlpha = 1;
      ctx.restore();
    }
    // machined bezel collar + rotating dashed index
    const bInk = mix(P.light.ink, P.dark.ink, T);
    const bAcc = mix(P.light.accent, P.dark.accent, T);
    ctx.save(); ctx.translate(px * 4, py * 3);
    ctx.strokeStyle = rgba(bInk, 0.42); ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(0, 0, r0 * 1.26, 0, TAU); ctx.stroke();
    ctx.strokeStyle = rgba(bInk, 0.16);
    ctx.beginPath(); ctx.arc(0, 0, r0 * 1.34, 0, TAU); ctx.stroke();
    ctx.strokeStyle = rgba(bAcc, 0.5);
    ctx.setLineDash([2, 7]); ctx.lineDashOffset = -now * 6;
    ctx.beginPath(); ctx.arc(0, 0, r0 * 1.62, 0, TAU); ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  function frame(ts) {
    now = ts / 1000;
    const dt = Math.min(0.05, now - (frame._last || now)); frame._last = now;
    let g;

    // easing of state
    T += (target - T) * Math.min(1, dt * 4.2);
    if (Math.abs(target - T) < 0.001) T = target;
    px += (tpx - px) * Math.min(1, dt * 5); py += (tpy - py) * Math.min(1, dt * 5);
    spinVel *= Math.exp(-dt * 1.4);
    orbHover += (toHover - orbHover) * Math.min(1, dt * 8);
    for (const r of rings) r.a += (r.sp + spinVel) * dt;

    const ink = mix(P.light.ink, P.dark.ink, T);
    const acc = mix(P.light.accent, P.dark.accent, T);
    const r0 = R * 0.185 * (1 + 0.07 * orbHover);

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.save();
    ctx.translate(cx + px * 12, cy + py * 9);

    // stars
    if (T > 0.01) {
      ctx.fillStyle = rgba(P.dark.ink, 1);
      for (const st of stars) {
        const tw = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(now * st.tw + st.ph));
        ctx.globalAlpha = T * tw * 0.8;
        ctx.fillRect(st.x * R, st.y * R, st.s, st.s);
      }
      ctx.globalAlpha = 1;
    }

    // index hand, clipped outside the orb so it never scratches the moon
    const handA = now * (TAU / 42) + spinVel * 0.4;
    ctx.save();
    ctx.beginPath();
    ctx.rect(-W, -H, W * 2, H * 2);
    ctx.arc(0, 0, r0 * 1.06, 0, TAU);
    ctx.clip('evenodd');
    ctx.rotate(handA);
    ctx.strokeStyle = rgba(ink, 0.55); ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(r0 * 1.12, 0); ctx.lineTo(R * 0.90, 0); ctx.stroke();
    ctx.fillStyle = rgba(acc, 0.9);
    ctx.save(); ctx.translate(R * 0.90, 0); ctx.rotate(Math.PI / 4); ctx.fillRect(-2.6, -2.6, 5.2, 5.2); ctx.restore();
    ctx.restore();

    // engraved dial + ticks
    ctx.strokeStyle = rgba(ink, 0.5); ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.stroke();
    ctx.strokeStyle = rgba(ink, 0.16);
    ctx.beginPath(); ctx.arc(0, 0, R * 1.045, 0, TAU); ctx.stroke();
    for (let i = 0; i < 72; i++) {
      const a = (i / 72) * TAU;
      const major = i % 6 === 0;
      const l = major ? R * 0.055 : R * 0.028;
      ctx.strokeStyle = rgba(ink, major ? 0.65 : 0.3);
      ctx.lineWidth = major ? 1.4 : 1;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * (R - l), Math.sin(a) * (R - l));
      ctx.lineTo(Math.cos(a) * R, Math.sin(a) * R);
      ctx.stroke();
    }
    // cardinal diamonds
    ctx.fillStyle = rgba(acc, 0.95);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * TAU + Math.PI / 4;
      ctx.save(); ctx.translate(Math.cos(a) * R * 1.045, Math.sin(a) * R * 1.045);
      ctx.rotate(Math.PI / 4); ctx.fillRect(-2.4, -2.4, 4.8, 4.8); ctx.restore();
    }

    // armillary rings + beads
    const pt = { x: 0, y: 0 };
    for (const ring of rings) {
      // glow pass in dark
      if (T > 0.05) {
        ctx.strokeStyle = rgba(acc, 0.10 * T); ctx.lineWidth = 4;
        ctx.beginPath();
        for (let i = 0; i <= 90; i++) { ringPoint(ring, (i / 90) * TAU, pt); i ? ctx.lineTo(pt.x, pt.y) : ctx.moveTo(pt.x, pt.y); }
        ctx.closePath(); ctx.stroke();
      }
      ctx.strokeStyle = rgba(ink, lerp(0.5, 0.62, T)); ctx.lineWidth = 1.1;
      ctx.beginPath();
      for (let i = 0; i <= 90; i++) { ringPoint(ring, (i / 90) * TAU, pt); i ? ctx.lineTo(pt.x, pt.y) : ctx.moveTo(pt.x, pt.y); }
      ctx.closePath(); ctx.stroke();
      // bead + trail
      const ba = ring.a;
      for (let k = 6; k >= 1; k--) {
        ringPoint(ring, ba - k * 0.05 * Math.sign(ring.bs), pt);
        ctx.fillStyle = rgba(acc, 0.05 * (7 - k));
        ctx.beginPath(); ctx.arc(pt.x, pt.y, ring.bsz * (1 - k * 0.09), 0, TAU); ctx.fill();
      }
      ringPoint(ring, ba, pt);
      const bx = pt.x + px * 5, by = pt.y + py * 4;
      g = ctx.createRadialGradient(bx - 1.4, by - 1.4, 0.4, bx, by, ring.bsz + 1.5);
      g.addColorStop(0, rgba(mix(P.light.hot, [255, 248, 230], T), 1));
      g.addColorStop(0.5, rgba(acc, 0.95));
      g.addColorStop(1, rgba(mix([140, 80, 10], [120, 84, 30], T), 0.9));
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(bx, by, ring.bsz, 0, TAU); ctx.fill();
      if (T > 0.05) {
        ctx.fillStyle = rgba(acc, 0.22 * T);
        ctx.beginPath(); ctx.arc(bx, by, ring.bsz * 2.4, 0, TAU); ctx.fill();
      }
    }

    // transition ripples from the orb
    for (let i = ripples.length - 1; i >= 0; i--) {
      const p = (now - ripples[i].t0) / 1.1;
      if (p >= 1) { ripples.splice(i, 1); continue; }
      const e = easeOutExpo(p);
      ctx.strokeStyle = rgba(acc, (1 - p) * 0.5);
      ctx.lineWidth = 1.4 * (1 - p) + 0.4;
      ctx.beginPath(); ctx.arc(0, 0, r0 + e * R * 1.05, 0, TAU); ctx.stroke();
    }

    drawOrb(r0);
    ctx.restore();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  // public hooks
  window.__dial = {
    setTarget: (t) => { target = t; },
    snapT: (t) => { T = t; target = t; },
    getT: () => T,
    pulse: () => ripples.push({ t0: performance.now() / 1000 }),
    pointer: (nx, ny) => { tpx = nx; tpy = ny; },
    spin: (v) => { spinVel += v; },
    hoverOrb: (h) => { toHover = h ? 1 : 0; },
    ready: true,
  };
})();