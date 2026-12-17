// ---------- lettering: every glyph is a few pen strokes, turned into a distance field, then ray-traced as a solid
// cell: x 0..60, baseline 0, x-height 48, capitals 70. M/L/C are pen moves, E cx cy rx ry from to is an elliptical arc.
const FONT = {
  a: 'E29 24 18 24 0 360M47 48L47 0', b: 'M13 72L13 0E31 24 18 24 0 360', c: 'E32 24 19 24 48 312', d: 'M47 72L47 0E29 24 18 24 0 360', e: 'M12 26L48 26E30 24 18.5 24 5 315',
  f: 'M23 0L23 52E37 53 14 17 180 70M8 45L44 45', g: 'M47 48L47 -4E29 -4 18 15 0 -145E29 24 18 24 0 360', h: 'M13 72L13 0E30 30 17 18 180 0M47 30L47 0', i: 'M17 48L32 48L32 0M14 0L49 0M31 66L31 67', j: 'M20 48L38 48L38 -6E25 -6 13 14 0 -140M37 66L37 67',
  k: 'M14 72L14 0M45 48L15 19M26 29L47 0', l: 'M16 72L31 72L31 12E43 12 12 12 180 270M43 0L49 0', m: 'M9 48L9 0E19.5 35 10.5 13 180 0M30 35L30 0E40.5 35 10.5 13 180 0M51 35L51 0', n: 'M13 48L13 0E30 30 17 18 180 0M47 30L47 0', o: 'E30 24 19 24 0 360',
  p: 'M13 48L13 -20E31 24 18 24 0 360', q: 'M47 48L47 -20E29 24 18 24 0 360', r: 'M16 48L16 0E35 27 19 21 180 48', s: 'M46 39C41 51 14 52 14 36C14 22 47 27 47 12C47 -4 17 -3 12 9', t: 'M24 66L24 15E37 15 13 15 180 290M10 48L45 48',
  u: 'M13 48L13 18E30 18 17 18 180 360M47 48L47 0', v: 'M11 48L30 0L49 48', w: 'M7 48L18 0L30 40L42 0L53 48', x: 'M12 48L48 0M48 48L12 0', y: 'M12 48L31 3M49 48L30 1C24 -14 18 -19 10 -18', z: 'M13 48L47 48L13 0L48 0',
  0: 'E30 35 19 35 0 360M30 33L30 37', 1: 'M15 56L31 70L31 0M14 0L48 0', 2: 'M13 54C14 76 47 76 47 52C47 36 24 22 13 0L48 0', 3: 'M14 62C22 74 46 74 46 53C46 38 32 37 26 37M26 37C34 37 48 35 48 18C48 -5 18 -4 12 9', 4: 'M40 0L40 70L11 22L51 22',
  5: 'M45 70L17 70L15 40C22 47 48 47 48 22C48 -4 20 -5 12 8', 6: 'M43 67C24 62 12 44 12 22E30 21 18 21 0 360', 7: 'M12 70L48 70L24 0', 8: 'E30 53 16 17 0 360E30 18.5 19 18.5 0 360', 9: 'M17 3C36 8 48 26 48 48E30 49 18 21 0 360',
  A: 'M9 0L30 70L51 0M16 22L44 22', B: 'M13 0L13 70L28 70C49 70 49 38 28 38L13 38M28 38C54 38 54 0 28 0L13 0', C: 'E32 35 20 35 50 310', D: 'M13 0L13 70L26 70C55 70 55 0 26 0L13 0', E: 'M46 70L14 70L14 0L47 0M14 37L41 37', F: 'M47 70L14 70L14 0M14 36L41 36', G: 'E31 35 20 35 48 335M33 33L50 33L50 12',
  H: 'M12 70L12 0M48 70L48 0M12 36L48 36', I: 'M15 70L45 70M30 70L30 0M15 0L45 0', J: 'M44 70L44 20E28 20 16 20 360 190', K: 'M13 70L13 0M47 70L14 30M24 42L49 0', L: 'M15 70L15 0L48 0', M: 'M10 0L10 70L30 34L50 70L50 0', N: 'M12 0L12 70L48 0L48 70', O: 'E30 35 20 35 0 360',
  P: 'M13 0L13 70L28 70C53 70 53 32 28 32L13 32', Q: 'E30 35 20 35 0 360M34 16L50 -6', R: 'M13 0L13 70L28 70C53 70 53 33 28 33L13 33M30 33L49 0', S: 'M47 58C42 74 13 75 13 53C13 34 48 39 48 18C48 -5 18 -4 11 12', T: 'M9 70L51 70M30 70L30 0', U: 'M12 70L12 20E30 20 18 20 180 360M48 70L48 20',
  V: 'M9 70L30 0L51 70', W: 'M6 70L17 0L30 50L43 0L54 70', X: 'M11 70L49 0M49 70L11 0', Y: 'M10 70L30 34L50 70M30 34L30 0', Z: 'M12 70L48 70L12 0L49 0',
  '=': 'M12 44L48 44M12 24L48 24', '+': 'M30 52L30 16M12 34L48 34', '-': 'M14 34L46 34', '*': 'M30 54L30 24M17 46L43 32M43 46L17 32', '/': 'M46 76L14 -8', '\\': 'M14 76L46 -8', '.': 'M30 1L30 3', ',': 'M31 3L25 -11', ':': 'M30 8L30 10M30 38L30 40', ';': 'M31 8L25 -8M31 38L31 40',
  '(': 'M39 78C20 58 20 12 39 -8', ')': 'M21 78C40 58 40 12 21 -8', '[': 'M40 78L22 78L22 -8L40 -8', ']': 'M20 78L38 78L38 -8L20 -8', '{': 'M42 78C22 80 34 40 18 35C34 30 22 -10 42 -8', '}': 'M18 78C38 80 26 40 42 35C26 30 38 -10 18 -8', '<': 'M46 56L14 34L46 12', '>': 'M14 56L46 34L14 12',
  "'": 'M30 74L30 58', '"': 'M21 74L21 58M39 74L39 58', '`': 'M24 76L34 62', '!': 'M30 72L30 24M30 2L30 3', '?': 'M14 58C18 76 47 76 46 54C45 40 30 38 30 22M30 2L30 3', '&': 'M50 0L18 50C12 72 42 76 40 56C38 44 12 38 12 18C12 -6 44 -4 49 28', '|': 'M30 80L30 -12', '^': 'M14 48L30 72L46 48', '%': 'M47 70L13 0E17 56 8 13 0 360E43 14 8 13 0 360',
  '$': 'M46 56C40 68 14 68 14 50C14 34 47 38 47 18C47 2 18 2 12 14M30 78L30 -8', '#': 'M24 68L16 4M44 68L36 4M10 48L52 48M8 24L50 24', '@': 'E30 30 21 34 -40 300M40 44L40 22C42 14 52 18 51 32E30 31 10 13 0 360', '_': 'M8 -10L52 -10', '~': 'M11 30C18 48 28 40 32 34C38 26 46 24 50 38',
  // key legends and symbols, kept on private codes
  '\x01': 'M44 34L16 34M28 48L14 34L28 20', '\x02': 'M30 8L30 60M12 42L30 62L48 42', '\x03': 'M46 60L46 34L14 34M27 47L13 34L27 21', '\x04': 'M30 60L30 8M12 26L30 6L48 26', '\x05': 'M16 34L44 34M32 48L46 34L32 20', '\x06': 'M30 82L30 -14', // left, up, return, down, right
};
const GLYPHS = Object.keys(FONT).map(k => k), GI = {}; GLYPHS.forEach((g, i) => GI[g] = i + 1); // 0 = blank
const GC = { W: 80, H: 120, COLS: 16, X0: -10, Y0: -30, SC: 1 }; // glyph tile covers x -10..70, y -30..90 (font units)
function glyphSegs(d) {
  const segs = []; let cx = 0, cy = 0, m; const re = /([MLCE])([^MLCE]*)/g;
  while ((m = re.exec(d))) { const n = m[2].trim().split(/[\s,]+/).map(Number);
    if (m[1] === 'M') { cx = n[0]; cy = n[1]; } else if (m[1] === 'L') { segs.push([cx, cy, n[0], n[1]]); cx = n[0]; cy = n[1]; }
    else if (m[1] === 'C') { let px = cx, py = cy; for (let i = 1; i <= 18; i++) { const t = i / 18, u = 1 - t, a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, e = t * t * t, x = a * cx + b * n[0] + c * n[2] + e * n[4], y = a * cy + b * n[1] + c * n[3] + e * n[5]; segs.push([px, py, x, y]); px = x; py = y; } cx = n[4]; cy = n[5]; }
    else { const a0 = n[4] * RAD, a1 = n[5] * RAD, k = Math.max(6, Math.ceil(Math.abs(a1 - a0) / (TAU / 40))); let px = n[0] + n[2] * Math.cos(a0), py = n[1] + n[3] * Math.sin(a0); for (let i = 1; i <= k; i++) { const a = a0 + (a1 - a0) * i / k, x = n[0] + n[2] * Math.cos(a), y = n[1] + n[3] * Math.sin(a); segs.push([px, py, x, y]); px = x; py = y; } cx = px; cy = py; } }
  return segs;
}
// atlas texel = signed distance to the pen stroke edge, in font units
function buildAtlas(scale = 1.6) {
  const tw = Math.round(GC.W * scale), th = Math.round(GC.H * scale), rows = Math.ceil((GLYPHS.length + 1) / GC.COLS), W = tw * GC.COLS, H = th * rows, out = new Float32Array(W * H).fill(40), half = 5.6;
  GLYPHS.forEach((g, i) => { const id = i + 1, ox = (id % GC.COLS) * tw, oy = Math.floor(id / GC.COLS) * th, s = glyphSegs(FONT[g]).map(q => { const dx = q[2] - q[0], dy = q[3] - q[1]; return [q[0], q[1], dx, dy, 1 / Math.max(dx * dx + dy * dy, 1e-9)]; });
    for (let y = 0; y < th; y++) for (let x = 0; x < tw; x++) { const px = GC.X0 + (x + .5) / scale, py = GC.Y0 + (y + .5) / scale; let d = 1e9; for (const q of s) { const ax = px - q[0], ay = py - q[1], h = clamp((ax * q[2] + ay * q[3]) * q[4]), ex = ax - q[2] * h, ey = ay - q[3] * h, e = ex * ex + ey * ey; if (e < d) d = e; } out[(oy + y) * W + ox + x] = Math.sqrt(d) - half; } });
  return { W, H, tw, th, rows, data: out };
}
