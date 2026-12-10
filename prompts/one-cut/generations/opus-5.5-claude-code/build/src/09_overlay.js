// ============================================================================
// Hand-drawn layer (Canvas 2D), redrawn once per drawing: manga focus lines,
// comic lettering, the three smash drawings, ink spraying from the seam, the
// flood of brush strokes, the title 一太刀 written with the brush, the hanko.
// All randomness is seeded by the drawing number.
// ============================================================================
const INK_CSS = '#0b090c', CREAM_CSS = '#ece2cc', VERM_CSS = '#e43c1b', WHITE_CSS = '#f3eee4';
const FONT_STACK = 'system-ui,-apple-system,"Segoe UI",Roboto,"Helvetica Neue",Arial,sans-serif';

function makeHanko(size) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const x = c.getContext('2d'); const R = rnd(808);
  x.fillStyle = '#d63a1e';
  x.beginPath();
  const pts = [];
  for (let k = 0; k < 40; k++) {
    const s = k / 40 * 4, side = Math.floor(s), f = s - side, j = (R() - .5) * size * .025;
    const m = size * .06, e = size - m;
    const p = side === 0 ? [lerp(m, e, f), m + j] : side === 1 ? [e + j, lerp(m, e, f)] : side === 2 ? [lerp(e, m, f), e + j] : [m + j, lerp(e, m, f)];
    pts.push(p);
  }
  pts.forEach((p, i) => i ? x.lineTo(...p) : x.moveTo(...p)); x.closePath(); x.fill();
  // carve: border + seal-script 一刀
  x.globalCompositeOperation = 'destination-out';
  x.strokeStyle = '#000'; x.lineWidth = size * .035; x.strokeRect(size * .15, size * .15, size * .7, size * .7);
  x.lineCap = 'square'; x.lineWidth = size * .07;
  const L = (a, b, c2, d) => { x.beginPath(); x.moveTo(a * size, b * size); x.lineTo(c2 * size, d * size); x.stroke(); };
  L(.27, .5, .43, .5);                       // 一
  L(.56, .28, .76, .28); L(.76, .28, .76, .74); L(.76, .74, .68, .68);   // 刀
  L(.64, .3, .64, .5); L(.64, .5, .56, .72);
  for (let k = 0; k < 260; k++) { x.globalAlpha = .5 + R() * .5; x.beginPath(); x.arc(R() * size, R() * size, R() * size * .012, 0, TAU); x.fill(); }
  x.globalAlpha = 1; x.globalCompositeOperation = 'source-over';
  return c;
}

function sfx(x, text, cx, cy, size, rot, fill = WHITE_CSS) {
  x.save(); x.translate(cx, cy); x.rotate(rot); x.transform(1, 0, -.2, 1, 0, 0);
  x.font = `900 ${size}px ${JP_SANS}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round';
  x.fillStyle = 'rgba(228,60,27,.95)'; x.fillText(text, size * .07, size * .06);       // misregistered plate
  x.strokeStyle = INK_CSS; x.lineWidth = size * .17; x.strokeText(text, 0, 0);
  x.fillStyle = fill; x.fillText(text, 0, 0);
  x.restore();
}

class Overlay {
  constructor(w, h) {
    this.w = w; this.h = h;
    this.c = document.createElement('canvas'); this.c.width = w; this.c.height = h;
    this.x = this.c.getContext('2d');
    this.tex = new THREE.CanvasTexture(this.c); this.tex.colorSpace = THREE.NoColorSpace;
    this.tex.minFilter = THREE.LinearFilter; this.tex.generateMipmaps = false;
    this.key = null; this.empty = true;
    // the giant 斬, written stroke by stroke with the procedural brush
    const zs = Math.round(h * .9);
    const zopt = { color: '#da3a1c', pool: '#a3240f', streak: '#b22a12', seed: 3, splat: 9, splatColor: '#161112', blend: 'multiply', weight: .125 };
    // frame 100: the brush is mid-character (車 written, 斤 begun); frame 101: finished
    this.zanA = document.createElement('canvas'); this.zanA.width = this.zanA.height = zs;
    drawGlyph(this.zanA.getContext('2d'), GLYPH_ZAN, 0, 0, zs, zopt, 7.55 / 11);
    this.zan = document.createElement('canvas'); this.zan.width = this.zan.height = zs;
    drawGlyph(this.zan.getContext('2d'), GLYPH_ZAN, 0, 0, zs, zopt, 1);
    this.hanko = makeHanko(Math.round(h * .075));
  }
  // keep a copy of the current drawing (live page warm-up for the heaviest brush drawings)
  keep() {
    if (this.empty || this.key == null) return;
    if (!this.cache) this.cache = new Map();
    const c = document.createElement('canvas'); c.width = this.w; c.height = this.h;
    c.getContext('2d').drawImage(this.c, 0, 0); this.cache.set(this.key, c);
  }
  // S: per drawing state from main()
  draw(S) {
    const key = S.key;
    if (key === this.key) return false;
    this.key = key;
    const x = this.x, W = this.w, H = this.h;
    x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; x.globalCompositeOperation = 'source-over';
    x.clearRect(0, 0, W, H);
    if (this.cache && this.cache.has(key)) {          // live page: heavy drawings pre-painted at load
      x.drawImage(this.cache.get(key), 0, 0); this.empty = false; this.tex.needsUpdate = true; return true;
    }
    let drew = false;
    const t = S.td, R = rnd(9000 + S.dn * 13);

    // ---------------------------------------------------------- smash drawings
    if (S.smash === 1) {
      // dry brush speed strokes dragged behind the drawing figure
      for (let k = 0; k < 7; k++) {
        const y = S.roninPx[1] + (R() - .6) * H * .22, x0 = S.roninPx[0] + (R() - .3) * H * .1;
        const len = H * (.25 + R() * .4);
        paintStroke(x, { pts: [[0, 0, .9], [len * .3, (R() - .5) * 8, .8], [len, (R() - .5) * 20, .05]], dry: .85, seed: 40 + k + S.dn }, { scale: 1, ox: x0, oy: y, width: H * (.012 + R() * .03), color: INK_CSS, hairs: true });
      }
      drew = true;
    } else if (S.smash === 2) {
      // one long diagonal white slash across the whole frame, along the cut
      const [a, b] = S.cutCanvas;
      const ex = (b[0] - a[0]), ey = (b[1] - a[1]);
      const j = S.frame % 2 ? 1 : 0;
      const pts = [[-.08, 0, .25], [0, 0, .8], [.12, .004, 1.0], [.45, .002, .95], [.75, -.004, .7], [.95, 0, .35], [1.08, 0, .04]];
      const nx = -ey / Math.hypot(ex, ey), ny = ex / Math.hypot(ex, ey);
      paintStroke(x, { pts: pts.map(([u, v, p]) => [a[0] + ex * u + nx * v * H + j * 2, a[1] + ey * u + ny * v * H + j * 3, p]), dry: .8, seed: 77 + j, end: 'harai' },
        { scale: 1, ox: 0, oy: 0, width: H * .2, color: WHITE_CSS, streak: '#bdb6aa', splat: 26, hairs: true, angle: Math.atan2(ey, ex) - .5 });
      drew = true;
    } else if (S.smash === 3) {
      const j = S.frame % 2;
      const zs = this.zan.width * (1 + j * .02);
      x.drawImage(j ? this.zan : this.zanA, W * .5 - zs * .5 + j * H * .003, H * .05 - j * H * .008, zs, zs);
      // ink flung off the brush: organic drops flying outward from the character
      const R4 = rnd(1777);
      for (let k = 0; k < 26 + j * 30; k++) {
        const a = R4() * TAU, d = H * (.22 + Math.pow(R4(), .7) * .62) * (1 + j * .12);
        const px = W * .5 + Math.cos(a) * d * 1.25, py = H * .5 + Math.sin(a) * d * .8;
        const r = (Math.pow(R4(), 3.5) * .016 + .0016) * H;
        x.fillStyle = R4() < .3 ? VERM_CSS : INK_CSS; x.globalAlpha = .92;
        inkDrop(x, px, py, r, a, 1 + R4() * 2.2 + j * .8, R4);
      }
      x.globalAlpha = 1;
      drew = true;
    }

    // ---------------------------------------------------------- tension: focus lines + guard push
    if (!S.smash && S.focus > 0) {
      const [cx, cy] = S.eyePx;
      const n = Math.round(30 + 150 * S.focus);
      const far = Math.hypot(W, H);
      x.fillStyle = S.duel > .5 ? INK_CSS : 'rgba(10,8,14,.92)';
      for (let k = 0; k < n; k++) {
        const a = R() * TAU;
        const rin = H * (.24 + .3 * R()) * (1.18 - .4 * S.focus) + H * .04;
        const w = (1.5 + R() * R() * 13) * PX * (.5 + S.focus);
        const da = w / far;
        x.beginPath();
        x.moveTo(cx + Math.cos(a) * rin, cy + Math.sin(a) * rin);
        x.lineTo(cx + Math.cos(a + da) * far, cy + Math.sin(a + da) * far);
        x.lineTo(cx + Math.cos(a - da) * far, cy + Math.sin(a - da) * far);
        x.closePath(); x.fill();
      }
      drew = true;
    }
    if (!S.smash && t >= 2.9 && t < 3.2) {
      const k = inv(2.9, 3.2, t);
      sfx(x, 'チャキ', S.hiltPx[0] - H * .1, S.hiltPx[1] - H * .06, H * .055 * (1 + .1 * (1 - k)), -.18);
      drew = true;
    }

    // ---------------------------------------------------------- aftermath: ink sprays out of the seam
    if (S.seam > 0 && t < B.click) {
      const [a, b] = S.cutCanvas;
      const ex = b[0] - a[0], ey = b[1] - a[1], L = Math.hypot(ex, ey), dx = ex / L, dy = ey / L;
      const R2 = rnd(4321);
      x.fillStyle = INK_CSS;
      for (let i = 0; i < 90; i++) {
        const burst = i < 40;
        const tb = burst ? 4.25 + R2() * .06 : 4.3 + R2() * 3.0;
        const u = R2(), sg = R2() < .5 ? 1 : -1;
        const v0 = (burst ? 900 + R2() * 1500 : 250 + R2() * 700) * PX, k = 3 + R2() * 3, life = .45 + R2() * .8;
        const w0 = (burst ? 4 + R2() * R2() * 22 : 2 + R2() * 9) * PX;
        const ang = (R2() - .5) * .9;
        const age = t - tb;
        if (age < 0 || age > life) continue;
        const dist = v0 * (1 - Math.exp(-k * age)) / k;
        const px = a[0] + ex * u, py = a[1] + ey * u;
        const nx = (-dy * Math.cos(ang) + dx * Math.sin(ang)) * sg, ny = (dx * Math.cos(ang) + dy * Math.sin(ang)) * sg;
        const th = 1 - age / life;
        const hx = px + nx * dist, hy = py + ny * dist, tl = dist * (.25 + .5 * age / life);
        const tx = px + nx * tl, ty = py + ny * tl;
        const w = w0 * Math.pow(th, .7);
        x.globalAlpha = .95;
        x.beginPath();
        x.moveTo(tx, ty);
        x.lineTo(hx - ny * w * .5, hy + nx * w * .5);
        x.arc(hx, hy, w * .5, Math.atan2(nx, -ny), Math.atan2(nx, -ny) + Math.PI, true);
        x.lineTo(hx + ny * w * .5, hy - nx * w * .5);
        x.closePath(); x.fill();
        if (R2() < .5) { x.beginPath(); x.arc(hx + nx * w * 1.6, hy + ny * w * 1.6, w * .3, 0, TAU); x.fill(); }
      }
      x.globalAlpha = 1;
      drew = true;
    }
    // sheathe snap: speed lines along the saya for the smear drawing
    if (S.snap) {
      const [mx, my] = S.mouthPx;
      x.strokeStyle = INK_CSS; x.lineCap = 'round';
      for (let k = 0; k < 14; k++) {
        const a = S.sayaAng + (R() - .5) * .25, r0 = H * (.03 + R() * .05), r1 = r0 + H * (.08 + R() * .12);
        x.lineWidth = (1.5 + R() * 3) * PX;
        x.beginPath(); x.moveTo(mx - Math.cos(a) * r0, my - Math.sin(a) * r0); x.lineTo(mx - Math.cos(a) * r1, my - Math.sin(a) * r1); x.stroke();
      }
      drew = true;
    }
    // ---------------------------------------------------------- the click: impact lines + lettering
    if (S.hit || (t >= B.click && t < 7.75)) {
      const [mx, my] = S.mouthPx;
      const k = S.hit ? 1 : 1 - inv(B.click, 7.75, t);
      if (S.hit) {
        x.fillStyle = WHITE_CSS;
        for (let i = 0; i < 36; i++) {
          const a = R() * TAU, r0 = H * (.06 + R() * .05), r1 = r0 + H * (.15 + R() * .35), w = (2 + R() * 6) * PX;
          x.beginPath(); x.moveTo(mx + Math.cos(a) * r0, my + Math.sin(a) * r0);
          x.lineTo(mx + Math.cos(a + w / r1) * r1, my + Math.sin(a + w / r1) * r1); x.lineTo(mx + Math.cos(a - w / r1) * r1, my + Math.sin(a - w / r1) * r1); x.fill();
        }
      }
      x.globalAlpha = Math.min(1, k * 1.5);
      sfx(x, 'カチッ', mx + H * .2, my - H * .2, H * (S.hit ? .13 : .115), -.12);
      x.globalAlpha = 1;
      drew = true;
    }
    // ---------------------------------------------------------- the world falls apart: a flood of brush strokes
    if (t >= 7.5 && !S.smash) {
      // the tidal wave: huge parallel sumi sweeps laid down from the seam outward, one after another,
      // each with dry-brush gaps at its tail; solid ink pools in behind the front.
      const [a, b] = S.cutCanvas;
      const ex = b[0] - a[0], ey = b[1] - a[1], L = Math.hypot(ex, ey), dx = ex / L, dy = ey / L;
      const nx = -dy, ny = dx;                       // canvas normal pointing below the line
      const R3 = rnd(2468);
      const sweeps = [];
      const NB = 10, NA = 7, step = H * .105;
      for (let k = 0; k < NB; k++) sweeps.push({ off: (k + .55) * step, t0: 7.56 + k * .05, dir: k % 2 ? -1 : 1 });
      for (let k = 0; k < NA; k++) sweeps.push({ off: -(k + .55) * step, t0: 7.74 + k * .055, dir: k % 2 ? 1 : -1 });
      sweeps.forEach(sw => { sw.dur = .2 + R3() * .06; sw.tilt = (R3() - .5) * .07; sw.wob = (R3() - .5) * H * .03; sw.dry = .45 + R3() * .35; sw.u0 = sw.dir > 0 ? -.12 : 1.12; sw.u1 = sw.dir > 0 ? 1.12 : -.12; });
      // solid ink behind the front (lags two sweeps)
      const front = (sg) => {
        let o = 0;
        for (const sw of sweeps) if (Math.sign(sw.off) === sg && t > sw.t0 + .2) o = Math.max(o, Math.abs(sw.off) - step * .2);
        return o;
      };
      if (t >= B.flood) { x.fillStyle = INK_CSS; x.fillRect(0, 0, W, H); }
      else {
        const fd = front(1), fu = front(-1);
        if (fd > 0 || fu > 0) {
          x.fillStyle = INK_CSS; x.beginPath();
          const NE = 40, A = [], Bv = [];
          for (let i = 0; i <= NE; i++) {
            const u = -.2 + 1.4 * i / NE;
            const j1 = noise1(u * 11, 71) * H * .02, j2 = noise1(u * 13, 72) * H * .02;
            A.push([a[0] + ex * u - nx * (fu + j1), a[1] + ey * u - ny * (fu + j1)]);
            Bv.push([a[0] + ex * u + nx * (fd + j2), a[1] + ey * u + ny * (fd + j2)]);
          }
          A.forEach((q, i) => i ? x.lineTo(q[0], q[1]) : x.moveTo(q[0], q[1]));
          for (let i = Bv.length - 1; i >= 0; i--) x.lineTo(Bv[i][0], Bv[i][1]);
          x.closePath(); x.fill();
        }
        // parameters for every sweep are fixed up front (deterministic per sweep, not per drawing)
        const paint = (ctx, sw, i, pr) => {
          const pts = [];
          for (let q = 0; q <= 6; q++) {
            const s2 = q / 6, u = lerp(sw.u0, sw.u1, s2);
            const o = sw.off + sw.tilt * (s2 - .5) * L + sw.wob * Math.sin(s2 * 3.1);
            pts.push([a[0] + ex * u + nx * o, a[1] + ey * u + ny * o, q === 0 ? .75 : q === 6 ? .25 : 1 - .25 * s2]);
          }
          paintStroke(ctx, { pts, dry: sw.dry, seed: 300 + i }, { scale: 1, ox: 0, oy: 0, width: step * 1.75, color: INK_CSS, progress: easeOut2(pr), splat: S.fast ? 0 : 5, hairs: true, angle: Math.atan2(ey, ex) + 1.2 });
        };
        // finished sweeps are painted once into an accumulation layer (order-independent: one ink, source-over)
        if (!this.acc) { this.acc = document.createElement('canvas'); this.acc.width = W; this.acc.height = H; this.accSet = new Set(); }
        const done = [];
        sweeps.forEach((sw, i) => { if (t >= sw.t0 + sw.dur) done.push(i); });
        if ([...this.accSet].some(i => !done.includes(i)) || this.accFast !== S.fast) {
          this.acc.getContext('2d').clearRect(0, 0, W, H); this.accSet.clear(); this.accFast = S.fast;
        }
        const ac = this.acc.getContext('2d');
        for (const i of done) if (!this.accSet.has(i)) { paint(ac, sweeps[i], i, 1); this.accSet.add(i); }
        if (this.accSet.size) x.drawImage(this.acc, 0, 0);
        sweeps.forEach((sw, i) => {
          const pr = clamp((t - sw.t0) / sw.dur);
          if (pr <= 0 || pr >= 1) return;
          paint(x, sw, i, pr);
        });
      }
      drew = true;
    }
    // ---------------------------------------------------------- final poster
    if (t >= B.flood + .04 && !S.smash) {
      const s = H * .19, cxT = W * .765;
      const prog = inv(8.26, 8.7, t);
      const nStrokes = 7;
      const per = [1, 4, 2];
      let done = prog * nStrokes;
      [[GLYPH_ICHI, 0], [GLYPH_TAI, 1], [GLYPH_KATANA, 2]].forEach(([g, i]) => {
        const pr = clamp(done / per[i]); done -= per[i];
        if (pr > 0) drawGlyph(x, g, cxT - s / 2, H * .1 + i * s * 1.02, s, { color: WHITE_CSS, streak: '#cdc6b9', weight: .14, seed: 11 + i }, pr);
      });
      if (t >= 8.72) {
        const k = easeOutBack(inv(8.72, 8.8, t), 2.2);
        const hs = this.hanko.width * (1.5 - .5 * k);
        x.globalAlpha = Math.min(1, k * 1.2);
        x.drawImage(this.hanko, cxT - hs / 2 + H * .004, H * .1 + 3 * s * 1.02 + H * .03, hs, hs);
        x.globalAlpha = 1;
      }
      if (t >= 8.78) {
        x.globalAlpha = inv(8.78, 8.9, t) * .85;
        x.fillStyle = CREAM_CSS; x.font = `500 ${Math.round(H * .019)}px ${FONT_STACK}`; x.textAlign = 'center'; x.textBaseline = 'middle';
        if ('letterSpacing' in x) { x.letterSpacing = `${Math.round(H * .019 * .62)}px`; x.fillText('ONE CUT', W * .5 + H * .006, H * .9); x.letterSpacing = '0px'; }
        else x.fillText('O N E   C U T', W * .5, H * .9);
        x.globalAlpha = 1;
      }
      drew = true;
    }
    this.empty = !drew;
    this.tex.needsUpdate = true;
    return true;
  }
}
