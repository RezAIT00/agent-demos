// ---------------------------------------------------------------- own stroke letterforms, SDF atlas, layout
// Glyph box: x 0..8, baseline y=0, x-height 9, cap 13, descender -4. Advance 11 units (monospace).
const FONT = (() => {
  const ADV = 11, CW = 14, CH = 22, X0 = -3, Y0 = -6, PPU = 12, COLS = 10, RANGE = 3.0;
  const L = (...p) => { const pts = []; for (let i = 0; i < p.length; i += 2) pts.push([p[i], p[i + 1]]); return pts; };
  const A = (cx, cy, rx, ry, a0, a1) => {
    const n = Math.max(4, Math.ceil(Math.abs(a1 - a0) / 10)), pts = [];
    for (let i = 0; i <= n; i++) { const a = (a0 + (a1 - a0) * i / n) * DEG; pts.push([cx + rx * Math.cos(a), cy + ry * Math.sin(a)]); }
    return pts;
  };
  const dot = (x, y) => L(x, y, x, y + 0.15);
  const G = {
    a: [[...A(4.2, 6.0, 3.4, 3.0, 158, 0), ...L(7.6, 0)], A(4.2, 2.05, 3.4, 2.05, 0, 360)],
    c: [A(4.2, 4.5, 4, 4.5, 45, 315)],
    d: [A(4, 4.5, 4, 4.5, 0, 360), L(8, 13.5, 8, 0)],
    e: [L(0.1, 4.8, 7.9, 4.8), A(4, 4.5, 4, 4.5, 4, 320)],
    g: [A(4, 4.5, 4, 4.5, 0, 360), L(8, 9, 8, -1), A(4, -1, 4, 3, 0, -145)],
    h: [L(0, 13.5, 0, 0), A(4, 5, 4, 4, 180, 0), L(8, 5, 8, 0)],
    i: [L(1.6, 9, 4.2, 9, 4.2, 0), L(1, 0, 7.4, 0), dot(4.2, 12.2)],
    k: [L(0.4, 13.5, 0.4, 0), L(7.2, 9, 0.4, 3.0), L(3, 5.3, 7.8, 0)],
    l: [[...L(1.2, 13.5, 3.8, 13.5), ...A(6, 2.2, 2.2, 2.2, 180, 270), ...L(7.4, 0)]],
    m: [L(0, 9, 0, 0), A(2, 6.8, 2, 2.2, 180, 0), L(4, 6.8, 4, 0), A(6, 6.8, 2, 2.2, 180, 0), L(8, 6.8, 8, 0)],
    n: [L(0, 9, 0, 0), A(4, 5, 4, 4, 180, 0), L(8, 5, 8, 0)],
    o: [A(4, 4.5, 4, 4.5, 0, 360)],
    p: [L(0, 9, 0, -4), A(4, 4.5, 4, 4.5, 0, 360)],
    r: [L(1, 9, 1, 0), A(5, 5, 4, 4, 180, 45)],
    s: [A(4, 6.75, 3.8, 2.25, 18, 270), A(4, 2.25, 3.9, 2.25, 90, -162)],
    t: [[...L(2.8, 12.2), ...A(5.2, 2.4, 2.4, 2.4, 180, 295)], L(0.6, 9, 6.8, 9)],
    u: [[...L(0.2, 9), ...A(4, 3.8, 3.8, 3.8, 180, 360), ...L(7.8, 3.8)], L(7.8, 9, 7.8, 0)],
    v: [L(0.2, 9, 4, 0, 7.8, 9)],
    w: [L(-0.4, 9, 1.8, 0, 4, 6.6, 6.2, 0, 8.4, 9)],
    x: [L(0.5, 9, 7.5, 0), L(7.5, 9, 0.5, 0)],
    I: [L(4, 13, 4, 0), L(1.2, 13, 6.8, 13), L(1.2, 0, 6.8, 0)],
    S: [A(4, 9.75, 3.9, 3.25, 18, 270), A(4, 3.25, 4, 3.25, 90, -162)],
    W: [L(-0.6, 13, 1.6, 0, 4, 9.5, 6.4, 0, 8.6, 13)],
    '0': [A(4, 6.5, 3.8, 6.5, 0, 360), L(3.1, 4.9, 4.9, 8.1)],
    '1': [L(1.6, 10.4, 4.4, 13, 4.4, 0), L(1.4, 0, 7.2, 0)],
    '2': [[...A(4, 9.4, 3.7, 3.6, 165, -25), ...L(0.5, 0, 8, 0)]],
    '3': [A(3.8, 9.9, 3.5, 3.1, 155, -90), A(3.8, 3.4, 3.9, 3.4, 90, -155)],
    '4': [L(5.8, 13, 0.1, 3.8, 8.1, 3.8), L(5.8, 13, 5.8, 0)],
    '5': [[...L(7.2, 13, 1.4, 13), ...A(4, 4.2, 4, 4.2, 138, -150)]],
    '6': [A(4, 4.2, 3.9, 4.2, 0, 360), A(7, 4.2, 6.9, 8.8, 180, 97)],
    '8': [A(4, 9.9, 3.3, 3.1, 0, 360), A(4, 3.4, 3.9, 3.4, 0, 360)],
    '=': [L(0.4, 7, 7.6, 7), L(0.4, 3.2, 7.6, 3.2)],
    '.': [dot(4, 0.2)],
    '*': [L(4, 10.6, 4, 3.4), L(0.9, 8.8, 7.1, 5.2), L(0.9, 5.2, 7.1, 8.8)],
    '(': [A(8.6, 5.5, 5.4, 9, 127, 233)],
    ')': [A(-0.6, 5.5, 5.4, 9, 53, -53)],
    "'": [L(4.3, 13.6, 3.8, 10.4)],
    '?': [[...A(4, 10, 3.7, 3.2, 165, -62), ...L(4, 5.6, 4, 3.8)], dot(4, 0.2)],
    ' ': [],
  };
  const chars = Object.keys(G);
  const index = Object.fromEntries(chars.map((c, i) => [c, i]));
  const rows = Math.ceil(chars.length / COLS);
  const cellW = CW * PPU, cellH = CH * PPU;

  function segDist(px, py, ax, ay, bx, by) {
    const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy;
    let t = l2 > 0 ? ((px - ax) * dx + (py - ay) * dy) / l2 : 0;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    return Math.hypot(px - ax - dx * t, py - ay - dy * t);
  }
  let atlasData = null;
  function atlas() {
    if (atlasData) return atlasData;
    const W = COLS * cellW, H = rows * cellH;
    const data = new Uint8Array(W * H).fill(255);
    chars.forEach((c, gi) => {
      const segs = [];
      for (const poly of G[c]) for (let i = 0; i + 1 < poly.length; i++) segs.push([poly[i][0], poly[i][1], poly[i + 1][0], poly[i + 1][1]]);
      const ox = (gi % COLS) * cellW, oy = Math.floor(gi / COLS) * cellH;
      const best = new Float32Array(cellW * cellH).fill(RANGE);
      for (const [ax, ay, bx, by] of segs) {
        const x0 = Math.max(0, Math.floor((Math.min(ax, bx) - RANGE - X0) * PPU)), x1 = Math.min(cellW - 1, Math.ceil((Math.max(ax, bx) + RANGE - X0) * PPU));
        const y0 = Math.max(0, Math.floor((Y0 + CH - Math.max(ay, by) - RANGE) * PPU)), y1 = Math.min(cellH - 1, Math.ceil((Y0 + CH - Math.min(ay, by) + RANGE) * PPU));
        for (let y = y0; y <= y1; y++) {
          const uy = Y0 + CH - (y + 0.5) / PPU;
          for (let x = x0; x <= x1; x++) {
            const d = segDist(X0 + (x + 0.5) / PPU, uy, ax, ay, bx, by);
            const k = y * cellW + x;
            if (d < best[k]) best[k] = d;
          }
        }
      }
      for (let y = 0; y < cellH; y++) for (let x = 0; x < cellW; x++) data[(oy + y) * W + ox + x] = Math.round(clamp(best[y * cellW + x] / RANGE) * 255);
    });
    atlasData = { data, width: W, height: H };
    return atlasData;
  }

  // Random points on the strokes of a string (units, baseline origin, y up). Used to write text in galaxies.
  function strokePoints(text, count, halfWidth, rng) {
    const segs = [];
    let total = 0;
    for (let ci = 0; ci < text.length; ci++) {
      const g = G[text[ci]];
      if (!g) throw new Error('no glyph for ' + text[ci]);
      for (const poly of g) {
        // full stops and the like are only a speck of stroke (the whole stroke, not one short piece of a curve):
        // give them a solid disc of galaxies
        let whole = 0;
        for (let i = 0; i + 1 < poly.length; i++) whole += Math.hypot(poly[i + 1][0] - poly[i][0], poly[i + 1][1] - poly[i][1]);
        const speck = whole < 0.9;
        for (let i = 0; i + 1 < poly.length; i++) {
          const a = [poly[i][0] + ci * ADV, poly[i][1]], b = [poly[i + 1][0] + ci * ADV, poly[i + 1][1]];
          const len = speck ? 4.2 : Math.hypot(b[0] - a[0], b[1] - a[1]) + 0.004;
          total += len;
          segs.push({ a, b, cum: total, ci, w: speck ? 1.75 : 1 });
        }
      }
    }
    const out = [];
    for (let n = 0; n < count; n++) {
      const u = (n + rng()) / count * total;
      let lo = 0, hi = segs.length - 1;
      while (lo < hi) { const m = (lo + hi) >> 1; if (segs[m].cum < u) lo = m + 1; else hi = m; }
      const s = segs[lo], t = rng(), r = Math.sqrt(rng()) * halfWidth * s.w, ang = rng() * TAU;
      out.push([lerp(s.a[0], s.b[0], t) + Math.cos(ang) * r, lerp(s.a[1], s.b[1], t) + Math.sin(ang) * r, s.ci]);
    }
    return { points: out, length: total };
  }
  const widthUnits = text => Math.max(0, text.length * ADV - 3);
  return { ADV, CW, CH, X0, Y0, PPU, COLS, RANGE, rows, chars, index, atlas, strokePoints, widthUnits, cellW, cellH, has: c => c in G };
})();

// ---------------------------------------------------------------- what text is on screen at time t
// Returns { glyphs:[{x,y,s,g,a,col,weight,glow}], rects:[{x,y,w,h,a,col,glow}] } in 1920x1080 pixels (y down).
const TEXT_BIG = 7.0, TEXT_LINE = 5.1, TEXT_FINAL = 5.5;
const INK = [1.0, 0.965, 0.91];
const blinkOn = t => ((t % 1.0) + 1.0) % 1.0 < 0.56;

function layoutText(t) {
  const glyphs = [], rects = [];
  const W = 1920, H = 1080;
  const caret = (cx, baseY, s, a, glow = 1) => rects.push({ x: cx - 0.85 * s, y: baseY - 13.8 * s, w: 1.7 * s, h: 15.2 * s, a, col: INK, glow });
  const put = (str, left, baseY, s, a, extra = {}) => {
    for (let i = 0; i < str.length; i++) if (str[i] !== ' ') glyphs.push({ x: left + i * FONT.ADV * s, y: baseY, s, g: FONT.index[str[i]], a, col: INK, weight: 0.78, glow: extra.glow ?? 0.5, rot: 0 });
  };
  const L0 = TYPING.lines[0];

  // ---- opening: dead centre, large, centred as it grows
  if (t < 1.0) {
    let n = 0;
    while (n < L0.text.length && L0.times[n] <= t) n++;
    const str = L0.text.slice(0, n), s = TEXT_BIG, baseY = H / 2 + 6.2 * s;
    const typing = t >= PROGRAM[0].type[0] - 0.02 && t <= L0.times[L0.times.length - 1] + 0.1;
    const w = (str.length ? FONT.widthUnits(str) + 3.4 : 0) * s;
    const left = W / 2 - w / 2;
    put(str, left, baseY, s, 1);
    const cx = str.length ? left + str.length * FONT.ADV * s - 0.6 * s : W / 2;
    if (typing || n === 0 ? (typing || blinkOn(t)) : blinkOn(t - 0.85)) caret(cx, baseY, s, 1);
    return { glyphs, rects };
  }
  // ---- the first line falls away as the star ignites
  if (t < 2.1) {
    const s = TEXT_BIG, baseY = H / 2 + 6.2 * s, w = (FONT.widthUnits(L0.text) + 3.4) * s, left = W / 2 - w / 2;
    const u = t - 1.0;
    const rng = mulberry32(77);
    for (let i = 0; i < L0.text.length; i++) {
      const r1 = rng(), r2 = rng(), r3 = rng();
      if (L0.text[i] === ' ') continue;
      const x = left + i * FONT.ADV * s;
      const away = (x + 4 * s - W / 2) / (W / 2);
      const fall = Math.max(0, u - 0.02 - 0.09 * r1);
      glyphs.push({
        x: x + away * 560 * fall * fall + (r2 - 0.5) * 120 * fall, y: baseY + 1250 * fall * fall - 90 * fall * r3,
        s: s * (1 + 0.5 * fall), g: FONT.index[L0.text[i]], a: 1 - smooth(0.4, 0.95, fall), col: INK, weight: 0.78,
        glow: 0.5 + 2.5 * Math.exp(-u * 6), rot: (r2 - 0.5) * 5 * fall,
      });
    }
  }
  // ---- the current line, low in frame
  const s = TEXT_LINE, baseY = H - 124;
  for (let li = 1; li < PROGRAM.length; li++) {
    const l = TYPING.lines[li];
    const t0 = PROGRAM[li].type[0] - 0.45, tE = PROGRAM[li].enter;
    if (t < t0 || t > tE + 0.55) continue;
    let str = '', selected = null;
    let n = 0;
    while (n < l.text.length && l.times[n] <= t) n++;
    str = l.text.slice(0, n);
    let typingNow = t >= PROGRAM[li].type[0] && t <= PROGRAM[li].type[1] + 0.05;
    if (l.edit) {
      const e = l.edit;
      if (t >= e.select[0] && t < e.over[0]) {
        const k = Math.round(smooth(e.select[0], e.select[1], t) * (l.text.length - e.from));
        selected = [l.text.length - k, l.text.length];
        typingNow = true;
      }
      if (t >= e.over[0]) {
        let m = 0;
        while (m < e.text.length && l.overTimes[m] <= t) m++;
        if (m > 0) str = l.text.slice(0, e.from) + e.text.slice(0, m);
        else selected = [e.from, l.text.length];
        typingNow = t <= e.over[1] + 0.05;
      }
    }
    const finalText = PROGRAM[li].code;
    const refLen = l.edit ? l.edit.first.length : finalText.length;
    const left = W / 2 - (FONT.widthUnits('x'.repeat(refLen)) * s) / 2;
    const appear = smooth(t0, t0 + 0.12, t);
    const u = t - tE;
    if (u < 0) {
      if (selected && selected[1] > selected[0]) rects.push({ x: left + selected[0] * FONT.ADV * s - 1.2 * s, y: baseY - 15.2 * s, w: (selected[1] - selected[0]) * FONT.ADV * s - 0.2 * s, h: 18.4 * s, a: 0.92, col: [0.16, 0.42, 0.95], glow: 0 });
      put(str, left, baseY, s, appear);
      if (typingNow || blinkOn(t)) caret(left + str.length * FONT.ADV * s - 0.6 * s, baseY, s, appear);
    } else {
      // Enter: the line launches upward, letter by letter, and burns out
      const rng = mulberry32(300 + li);
      for (let i = 0; i < finalText.length; i++) {
        const r1 = rng(), r2 = rng();
        if (finalText[i] === ' ') continue;
        const f = Math.max(0, u - 0.012 * i * 0.4 - 0.03 * r1);
        glyphs.push({
          x: left + i * FONT.ADV * s + (i - finalText.length / 2) * 90 * f * f + (r2 - 0.5) * 40 * f,
          y: baseY - 900 * f * f - 20 * f, s: s * (1 + 0.18 * Math.exp(-u * 14)), g: FONT.index[finalText[i]],
          a: 1 - smooth(0.12, 0.42, f), col: INK, weight: 0.78, glow: 0.5 + 3 * Math.exp(-u * 9), rot: (r2 - 0.5) * 2.4 * f,
        });
      }
    }
  }
  // ---- everything arrives in one point: it lights up as the last of the spiral falls into it
  if (t >= 46.3 && t < 47.0) {
    const k = smooth(46.3, 46.98, t), w = 1.7 * TEXT_BIG * (0.4 + 0.6 * k);
    rects.push({ x: W / 2 - w / 2, y: H / 2 - w / 2, w, h: w, a: k, col: INK, glow: 1 + 6 * k, round: 1 });
  }
  // ---- finale
  if (t >= 47.0) {
    const F = TYPING.finale, sf = TEXT_FINAL, gap = 26 * sf;
    const y1 = H / 2 - gap / 2 + 6.2 * sf, y2 = H / 2 + gap / 2 + 6.2 * sf;
    let n = 0;
    while (n < F.text.length && F.times[n] <= t) n++;
    let erased = 0;
    while (erased < F.eraseTimes.length && F.eraseTimes[erased] <= t) erased++;
    const str = F.text.slice(0, n - erased);
    const parts = str.split('\n');
    const lineLeft = p => W / 2 - ((p.length ? FONT.widthUnits(p) + 3.4 : 0) * sf) / 2;
    const ys = [y1, y2];
    parts.forEach((p, k) => put(p, lineLeft(p), ys[k], sf, 1));
    const k = parts.length - 1, last = parts[k];
    let cx = last.length ? lineLeft(last) + last.length * FONT.ADV * sf - 0.6 * sf : W / 2;
    let cy = ys[k], cs = sf;
    const baseC = H / 2 + 6.2 * TEXT_BIG;
    if (t < FINALE.slideIn[1]) { // the point becomes the cursor and slides into place
      const grow = smoother(47.93, 48.36, t), u = smoother(FINALE.slideIn[0], FINALE.slideIn[1], t);
      // the single point of the collapse, then the caret
      const mx = W / 2, my = lerp(H / 2, y1 - 6.2 * sf, u);
      const h = lerp(1.7 * TEXT_BIG, 15.2 * lerp(TEXT_BIG, sf, u), grow);
      const wdt = lerp(1.7 * TEXT_BIG, 1.7 * lerp(TEXT_BIG, sf, u), grow);
      rects.push({ x: mx - wdt / 2, y: my - h / 2, w: wdt, h, a: 1, col: INK, glow: 1 + 2 * (1 - grow) + 4 * Math.exp(-(t - 47) * 9), round: 1 - grow });
      return { glyphs, rects };
    }
    if (t >= FINALE.slideBack[0]) {
      const u = smoother(FINALE.slideBack[0], FINALE.slideBack[1], t);
      cy = lerp(y1, baseC, u);
      cs = lerp(sf, TEXT_BIG, u);
    }
    const busy = (t >= F.times[0] - 0.05 && t <= F.times[F.times.length - 1] + 0.1) || (t >= F.eraseTimes[0] - 0.05 && t <= F.eraseTimes[F.eraseTimes.length - 1] + 0.08) ||
      (t >= FINALE.slideBack[0] - 0.02 && t <= FINALE.slideBack[1] + 0.02) || t < 49.0;
    if (busy || blinkOn(t)) caret(cx, cy, cs, 1);
  }
  return { glyphs, rects };
}
