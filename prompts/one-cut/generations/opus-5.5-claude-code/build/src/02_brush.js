// ============================================================================
// Procedural brush: pressure, taper, ink pooling, dry-brush (kasure) streaks,
// stray bristles and splatter. Used for 斬, the slash, 一太刀, the flood and
// the ink spray. Nothing here is typed in a font.
// ============================================================================
function resampleStroke(pts, spacing) {
  const P = [pts[0], ...pts, pts[pts.length - 1]];
  const out = [];
  for (let i = 1; i < P.length - 2; i++) {
    const p0 = P[i - 1], p1 = P[i], p2 = P[i + 1], p3 = P[i + 2];
    const seg = Math.hypot(p2.x - p1.x, p2.y - p1.y);
    const n = Math.max(1, Math.ceil(seg / spacing));
    for (let k = 0; k < n; k++) {
      const t = k / n, t2 = t * t, t3 = t2 * t;
      const cr = (a, b, c, d) => 0.5 * ((2 * b) + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      out.push({ x: cr(p0.x, p1.x, p2.x, p3.x), y: cr(p0.y, p1.y, p2.y, p3.y), p: Math.max(0, cr(p0.p, p1.p, p2.p, p3.p)) });
    }
  }
  const last = pts[pts.length - 1];
  out.push({ x: last.x, y: last.y, p: last.p });
  let s = 0;
  for (let i = 0; i < out.length; i++) {
    if (i > 0) s += Math.hypot(out[i].x - out[i - 1].x, out[i].y - out[i - 1].y);
    out[i].s = s;
  }
  for (let i = 0; i < out.length; i++) {
    const a = out[Math.max(0, i - 2)], b = out[Math.min(out.length - 1, i + 2)];
    let tx = b.x - a.x, ty = b.y - a.y; const l = Math.hypot(tx, ty) || 1;
    tx /= l; ty /= l; out[i].tx = tx; out[i].ty = ty; out[i].nx = -ty; out[i].ny = tx;
  }
  return out;
}

const _layer = document.createElement('canvas');
const _lctx = _layer.getContext('2d', { willReadFrequently: false });

// spec: {pts:[[x,y,p],...], dry, seed, end:'tome'|'harai'}
// offset lines along a stroke must not loop around the inside of a sharp turn
function offsetOK(S, i, w) {
  const a = S[Math.max(0, i - 2)], b = S[Math.min(S.length - 1, i + 2)];
  const dth = Math.abs(Math.atan2(a.tx * b.ty - a.ty * b.tx, a.tx * b.tx + a.ty * b.ty));
  const ds = Math.max(1e-3, b.s - a.s);
  return Math.abs(w) * dth / ds < 0.45;
}
// one organic drop of ink: wobbly body, a tail along its flight, satellites
function inkDrop(ctx, px, py, r, ang, el, R) {
  const ca = Math.cos(ang), sa = Math.sin(ang);
  ctx.beginPath();
  const n = 16, ph = R() * 9;
  for (let k = 0; k <= n; k++) {
    const a = k / n * TAU;
    const rr = r * (1 + 0.22 * Math.sin(a * 3 + ph) + 0.12 * Math.sin(a * 5 + ph * 2.3));
    let lx = Math.cos(a) * rr * el, ly = Math.sin(a) * rr;
    if (lx < 0) lx *= 1 + (el - 1) * 0.6;            // the trailing side drags out
    const X = px + lx * ca - ly * sa, Y = py + lx * sa + ly * ca;
    k ? ctx.lineTo(X, Y) : ctx.moveTo(X, Y);
  }
  ctx.closePath(); ctx.fill();
  const ns = Math.floor(R() * 5);
  for (let j = 0; j < ns; j++) {
    const d = r * el * (1.6 + R() * 3.5), off = (R() - 0.5) * r * 1.4, rs = r * (0.08 + R() * 0.3);
    ctx.beginPath(); ctx.arc(px + ca * d - sa * off, py + sa * d + ca * off, rs, 0, TAU); ctx.fill();
  }
}
// o: {scale, ox, oy, width, color, pool, streak, progress, blend, splat, hairs}
function paintStroke(ctx, spec, o) {
  const sc = o.scale, seed = (spec.seed || 1) * 131 + (o.seed || 0) * 977;
  const R = rnd(seed);
  const raw = spec.pts.map(q => ({ x: q[0] * sc + o.ox, y: q[1] * sc + o.oy, p: q[2] }));
  let rawLen = 0; for (let i = 1; i < raw.length; i++) rawLen += Math.hypot(raw[i].x - raw[i - 1].x, raw[i].y - raw[i - 1].y);
  let S = resampleStroke(raw, Math.max(0.75, o.width * 0.012, rawLen / 520));
  const Ltot = S[S.length - 1].s;
  const prog = o.progress == null ? 1 : o.progress;
  if (prog <= 0) return;
  if (prog < 1) {
    const cut = Ltot * prog; S = S.filter(q => q.s <= cut);
    if (S.length < 3) return;
  }
  const L = S[S.length - 1].s;
  const dry = spec.dry == null ? 0.35 : spec.dry;
  const wBase = o.width;
  // width with organic modulation
  const wid = S.map(q => {
    const m = 1 + 0.07 * noise1(q.s / (wBase * 0.9), seed) + 0.03 * noise1(q.s / (wBase * 0.25), seed + 3);
    return Math.max(0, q.p * wBase * m);
  });
  // bounding box
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  S.forEach((q, i) => { const r = wid[i] * 0.7 + 4; x0 = Math.min(x0, q.x - r); y0 = Math.min(y0, q.y - r); x1 = Math.max(x1, q.x + r); y1 = Math.max(y1, q.y + r); });
  const pad = Math.ceil(wBase * 0.25 + 6);
  x0 = Math.floor(x0 - pad); y0 = Math.floor(y0 - pad); x1 = Math.ceil(x1 + pad); y1 = Math.ceil(y1 + pad);
  const lw = x1 - x0, lh = y1 - y0;
  if (lw <= 0 || lh <= 0) return;
  if (_layer.width < lw || _layer.height < lh) { _layer.width = Math.max(_layer.width, lw); _layer.height = Math.max(_layer.height, lh); }
  const c = _lctx;
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.globalCompositeOperation = 'source-over';
  c.globalAlpha = 1;
  c.clearRect(0, 0, lw, lh);
  c.translate(-x0, -y0);

  // ---- body: sweep of a teardrop brush footprint held at a fixed angle
  // (tip toward upper-left) -> thin horizontals, fat verticals, angular entries
  const dryAt = (s) => clamp(dry * Math.pow(s / Math.max(1, Ltot), 1.25) * 1.5);
  const ang = o.angle == null ? -0.52 : o.angle;           // axis angle (rad), canvas coords
  const ca0 = Math.cos(ang), sa0 = Math.sin(ang);
  const FP = 22, fp = [];
  for (let k = 0; k < FP; k++) {
    const ph = TAU * k / FP, cu = Math.cos(ph), sv = Math.sin(ph);
    let u = cu * 0.5, v = sv * 0.22;
    if (cu < 0) { u *= 1 + 0.35 * (-cu); v *= 1 - 0.35 * (-cu); }   // pointed tip side
    fp.push([u * ca0 - v * sa0, u * sa0 + v * ca0]);
  }
  c.fillStyle = o.color;
  c.beginPath();
  const left = [], right = [];
  for (let i = 0; i < S.length; i++) {
    const q = S[i], w = wid[i], d = dryAt(q.s);
    if (w < 0.4) continue;
    const rough = 1 + 0.03 * noise1(q.s / 6, seed + 7) + (0.015 + 0.08 * d) * noise1(q.s / 1.7, seed + 9);
    const ww = w * rough;
    c.moveTo(q.x + fp[0][0] * ww, q.y + fp[0][1] * ww);
    for (let k = 1; k < FP; k++) c.lineTo(q.x + fp[k][0] * ww, q.y + fp[k][1] * ww);
    c.closePath();
    // effective half-width across the path for streak placement
    const hw = w * Math.sqrt(Math.pow(0.5 * (q.nx * ca0 + q.ny * sa0), 2) + Math.pow(0.22 * (-q.nx * sa0 + q.ny * ca0), 2));
    q.hw = Math.max(0.5, hw);
    left.push([q.x + q.nx * q.hw, q.y + q.ny * q.hw]);
    right.push([q.x - q.nx * q.hw, q.y - q.ny * q.hw]);
  }
  c.fill('nonzero');
  S.forEach(q => { if (q.hw == null) q.hw = 0.5; });
  if (!left.length) { c.setTransform(1, 0, 0, 1, 0, 0); return; }

  // ---- ink texture (source-atop): pooling at the start, wet edge, bristle marks
  c.globalCompositeOperation = 'source-atop';
  if (o.pool) {
    const i0 = Math.min(S.length - 1, 6), rp = Math.max(wid[i0], wBase * 0.4) * 0.55;
    const g = c.createRadialGradient(S[i0].x, S[i0].y, 0, S[i0].x, S[i0].y, rp);
    g.addColorStop(0, o.pool); g.addColorStop(0.4, o.pool); g.addColorStop(1, 'rgba(0,0,0,0)');
    c.globalAlpha = 0.32; c.fillStyle = g; c.fillRect(S[i0].x - rp, S[i0].y - rp, rp * 2, rp * 2);
    // pooling also where the brush presses (local pressure maxima)
    for (let i = 4; i < S.length - 4; i += 3) {
      if (S[i].p > 0.88 && S[i].p >= S[i - 3].p && S[i].p >= S[i + 3].p) {
        const r2 = wid[i] * 0.4;
        const g2 = c.createRadialGradient(S[i].x, S[i].y, 0, S[i].x, S[i].y, r2);
        g2.addColorStop(0, o.pool); g2.addColorStop(1, 'rgba(0,0,0,0)');
        c.globalAlpha = 0.16; c.fillStyle = g2; c.fillRect(S[i].x - r2, S[i].y - r2, r2 * 2, r2 * 2);
      }
    }
    // dark wet edge
    c.globalAlpha = 0.13; c.strokeStyle = o.pool; c.lineWidth = Math.max(1, wBase * 0.03);
    c.beginPath(); c.moveTo(left[0][0], left[0][1]); for (let i = 1; i < left.length; i++) c.lineTo(left[i][0], left[i][1]); c.stroke();
    c.beginPath(); c.moveTo(right[0][0], right[0][1]); for (let i = 1; i < right.length; i++) c.lineTo(right[i][0], right[i][1]); c.stroke();
  }
  if (o.streak) {
    c.strokeStyle = o.streak;
    const nb = 14;
    for (let k = 0; k < nb; k++) {
      const off = (R() * 2 - 1) * 0.9, a = 0.10 + R() * 0.18, lwk = wBase * (0.006 + R() * 0.02);
      c.globalAlpha = a; c.lineWidth = lwk;
      c.beginPath();
      for (let i = 0; i < S.length; i += 2) {
        const q = S[i], w = q.hw * off;
        if (i === 0 || !offsetOK(S, i, w)) c.moveTo(q.x + q.nx * w, q.y + q.ny * w); else c.lineTo(q.x + q.nx * w, q.y + q.ny * w);
      }
      c.stroke();
    }
  }
  c.globalAlpha = 1;

  // ---- dry brush: streaks of missing ink along the stroke (destination-out)
  c.globalCompositeOperation = 'destination-out';
  c.lineCap = 'round';
  // streaks come in bundles (groups of bristles running dry together),
  // mostly on the outer bristles and in the second half of the stroke
  const K = Math.round(6 + 60 * dry);
  for (let k = 0; k < K; k++) {
    const bundle = Math.floor(R() * 5);
    const centre = ((hashi(bundle, seed, 3) * 2 - 1) * 0.85);
    const off = clamp(centre + (R() * 2 - 1) * 0.18, -0.98, 0.98);
    const edge = Math.abs(off);
    const sStart = Ltot * clamp(lerp(0.25, 0.85, R()) * (1.1 - dry * 0.45) - edge * 0.2);
    const sLen = Ltot * (0.2 + R() * 0.8);
    const lwk = wBase * (0.006 + R() * R() * 0.028) * (0.7 + edge * 0.6);
    c.lineWidth = lwk;
    let pen = false;
    c.beginPath();
    for (let i = 0; i < S.length; i++) {
      const q = S[i];
      if (q.s < sStart || q.s > sStart + sLen) { pen = false; continue; }
      const gate = noise1(q.s / (wBase * 0.9) + k * 3.1, seed + 50) + dryAt(q.s) * 1.2 + edge * 0.3 - 0.35;
      if (gate < 0) { pen = false; continue; }
      const w = q.hw * off;
      if (!offsetOK(S, i, w)) { pen = false; continue; }
      const px = q.x + q.nx * w, py = q.y + q.ny * w;
      if (!pen) { c.moveTo(px, py); pen = true; } else c.lineTo(px, py);
    }
    c.globalAlpha = 0.8 + 0.2 * R();
    c.stroke();
  }
  // split hairs at tapered ends
  if (spec.end === 'harai' || o.hairs) {
    const nH = 26;
    for (let k = 0; k < nH; k++) {
      const off = (R() * 2 - 1) * 0.9;
      const s0 = L * (0.72 + R() * 0.2);
      c.lineWidth = wBase * (0.006 + R() * 0.018); c.globalAlpha = 1;
      c.beginPath(); let pen = false;
      for (let i = 0; i < S.length; i++) {
        const q = S[i]; if (q.s < s0) continue;
        const w = q.hw * off;
        if (!offsetOK(S, i, w)) { pen = false; continue; }
        if (!pen) { c.moveTo(q.x + q.nx * w, q.y + q.ny * w); pen = true; } else c.lineTo(q.x + q.nx * w, q.y + q.ny * w);
      }
      c.stroke();
    }
  }
  c.globalAlpha = 1;
  c.globalCompositeOperation = 'source-over';
  c.setTransform(1, 0, 0, 1, 0, 0);

  // ---- stray bristles (drawn straight onto the target)
  ctx.save();
  ctx.globalCompositeOperation = o.blend || 'source-over';
  ctx.drawImage(_layer, 0, 0, lw, lh, x0, y0, lw, lh);
  ctx.strokeStyle = o.color; ctx.lineCap = 'round';
  const nStray = Math.round(4 + dry * 14);
  for (let k = 0; k < nStray; k++) {
    const i = Math.floor(R() * S.length), q = S[i];
    const side = R() < .5 ? -1 : 1, w = q.hw * (1.0 + R() * 0.12);
    const len = wBase * (0.15 + R() * 0.5);
    ctx.globalAlpha = 0.35 + R() * 0.4;
    ctx.lineWidth = Math.max(0.6, wBase * 0.006);
    ctx.beginPath();
    const sx = q.x + q.nx * w * side, sy = q.y + q.ny * w * side;
    ctx.moveTo(sx, sy);
    ctx.quadraticCurveTo(sx + q.tx * len * .5 + q.nx * side * len * 0.04, sy + q.ty * len * .5 + q.ny * side * len * 0.04, sx + q.tx * len, sy + q.ty * len);
    ctx.stroke();
  }
  // ---- splatter
  if (o.splat) {
    ctx.fillStyle = o.splatColor || o.color;
    const nS = o.splat;
    for (let k = 0; k < nS; k++) {
      const atEnd = R() < 0.55;
      const q = atEnd ? S[S.length - 1] : S[Math.floor(R() * Math.min(S.length, 12))];
      const dirx = atEnd ? q.tx : -q.tx, diry = atEnd ? q.ty : -q.ty;
      const dist = wBase * (0.3 + Math.pow(R(), 1.8) * 3.2);
      const spread = (R() * 2 - 1) * 1.1;
      const px = q.x + (dirx + q.nx * spread) * dist, py = q.y + (diry + q.ny * spread) * dist;
      const r = wBase * (0.006 + Math.pow(R(), 4) * 0.07);
      const el = 1 + R() * R() * 3.5;
      ctx.globalAlpha = 0.85 + R() * 0.15;
      inkDrop(ctx, px, py, r, Math.atan2(diry + q.ny * spread, dirx + q.nx * spread), el, R);
    }
  }
  ctx.restore();
}

// ---------------------------------------------------------------- glyph data
// Stroke-by-stroke kaisho/gyosho paths on a 1000 x 1000 em, [x, y, pressure].
const GLYPH_ZAN = [ // 斬 = 車 + 斤, 11 strokes
  { pts: [[88, 214, .45], [112, 198, .98], [170, 199, .74], [300, 191, .6], [410, 180, .64], [446, 180, .88], [458, 196, .55]], dry: .25, end: 'tome' },
  { pts: [[132, 252, .45], [150, 266, .98], [156, 300, .82], [158, 420, .78], [160, 500, .74], [160, 518, .4]], dry: .3, end: 'tome' },
  { pts: [[156, 264, .5], [250, 259, .56], [395, 251, .6], [428, 244, .98], [440, 262, .9], [430, 300, .78], [422, 420, .72], [416, 500, .7], [414, 516, .42]], dry: .35, end: 'tome' },
  { pts: [[178, 378, .55], [260, 374, .5], [398, 367, .55], [410, 370, .4]], dry: .3, end: 'tome' },
  { pts: [[174, 497, .55], [260, 495, .5], [404, 489, .56], [414, 492, .4]], dry: .3, end: 'tome' },
  { pts: [[78, 648, .5], [104, 636, 1.0], [200, 614, .78], [340, 586, .55], [475, 556, .12]], dry: .55, end: 'harai' },
  { pts: [[286, 84, .45], [296, 106, .98], [299, 200, .86], [300, 500, .82], [302, 760, .78], [302, 920, .6], [300, 972, .12]], dry: .5, end: 'harai' },
  { pts: [[884, 112, .4], [870, 124, .9], [818, 150, .76], [738, 186, .55], [648, 218, .12]], dry: .5, end: 'harai' },
  { pts: [[636, 202, .48], [656, 222, .98], [657, 300, .84], [651, 420, .8], [632, 560, .72], [600, 690, .55], [560, 790, .25], [536, 826, .04]], dry: .55, end: 'harai' },
  { pts: [[652, 446, .5], [680, 436, .88], [780, 429, .62], [900, 413, .64], [940, 408, .9], [954, 424, .5]], dry: .3, end: 'tome' },
  { pts: [[788, 420, .48], [806, 440, 1.0], [809, 520, .86], [811, 700, .82], [811, 880, .72], [808, 962, .4], [806, 990, .06]], dry: .6, end: 'harai' },
];
const GLYPH_ICHI = [
  { pts: [[90, 524, .45], [120, 500, .98], [250, 493, .72], [500, 488, .62], [760, 474, .66], [872, 466, .9], [902, 488, .5]], dry: .45, end: 'tome' },
];
const GLYPH_TAI = [
  { pts: [[118, 398, .45], [150, 380, .92], [300, 374, .62], [600, 365, .6], [826, 350, .72], [872, 360, .45]], dry: .35, end: 'tome' },
  { pts: [[476, 78, .45], [500, 98, .98], [506, 200, .86], [500, 330, .8], [470, 470, .72], [390, 640, .58], [262, 800, .32], [126, 906, .05]], dry: .55, end: 'harai' },
  { pts: [[512, 420, .3], [562, 500, .55], [652, 630, .78], [762, 760, .96], [852, 838, 1.04], [910, 868, .6], [962, 878, .06]], dry: .4, end: 'harai' },
  { pts: [[438, 688, .35], [464, 718, .9], [488, 768, .98], [480, 792, .3]], dry: .2, end: 'tome' },
];
const GLYPH_KATANA = [
  { pts: [[196, 220, .45], [226, 205, .86], [400, 200, .6], [700, 190, .62], [758, 184, .94], [774, 206, .92], [770, 300, .82], [765, 500, .8], [756, 700, .78], [738, 846, .76], [706, 900, .9], [652, 862, .45], [612, 836, .06]], dry: .45, end: 'harai' },
  { pts: [[478, 206, .45], [500, 226, .98], [495, 350, .86], [470, 520, .75], [400, 700, .55], [290, 850, .3], [178, 942, .04]], dry: .55, end: 'harai' },
];

// render a glyph into a context
function drawGlyph(ctx, strokes, x, y, size, opts, progress = 1) {
  const n = strokes.length;
  for (let i = 0; i < n; i++) {
    const p = clamp(progress * n - i);
    if (p <= 0) break;
    paintStroke(ctx, { ...strokes[i], seed: (opts.seed || 1) * 31 + i + 1 }, {
      scale: size / 1000, ox: x, oy: y, width: size * (opts.weight || 0.11), color: opts.color,
      pool: opts.pool, streak: opts.streak, progress: p, blend: opts.blend, splat: opts.splat ? Math.round(opts.splat * (0.5 + hashi(i, 77))) : 0,
      splatColor: opts.splatColor, seed: opts.seed || 0,
    });
  }
}
