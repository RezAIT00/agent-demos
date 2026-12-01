/* =====================================================================
   World 5 — the stone age: a starry night under an enormous moon.
   The journey ends inside a painted rock shelter, on a hand-print.
   ===================================================================== */
const STONE = { fire: [3, 20], cave: [20, -21], mouthAz: -22.5 * DEG, R: 9.2, H: 8.4 };
/* inner wall radius of the shelter as a function of height */
const caveR = (y) => STONE.R * Math.pow(Math.max(1 - Math.pow(clamp(y / STONE.H, 0, 1), 4), 0), 0.25);
const caveBackAz = STONE.mouthAz + Math.PI;
const HAND = (() => { const y = 3.25; const a = caveBackAz; const R = caveR(y) - 0.1; return V3(STONE.cave[0] + Math.sin(a) * R, GY + y, STONE.cave[1] + Math.cos(a) * R); })();
/* lumpiness of the rock, flattened around the painted panel */
function caveNoise(a, y) {
  const x = Math.sin(a) * 9, z = Math.cos(a) * 9;
  const n = (fbm(x * 0.42 + y * 0.31, z * 0.42 - y * 0.27, 4) - 0.47) * 1.5 + (fbm(x * 1.3 - y, z * 1.3 + y * 0.8, 3) - 0.47) * 0.45;
  const da = Math.abs(mod(a - caveBackAz + Math.PI, TAU) - Math.PI) * 9;
  const calm = smooth(2.4, 7.5, Math.hypot(da, (y - 3.2) * 1.2));
  return n * (0.42 + 0.58 * calm);
}

/* ---------- procedural cave paintings drawn with canvas 2D ---------- */
function paintWall(W, H, spanAz, y0, y1) {
  const SS = 2;
  const mk = () => { const c = document.createElement('canvas'); c.width = W * SS; c.height = H * SS; return c; };
  const base = mk(), glow = mk(), bump = mk(), paint = mk();
  /* willReadFrequently keeps these canvases on the CPU rasteriser: the GPU canvas path is not
     bit-reproducible between browser sessions, which would break renderAt(t) determinism */
  const cpu = { willReadFrequently: true };
  const rock = base.getContext('2d', cpu), gl = glow.getContext('2d', cpu), bg = bump.getContext('2d', cpu), pg = paint.getContext('2d', cpu);
  for (const c of [rock, gl, bg, pg]) c.setTransform(SS, 0, 0, SS, 0, 0);
  let g = rock;
  const dot = (ctx, x, y, d) => { ctx.beginPath(); ctx.arc(x, y, d * 0.5, 0, TAU); ctx.fill(); };
  const r = new RNG(40000);
  const arc = caveR(3.2) * spanAz;
  const px = W / arc, py = H / (y1 - y0);
  const at = (du, y) => [W / 2 + du * px, H - (y - y0) * py];
  /* weathered limestone */
  g.fillStyle = '#a89274'; g.fillRect(0, 0, W, H);
  bg.fillStyle = '#808080'; bg.fillRect(0, 0, W, H);
  const tones = ['#bca684', '#7c6a56', '#c9b595', '#6a5a4a', '#a89070', '#d2c0a0', '#8c7660', '#9a8a74'];
  const blot = (ctx, x, y, R, col, a) => { const gr = ctx.createRadialGradient(x, y, 0, x, y, R); gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(0,0,0,0)'); ctx.globalAlpha = a; ctx.fillStyle = gr; ctx.fillRect(x - R, y - R, R * 2, R * 2); ctx.globalAlpha = 1; };
  for (let k = 0; k < 700; k++) blot(g, r.r() * W, r.r() * H, r.range(14, 190), r.pick(tones), r.range(0.14, 0.5));
  for (let k = 0; k < 520; k++) blot(bg, r.r() * W, r.r() * H, r.range(10, 90), r.chance(0.5) ? '#d8d8d8' : '#282828', r.range(0.15, 0.4));
  for (let k = 0; k < 26000; k++) { const x = r.r() * W, y = r.r() * H, s = r.range(0.5, 2.3); const d = r.chance(0.55); g.fillStyle = d ? 'rgba(40,26,16,.26)' : 'rgba(232,212,176,.2)'; dot(g, x, y, s); bg.fillStyle = d ? 'rgba(0,0,0,.34)' : 'rgba(255,255,255,.28)'; dot(bg, x, y, s * 1.5); }
  for (let k = 0; k < 2600; k++) blot(bg, r.r() * W, r.r() * H, r.range(2.5, 11), r.chance(0.5) ? '#f0f0f0' : '#101010', r.range(0.14, 0.34));
  /* fissures */
  for (let k = 0; k < 26; k++) { let x = r.r() * W, y = r.r() * H; let a = r.range(-0.4, 0.4) + (r.chance(0.5) ? Math.PI / 2 : 0.3); g.beginPath(); bg.beginPath(); g.moveTo(x, y); bg.moveTo(x, y); for (let j = 0; j < 22; j++) { a += r.range(-0.55, 0.55); x += Math.cos(a) * 17; y += Math.sin(a) * 17; g.lineTo(x, y); bg.lineTo(x, y); } g.strokeStyle = 'rgba(38,24,14,.3)'; g.lineWidth = r.range(0.7, 2.6); g.stroke(); bg.strokeStyle = 'rgba(0,0,0,.55)'; bg.lineWidth = g.lineWidth * 1.8; bg.stroke(); }

  /* pigment brush: grainy strokes and fills */
  const OCHRE = '#8e2f12', RED = '#a1350f', CHAR = '#1c110a', YEL = '#b8741c', CHALK = '#e4d4b0';
  const grain = (x, y, rad, col, n, a) => { g.fillStyle = col; for (let j = 0; j < n; j++) { const q = r.r() * TAU, d = Math.sqrt(r.r()) * rad; g.globalAlpha = a * r.range(0.35, 1); dot(g, x + Math.cos(q) * d, y + Math.sin(q) * d, r.range(0.8, 2.8)); } g.globalAlpha = 1; };
  const smoothPath = (ctx, pts, closed) => { ctx.beginPath(); const n = pts.length; ctx.moveTo(pts[0][0], pts[0][1]); for (let k = 0; k < (closed ? n : n - 1); k++) { const p0 = pts[(k - 1 + n) % n], p1 = pts[k], p2 = pts[(k + 1) % n], p3 = pts[(k + 2) % n]; const a = !closed && k === 0 ? p1 : p0, b = !closed && k === n - 2 ? p2 : p3; ctx.bezierCurveTo(p1[0] + (p2[0] - a[0]) / 6, p1[1] + (p2[1] - a[1]) / 6, p2[0] - (b[0] - p1[0]) / 6, p2[1] - (b[1] - p1[1]) / 6, p2[0], p2[1]); } if (closed) ctx.closePath(); };
  const stroke = (pts, col, wdt, a = 0.9) => { g.strokeStyle = col; g.lineCap = 'round'; g.lineJoin = 'round'; for (let pass = 0; pass < 3; pass++) { g.globalAlpha = a * (pass ? 0.35 : 0.8); g.lineWidth = wdt * (pass ? r.range(0.5, 1.5) : 1); smoothPath(g, pts.map(([x, y]) => [x + r.range(-1.6, 1.6) * pass, y + r.range(-1.6, 1.6) * pass]), false); g.stroke(); } g.globalAlpha = 1; for (let k = 0; k < pts.length; k++) grain(pts[k][0], pts[k][1], wdt * 1.2, col, 12, 0.5); };
  const fillShape = (pts, col, a) => { g.save(); smoothPath(g, pts, true); g.globalAlpha = a; g.fillStyle = col; g.fill(); g.clip(); const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]); const x0 = Math.min(...xs), x1 = Math.max(...xs), yy0 = Math.min(...ys), yy1 = Math.max(...ys); for (let k = 0; k < 80; k++) blot(g, r.range(x0, x1), r.range(yy0, yy1), r.range(10, 46), r.pick([col, '#c25a1c', '#3a1a0a', '#9a7a52']), r.range(0.14, 0.4)); g.restore(); g.globalAlpha = 1; };
  const animal = (kind, du, y, s, face, col, a = 0.85) => {
    const [cx, cy] = at(du, y); const S = s * px; const P = (list) => list.map(([x, yy]) => [cx + x * S * face, cy - yy * S]);
    if (kind === 'bison') {
      fillShape(P([[-1.0, 0.18], [-0.82, 0.52], [-0.35, 0.58], [0.05, 0.9], [0.42, 0.82], [0.68, 0.5], [0.98, 0.42], [1.06, 0.14], [0.92, -0.06], [0.68, 0.02], [0.46, -0.18], [0.0, -0.1], [-0.42, -0.16], [-0.74, -0.06], [-0.96, -0.02]]), col, a);
      stroke(P([[-0.98, 0.2], [-0.8, 0.52], [-0.35, 0.58], [0.05, 0.9], [0.42, 0.82], [0.7, 0.5], [0.98, 0.42], [1.06, 0.14], [0.9, -0.06]]), CHAR, S * 0.045);
      stroke(P([[0.78, 0.46], [0.84, 0.72], [1.04, 0.78]]), CHAR, S * 0.05); stroke(P([[0.92, 0.4], [1.1, 0.58], [1.22, 0.5]]), CHAR, S * 0.04);
      for (const [x0, x1, k] of [[0.52, 0.64, 1], [0.36, 0.3, 0], [-0.58, -0.46, 1], [-0.78, -0.92, 0]]) stroke(P([[x0, -0.08], [(x0 + x1) / 2 + 0.03, -0.34], [x1, -0.62 - k * 0.04]]), CHAR, S * (0.07 - k * 0.012));
      stroke(P([[-0.98, 0.18], [-1.18, 0.34], [-1.14, 0.0], [-1.22, -0.18]]), CHAR, S * 0.03);
      stroke(P([[0.2, 0.74], [0.3, 0.4], [0.56, 0.18], [0.72, 0.0]]), CHAR, S * 0.09, 0.55); const [ex, ey] = P([[0.88, 0.26]])[0]; grain(ex, ey, S * 0.035, CHAR, 90, 1);
    } else if (kind === 'horse') {
      fillShape(P([[-0.82, 0.3], [-0.55, 0.44], [-0.1, 0.36], [0.28, 0.46], [0.56, 0.86], [0.76, 0.98], [1.02, 0.7], [0.94, 0.6], [0.72, 0.68], [0.6, 0.26], [0.36, -0.04], [-0.18, -0.1], [-0.6, -0.04], [-0.82, 0.12]]), col, a);
      stroke(P([[-0.82, 0.3], [-0.55, 0.45], [-0.1, 0.37], [0.28, 0.47], [0.55, 0.87], [0.77, 0.99], [1.03, 0.7], [0.93, 0.6]]), CHAR, S * 0.035);
      for (let k = 0; k < 9; k++) stroke(P([[0.3 + k * 0.05, 0.5 + k * 0.056], [0.2 + k * 0.05, 0.62 + k * 0.06]]), CHAR, S * 0.035, 0.75);
      stroke(P([[0.74, 0.99], [0.72, 1.14]]), CHAR, S * 0.035); stroke(P([[0.82, 0.96], [0.86, 1.11]]), CHAR, S * 0.03);
      for (const pts of [[[0.4, -0.02], [0.66, -0.28], [0.92, -0.36]], [[0.24, -0.06], [0.36, -0.36], [0.26, -0.62]], [[-0.5, -0.04], [-0.74, -0.3], [-0.66, -0.58]], [[-0.64, 0.02], [-0.96, -0.16], [-1.16, -0.44]]]) stroke(P(pts), CHAR, S * 0.045);
      stroke(P([[-0.82, 0.3], [-1.08, 0.38], [-1.24, 0.18], [-1.38, 0.2]]), CHAR, S * 0.07, 0.7); const [ex, ey] = P([[0.86, 0.82]])[0]; grain(ex, ey, S * 0.025, CHAR, 60, 1);
    } else if (kind === 'deer') {
      fillShape(P([[-0.6, 0.24], [-0.1, 0.3], [0.34, 0.3], [0.52, 0.68], [0.66, 0.84], [0.88, 0.64], [0.68, 0.58], [0.52, 0.18], [0.3, -0.02], [-0.3, -0.04], [-0.64, 0.08]]), col, a * 0.9);
      for (const pts of [[[0.64, 0.84], [0.56, 1.14], [0.28, 1.26], [0.14, 1.5]], [[0.56, 1.12], [0.76, 1.32], [0.72, 1.5]], [[0.36, 1.23], [0.4, 1.46]], [[0.68, 0.84], [0.86, 1.04], [1.12, 1.1], [1.2, 1.34]], [[0.94, 1.07], [0.94, 1.28]]]) stroke(P(pts), col, S * 0.032);
      for (const pts of [[[0.38, 0.02], [0.46, -0.3], [0.62, -0.56]], [[0.22, -0.02], [0.18, -0.34], [0.12, -0.6]], [[-0.42, -0.02], [-0.58, -0.3], [-0.5, -0.6]], [[-0.56, 0.04], [-0.8, -0.22], [-0.94, -0.5]]]) stroke(P(pts), col, S * 0.04);
    } else {
      stroke(P([[-0.9, -0.5], [-0.98, 0.1], [-0.68, 0.48], [-0.2, 0.5], [0.2, 0.84], [0.56, 0.82], [0.74, 0.52], [0.72, 0.14], [0.86, -0.18], [0.92, -0.46], [1.06, -0.5]]), col, S * 0.06);
      stroke(P([[0.64, 0.24], [0.82, -0.04], [1.1, -0.1], [1.28, 0.14]]), CHALK, S * 0.055, 0.8);
      for (const x of [-0.72, -0.4, 0.14, 0.42]) stroke(P([[x, -0.02], [x + 0.03, -0.3], [x, -0.6]]), col, S * 0.075);
      for (let k = 0; k < 22; k++) { const x = -0.75 + k * 0.058; stroke(P([[x, -0.02 + Math.sin(k) * 0.04], [x - 0.03, -0.2]]), col, S * 0.018, 0.55); }
    }
  };
  const hunter = (du, y, s, face, col) => { const [cx, cy] = at(du, y); const S = s * px; const P = (l) => l.map(([x, yy]) => [cx + x * S * face, cy - yy * S]); stroke(P([[0, 0.34], [0.03, 0.66]]), col, S * 0.09); grain(...P([[0.05, 0.78]])[0], S * 0.085, col, 140, 0.95); stroke(P([[0, 0.34], [-0.22, 0.16], [-0.34, 0]]), col, S * 0.06); stroke(P([[0, 0.34], [0.2, 0.2], [0.2, 0]]), col, S * 0.06); stroke(P([[0.02, 0.58], [0.22, 0.56], [0.36, 0.72]]), col, S * 0.045); stroke(P([[0.02, 0.58], [-0.2, 0.46]]), col, S * 0.045); stroke(P([[-0.1, 0.6], [0.9, 0.86]]), CHAR, S * 0.025); stroke(P([[0.9, 0.86], [0.76, 0.9]]), CHAR, S * 0.03); };

  g = pg;
  animal('bison', -2.75, 4.0, 1.18, 1, RED);
  animal('horse', -0.2, 5.05, 0.82, -1, YEL);
  animal('horse', -4.9, 2.65, 0.86, 1, OCHRE);
  animal('horse', -3.35, 2.15, 0.62, 1, '#4a2a14', 0.75);
  animal('deer', 3.05, 4.45, 0.76, -1, RED);
  animal('mammoth', 4.3, 2.6, 1.0, -1, CHAR);
  animal('bison', -6.1, 4.7, 0.76, 1, '#5a2a10');
  animal('deer', -1.75, 2.0, 0.46, 1, OCHRE);
  animal('horse', 5.9, 4.3, 0.7, -1, YEL);
  animal('bison', 2.4, 1.85, 0.55, -1, OCHRE, 0.7);
  for (let k = 0; k < 6; k++) hunter(-6.2 + k * 0.62 + r.range(-0.1, 0.1), 1.2 + r.range(0, 0.35), 0.62, 1, k % 2 ? CHAR : RED);
  /* rows of finger dots and signs */
  for (const [du, y, n, col] of [[-1.55, 4.9, 9, RED], [1.9, 5.15, 7, CHAR], [-4.3, 5.35, 12, OCHRE], [2.2, 3.05, 5, RED]]) for (let k = 0; k < n; k++) { const [x, yy] = at(du + k * 0.17, y + Math.sin(k * 0.9) * 0.06); grain(x, yy, 0.048 * px, col, 170, 0.95); }
  for (let k = 0; k < 5; k++) stroke([at(3.8 + k * 0.16, 1.35), at(3.86 + k * 0.16, 1.75)], CHAR, 5);

  /* a hand outline (right hand), unit height ~1 */
  const handPath = (ctx, cx, cy, S, rot, mirror = 1) => {
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(rot); ctx.scale(S * mirror, -S);
    ctx.beginPath();
    const capsule = (x0, y0q, x1, y1q, w0, w1) => { const a = Math.atan2(y1q - y0q, x1 - x0); ctx.moveTo(x0 + Math.cos(a + Math.PI / 2) * w0, y0q + Math.sin(a + Math.PI / 2) * w0); ctx.arc(x1, y1q, w1, a + Math.PI / 2, a - Math.PI / 2, true); ctx.arc(x0, y0q, w0, a - Math.PI / 2, a + Math.PI / 2, true); ctx.closePath(); };
    ctx.moveTo(-0.19, -0.5); ctx.bezierCurveTo(-0.22, -0.28, -0.26, -0.12, -0.235, 0.06); ctx.bezierCurveTo(-0.1, 0.16, 0.12, 0.16, 0.235, 0.05); ctx.bezierCurveTo(0.28, -0.14, 0.2, -0.3, 0.15, -0.5); ctx.closePath();
    capsule(-0.17, 0.0, -0.27, 0.34, 0.064, 0.048); capsule(-0.06, 0.04, -0.08, 0.47, 0.066, 0.05); capsule(0.065, 0.04, 0.095, 0.45, 0.064, 0.048); capsule(0.17, -0.0, 0.265, 0.31, 0.056, 0.042); capsule(0.16, -0.28, 0.41, -0.04, 0.092, 0.052);
    ctx.restore();
  };
  const stencil = (du, y, size, rot, col, mirror = 1) => {
    const [cx, cy] = at(du, y); const S = size * px;
    for (let k = 0; k < 5200; k++) { const q = r.r() * TAU, d = Math.pow(r.r(), 0.72); const x = cx + Math.cos(q) * d * S * 0.72, yy = cy - S * 0.02 + Math.sin(q) * d * S * 0.84; g.globalAlpha = (1 - d) * 0.62 + 0.05; g.fillStyle = col; dot(g, x, yy, r.range(0.7, 3.0)); }
    for (let k = 0; k < 14; k++) blot(g, cx + r.range(-0.28, 0.28) * S, cy + r.range(-0.4, 0.34) * S, r.range(0.2, 0.42) * S, col, 0.34);
    g.globalAlpha = 1; g.save(); handPath(g, cx, cy, S, rot, mirror); g.globalCompositeOperation = 'destination-out'; g.globalAlpha = 0.95; g.fillStyle = '#000'; g.fill(); g.restore(); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  };
  const creases = (ctx, S, mirror, col, a, wdt) => { ctx.strokeStyle = col; ctx.lineCap = 'round'; const lines = [[[-0.2, -0.04], [-0.02, -0.1], [0.2, -0.04]], [[-0.21, -0.15], [0.0, -0.2], [0.13, -0.3]], [[0.1, -0.1], [0.06, -0.26], [0.12, -0.44]], [[-0.22, 0.2], [-0.19, 0.215], [-0.15, 0.2]], [[-0.115, 0.27], [-0.07, 0.285], [-0.025, 0.27]], [[0.04, 0.25], [0.08, 0.265], [0.125, 0.25]], [[0.19, 0.16], [0.225, 0.175], [0.26, 0.155]], [[-0.12, 0.1], [-0.07, 0.115], [-0.01, 0.1]], [[0.03, 0.095], [0.08, 0.108], [0.13, 0.09]]]; for (const L of lines) { ctx.globalAlpha = a * r.range(0.6, 1); ctx.lineWidth = wdt * r.range(0.7, 1.4); ctx.beginPath(); ctx.moveTo(L[0][0] * S * mirror, -L[0][1] * S); ctx.quadraticCurveTo(L[1][0] * S * mirror, -L[1][1] * S, L[2][0] * S * mirror, -L[2][1] * S); ctx.stroke(); } ctx.globalAlpha = 1; };
  const print = (du, y, size, rot, col, mirror = 1, a = 0.95, ctx = g) => { const [cx, cy] = at(du, y); const S = size * px; ctx.save(); ctx.shadowColor = col; ctx.shadowBlur = 5 * SS; handPath(ctx, cx, cy, S, rot, mirror); ctx.globalAlpha = a; ctx.fillStyle = col; ctx.fill(); ctx.shadowBlur = 0; ctx.clip(); for (let k = 0; k < 90; k++) blot(ctx, cx + r.range(-0.45, 0.45) * S, cy + r.range(-0.52, 0.52) * S, r.range(0.03, 0.12) * S, r.pick(['#c4561c', '#6a1a06', '#8a2a0a', '#d06a24']), r.range(0.2, 0.55)); ctx.globalCompositeOperation = 'destination-out'; for (let k = 0; k < 1500; k++) { ctx.globalAlpha = r.range(0.1, 0.55); ctx.fillStyle = '#000'; dot(ctx, cx + r.range(-0.46, 0.46) * S, cy + r.range(-0.54, 0.54) * S, r.range(0.6, 3.2)); } ctx.translate(cx, cy); ctx.rotate(rot); creases(ctx, S, mirror, '#000', 0.55, S * 0.016); ctx.restore(); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; };
  stencil(-1.45, 3.5, 0.62, -0.3, OCHRE, -1);
  stencil(1.62, 3.9, 0.55, 0.34, '#7a2a10');
  stencil(1.45, 2.4, 0.5, 0.12, YEL, -1);
  print(-1.05, 2.78, 0.48, -0.12, OCHRE, -1, 0.82);
  print(2.35, 3.55, 0.44, 0.4, RED, 1, 0.8);
  /* the first signature: a fresh print, ringed in blown ochre */
  const hs = 1.34;
  { const [cx, cy] = at(0, 3.25); const S = hs * px; for (let k = 0; k < 9000; k++) { const q = r.r() * TAU, d = 0.34 + Math.pow(r.r(), 0.9) * 0.52; g.globalAlpha = Math.max(0.04, 0.5 - (d - 0.34) * 0.86); g.fillStyle = r.pick(['#8e2f12', '#a8461a', '#6e220c']); dot(g, cx + Math.cos(q) * d * S * 0.92, cy + Math.sin(q) * d * S, r.range(0.7, 3.1)); } g.globalAlpha = 1; }
  print(0, 3.25, hs, -0.06, '#a62e0a', 1, 0.97);
  g = rock;
  /* pigment soaks into the stone and has flaked off in places */
  pg.save(); pg.globalCompositeOperation = 'destination-out'; pg.fillStyle = '#000';
  for (let k = 0; k < 15000; k++) { const x = r.r() * W, y = r.r() * H; if (Math.hypot(x - W / 2, y - at(0, 3.25)[1]) < hs * px * 0.55) continue; pg.globalAlpha = r.range(0.15, 0.7); dot(pg, x, y, r.range(0.7, 4.4)); }
  pg.restore(); pg.globalAlpha = 1;
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 0.5; g.drawImage(paint, 0, 0); g.globalCompositeOperation = 'multiply'; g.globalAlpha = 0.92; g.drawImage(paint, 0, 0); g.restore();
  {
    const WW = base.width, HH = base.height;
    const A = rock.getImageData(0, 0, WW, HH), B = bg.getImageData(0, 0, WW, HH).data, a = A.data;
    for (let y = 6; y < HH - 6; y++) for (let x = 6; x < WW - 6; x++) {
      const i = (y * WW + x) * 4;
      const slope = (B[i] - B[i + (3 * WW + 5) * 4]) * 0.62 + (B[i] - B[i + (WW + 2) * 4]) * 0.7;
      const f = 1 + clamp(slope / 255, -0.34, 0.34);
      a[i] *= f; a[i + 1] *= f; a[i + 2] *= f;
    }
    rock.putImageData(A, 0, 0);
  }
  /* glow mask: the fresh pigment catches the firelight */
  gl.fillStyle = '#000'; gl.fillRect(0, 0, W, H);
  { const [cx, cy] = at(0, 3.25); const S = hs * px; blot(gl, cx, cy, S * 1.05, 'rgb(104,58,22)', 0.72); gl.save(); handPath(gl, cx, cy, S, -0.06, 1); gl.shadowColor = '#ff9a40'; gl.shadowBlur = 40 * SS; gl.fillStyle = '#cc621c'; gl.fill(); gl.shadowBlur = 0; gl.clip(); for (let k = 0; k < 120; k++) blot(gl, cx + r.range(-0.45, 0.45) * S, cy + r.range(-0.52, 0.52) * S, r.range(0.03, 0.14) * S, r.pick(['#ffb25c', '#3a1002', '#e87a28', '#240a00']), r.range(0.3, 0.75)); for (let k = 0; k < 1100; k++) { gl.globalAlpha = r.range(0.2, 0.65); gl.fillStyle = r.chance(0.74) ? '#000' : '#ffb464'; dot(gl, cx + r.range(-0.45, 0.45) * S, cy + r.range(-0.52, 0.52) * S, r.range(0.8, 3.6)); } gl.translate(cx, cy); gl.rotate(-0.06); creases(gl, S, 1, '#000', 0.75, S * 0.017); gl.restore(); gl.globalAlpha = 1; }
  const tex = (c, srgb) => { const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
  return { map: tex(base, true), glow: tex(glow, true), bump: tex(bump, false) };
}

/* ---------- the young artist of the last frame: smooth, jointed and fur-clad ---------- */
function artistFigure(U, world) {
  const group = new THREE.Group(); world.scene.add(group);
  const skin = 0xb27a54; const rr = new RNG(31337);
  const add = (b, parent) => { const m = new THREE.Mesh(b.geo(), world.mats.local); m.castShadow = true; m.receiveShadow = true; parent.add(m); return m; };
  const limb = (b, pts, radii, col = skin) => { b.set(col, M.PLAIN); const curve = new THREE.CatmullRomCurve3(pts.map((p) => V3(...p))); const P2 = curve.getPoints(28); b.tube(P2, (u) => { const f = u * (radii.length - 1); const i = Math.min(Math.floor(f), radii.length - 2); return lerp(radii[i], radii[i + 1], f - i); }, 16, true); b.sphere(radii[0], 14, 10, ...pts[0]); b.sphere(radii[radii.length - 1], 14, 10, ...pts[pts.length - 1]); };
  const body = new MB();
  for (const s of [1, -1]) { limb(body, [[s * 0.052, 0.45, 0], [s * 0.06, 0.25, 0.012], [s * 0.062, 0.03, 0]], [0.05, 0.032, 0.021]); body.set(skin, M.PLAIN); body.sphere(0.03, 10, 8, s * 0.063, 0.018, 0.03, 1, 0.6, 1.9); }
  body.push(); body.sc(1, 1, 0.64); body.set(skin, M.PLAIN); body.lathe([[0.078, 0.43], [0.072, 0.53], [0.088, 0.62], [0.112, 0.71], [0.114, 0.755], [0.086, 0.79], [0.036, 0.815]], 28); body.pop();
  body.set(0x6a4422, M.FUR); body.push(); body.sc(1, 1, 0.72); body.lathe([[0.122, 0.3], [0.106, 0.38], [0.09, 0.47], [0.084, 0.52]], 36, { shape: (a, y) => 1 + (y < 0.33 ? 0.09 * Math.sin(a * 13) + 0.05 * Math.sin(a * 29) : 0.02 * Math.sin(a * 17)) }); body.pop();
  body.set(0x5a3a1c, M.FUR); body.tube([[-0.108, 0.76, 0.005], [-0.04, 0.68, 0.078], [0.07, 0.54, 0.062], [0.082, 0.5, 0.0], [0.05, 0.55, -0.066], [-0.04, 0.69, -0.074], [-0.108, 0.76, 0.005]].map((p) => V3(...p)), 0.024, 10);
  body.set(0x2a1a0c, M.HIDE); body.torus(0.087, 0.011, 36, 6, 0, 0.485, 0);
  body.set(0xe8dcc0, M.GLOSS); for (let i = -5; i <= 5; i++) body.sphere(0.0075, 8, 6, i * 0.0125, 0.783 - Math.cos(i * 0.28) * 0.02, 0.066 - Math.abs(i) * 0.0016);
  /* the left arm hangs, holding a shell of pigment */
  limb(body, [[0.116, 0.755, 0], [0.152, 0.62, 0.012], [0.16, 0.5, 0.06]], [0.034, 0.023, 0.016]);
  body.set(0x8a2408, M.DIRT); body.sphere(0.028, 12, 8, 0.162, 0.482, 0.078, 1.25, 0.5, 1);
  add(body, group);
  const head = new THREE.Group(); head.position.set(0, 0.82, 0); group.add(head);
  const h = new MB(); h.set(skin, M.PLAIN); h.cyl(0.03, 0.028, 0.065, 16, 0, -0.03, 0); h.sphere(0.074, 28, 20, 0, 0.085, 0.004, 0.93, 1.07, 0.98); h.sphere(0.014, 10, 8, 0, 0.074, 0.075, 0.85, 1.2, 1); for (const s of [1, -1]) h.sphere(0.016, 10, 8, s * 0.07, 0.08, 0.002, 0.5, 1, 0.85);
  h.set(0x140c06, M.PLAIN); for (const s of [1, -1]) h.sphere(0.0085, 8, 6, s * 0.026, 0.098, 0.068);
  h.set(0x1c1008, M.FUR); h.sphere(0.083, 28, 20, 0, 0.1, -0.012, 1.02, 1.03, 1.03, 0, 1.72);
  for (let k = 0; k < 78; k++) { const a = Math.PI * 0.42 + (k / 77) * Math.PI * 1.16; const R = 0.074 + rr.range(-0.004, 0.012); const x = Math.sin(a) * R, z = Math.cos(a) * R - 0.006; const len = rr.range(0.13, 0.24); h.set(rr.pick([0x1c1008, 0x2a180a, 0x140a04]), M.FUR); h.tube([V3(x * 0.55, 0.168 - rr.r() * 0.02, z * 0.55), V3(x * 1.06, 0.1, z * 1.1), V3(x * 1.08 + rr.range(-0.012, 0.012), 0.1 - len * 0.55, z * 1.18), V3(x * 0.92 + rr.range(-0.02, 0.02), 0.1 - len, z * 1.12)], (u) => 0.0135 * (1 - u * 0.78), 6, true); }
  h.set(0xa8481c, M.CLOTH); h.push(); h.at(0, 0.128, -0.006); h.rx(-0.12); h.torus(0.082, 0.0075, 44, 6); h.pop();
  add(h, head);
  /* the painting arm, reaching up to the wall */
  const arm = new THREE.Group(); arm.position.set(-0.114, 0.755, 0); group.add(arm);
  const ab = new MB(); limb(ab, [[0, 0, 0], [-0.075, 0.075, 0.085], [-0.092, 0.19, 0.2]], [0.036, 0.0235, 0.0155]);
  ab.set(skin, M.PLAIN); ab.sphere(0.022, 14, 10, -0.094, 0.208, 0.213, 1, 1.15, 0.7);
  for (let f = 0; f < 4; f++) ab.tube([V3(-0.112 + f * 0.012, 0.218, 0.214), V3(-0.115 + f * 0.0135, 0.244, 0.224), V3(-0.116 + f * 0.0145, 0.258, 0.238)], (u) => 0.0058 * (1 - u * 0.3), 7, true);
  ab.tube([V3(-0.076, 0.2, 0.214), V3(-0.062, 0.221, 0.23), V3(-0.068, 0.238, 0.244)], (u) => 0.0068 * (1 - u * 0.3), 7, true);
  ab.set(0x9a2a0a, M.DIRT); ab.sphere(0.017, 12, 9, -0.093, 0.242, 0.238);
  ab.set(0x2a1a0c, M.HIDE); ab.push(); ab.at(-0.088, 0.155, 0.168); ab.rx(0.78); ab.rz(0.14); ab.torus(0.0205, 0.0048, 24, 6); ab.pop();
  add(ab, arm);
  group.userData = { arm, head };
  return group;
}

/* ---------- hide shelters ---------- */
function tipiGeo(v) {
  const b = new MB(); const rng = new RNG(700 + v);
  const hide = [0x8a6238, 0x9c7448, 0x74502e, 0xa8845a][v]; const H = 2.5 + (v % 2) * 0.5, R = 1.25 + (v % 3) * 0.15;
  const n = 11; const door = 0;
  for (let k = 0; k < n; k++) {
    const a = ((k + 0.5) / n) * TAU - Math.PI / n, a2 = a + TAU / n;
    const P = (q, rr, y) => [Math.sin(q) * rr, y, Math.cos(q) * rr];
    const c = new THREE.Color(hide).multiplyScalar(rng.range(0.82, 1.12));
    if (k === door) { b.set(0xff9a40, M.GLOW, 0.85); b.tri(P(a, R * 0.88, 0), P(a2, R * 0.88, 0), P((a + a2) / 2, R * 0.28, H * 0.58)); b.set(c, M.HIDE); b.tri(P(a, R, 0), P(a, R * 0.45, H * 0.6), P(a - 0.28, R * 1.06, 0.02)); b.tri(P(a, R * 0.45, H * 0.6), P(a, R, 0), P(a - 0.28, R * 1.06, 0.02)); b.tri(P(a2, R * 0.45, H * 0.6), P(a2, R, 0), P(a2 + 0.28, R * 1.06, 0.02)); b.tri(P(a2, R, 0), P(a2, R * 0.45, H * 0.6), P(a2 + 0.28, R * 1.06, 0.02)); b.set(c, M.HIDE); b.quad(P(a, R * 0.45, H * 0.6), P(a2, R * 0.45, H * 0.6), P(a2, R * 0.08, H), P(a, R * 0.08, H)); }
    else { b.set(c, M.HIDE); const m = (a + a2) / 2; b.quad(P(a, R, 0), P(m, R * 0.95, 0), P(m, R * 0.5, H * 0.52), P(a, R * 0.53, H * 0.52)); b.quad(P(m, R * 0.95, 0), P(a2, R, 0), P(a2, R * 0.53, H * 0.52), P(m, R * 0.5, H * 0.52)); b.quad(P(a, R * 0.53, H * 0.52), P(m, R * 0.5, H * 0.52), P(m, R * 0.08, H), P(a, R * 0.08, H)); b.quad(P(m, R * 0.5, H * 0.52), P(a2, R * 0.53, H * 0.52), P(a2, R * 0.08, H), P(m, R * 0.08, H)); }
    b.set(0x4a3320, M.WOOD); b.rod(P(a, R * 1.04, 0), [-Math.sin(a) * 0.34, H + 0.62, -Math.cos(a) * 0.34], 0.032, 0.022, 4);
    if (k % 2) { b.set(0xc8a878, M.HIDE); b.beam(P(a, R * 0.56, H * 0.5), P(a2, R * 0.56, H * 0.5), 0.07, 0.03); }
  }
  b.set(0x6a5a44, M.ROCK); for (let k = 0; k < 14; k++) { const a = (k / 14) * TAU + 0.2; if (Math.abs(mod(a + Math.PI, TAU) - Math.PI) < 0.45) continue; b.blob(rng.range(0.13, 0.24), 6, 5, Math.sin(a) * R * 1.07, 0.06, Math.cos(a) * R * 1.07, 1, 0.75, 1, 0.35, k, true); }
  return b.geo();
}
function hutGeo() {
  const b = new MB(); const rng = new RNG(77);
  const rows = []; for (let j = 0; j <= 9; j++) { const th = (j / 9) * Math.PI / 2; const row = []; for (let k = 0; k <= 28; k++) { const a = 0.34 + (k / 28) * (TAU - 0.68); const lump = 1 + 0.07 * Math.sin(a * 6 + j) + 0.04 * Math.sin(a * 11 + j * 3); row.push([Math.sin(a) * Math.cos(th) * 1.75 * lump, Math.sin(th) * 1.45 * lump, Math.cos(a) * Math.cos(th) * 1.75 * lump]); } rows.push(row); }
  b.set(0x7a5632, M.HIDE); b.grid(rows, false, true);
  b.set(0xff9440, M.GLOW, 0.75); b.push(); b.at(0, 0, 1.25); b.extrude(archPts(0.82, 0.55, 0.45, 10), 0.08); b.pop();
  b.set(0x8d8168, M.ROCK); for (const s of [1, -1]) b.tube([V3(s * 0.8, 0, 1.78), V3(s * 0.74, 0.74, 1.84), V3(s * 0.42, 1.2, 1.68), V3(-s * 0.06, 1.3, 1.56)], (u) => 0.085 * (1 - u * 0.82), 10, true);
  b.set(0x4a3320, M.WOOD); for (let k = 0; k < 6; k++) { const a = 0.7 + k * 1.0; b.rod([Math.sin(a) * 1.8, 0.0, Math.cos(a) * 1.8], [Math.sin(a) * 0.5, 1.46, Math.cos(a) * 0.5], 0.045, 0.03, 5); }
  b.set(0xd8caac, M.GLOSS); for (let k = 0; k < 16; k++) { const a = 0.55 + (k / 16) * (TAU - 1.1); b.rod([Math.sin(a) * 1.9, 0.06, Math.cos(a) * 1.9], [Math.sin(a + 0.28) * 1.95, 0.16, Math.cos(a + 0.28) * 1.95], 0.07, 0.04, 5); }
  b.set(0x6a5c48, M.ROCK); for (let k = 0; k < 12; k++) { const a = 0.6 + (k / 12) * (TAU - 1.2); b.blob(rng.range(0.18, 0.3), 6, 5, Math.sin(a) * 1.82, 0.07, Math.cos(a) * 1.82, 1, 0.7, 1, 0.35, k, true); }
  return b.geo();
}

function buildStone(i) {
  const w = new World(i, 'stone', 12000); const rng = w.rng;
  w.entryEl = 7 * DEG;
  w.focusPoint = HAND.toArray();
  const back = V3(Math.sin(caveBackAz), 0, Math.cos(caveBackAz)), out = back.clone().negate();
  const sideV = V3(Math.cos(STONE.mouthAz), 0, -Math.sin(STONE.mouthAz));
  /* camera positions inside the shelter, relative to the hand-print */
  const rel = (o, s, y) => HAND.clone().addScaledVector(out, o).addScaledVector(sideV, s).add(V3(0, y, 0)).toArray();
  w.path = [
    { t: 32.75, p: [-12.5, GY + 14.5, 67], look: [-34, GY + 8, -4], fov: 58, focus: 55, ap: 0.3 },
    { t: 34.3, p: [-12.5, GY + 7.8, 40], look: [2, GY + 2.2, 20], fov: 55, focus: 24, ap: 0.55 },
    { t: 35.7, p: [11.5, GY + 5.8, 31.5], look: [1.5, GY + 2.2, 18], fov: 55, focus: 17, ap: 0.6 },
    { t: 36.95, p: [15, GY + 4.8, 2.5], look: [20, GY + 3.4, -22], fov: 55, focus: 26, ap: 0.45 },
    { t: 38.25, p: rel(10.8, -0.9, 0.55), look: rel(0, 0.0, -0.05), fov: 52, focus: 10.5, ap: 0.55 },
    { t: 39.2, p: rel(6.3, -0.62, 0.14), look: rel(0, -0.2, -0.2), fov: 49, focus: 6.1, ap: 0.7 },
    { t: 40.0, p: rel(5.3, -0.5, 0.05), look: rel(0, -0.26, -0.24), fov: 48, focus: 5.2, ap: 0.75 }
  ];
  w.pathPts = samplePath(w, i);
  const std = new MB(); const U = w.U;
  U.uWinCol.value.set(0xff9a40); U.uAccent.value.set(0x8fb4ff); U.uWave.value = 0.2;
  const MOON = dirFromAzEl(-168.5 * DEG, 15.5 * DEG);

  makeSky(w, /* glsl */`
    float el=d.y; vec2 hd=normalize(d.xz+1e-6); vec3 md=uMoon;
    col=mix(vec3(.020,.045,.100), vec3(.0045,.0105,.036), smoothstep(-.02,.34,el));
    col=mix(col, vec3(.0012,.0028,.0135), smoothstep(.3,.9,el));
    /* the milky way and its dust lanes */
    vec3 mwn=normalize(vec3(.52,.55,-.65));
    float band=exp(-pow(dot(d,mwn)*4.6,2.));
    float mw=fbm3(d*5.2+3.), mw2=fbm3(d*12.5+mw*2.4);
    float lane=smoothstep(.44,.66,fbm3(d*9.-5.+mw))*exp(-pow(dot(d,mwn)*13.,2.));
    col+=vec3(.030,.034,.062)*band*(.2+2.4*mw2*mw2)*(1.-lane*.78)*smoothstep(.0,.18,el);
    col+=vec3(.026,.014,.028)*band*pow(mw,3.)*2.*(1.-lane);
    for(int L=0;L<3;L++){
      float sc= L==0?85.: (L==1?190.:360.);
      vec3 q=d*sc; vec3 c=floor(q); float h=h31(c+float(L)*19.);
      float th= L==2 ? .948-band*.09 : .958;
      if(h>th){ vec3 o=vec3(h31(c+1.3),h31(c+2.7),h31(c+4.1))*.6+.2; float dist=length(fract(q)-o);
        float tw=.7+.3*sin(uTime*(1.4+h*4.)+h*130.);
        float br=pow((h-th)/(1.-th),3.4)*(L==0?4.6:(L==1?1.6:.6))+.035;
        col+=mix(vec3(1.,.8,.58),vec3(.62,.78,1.),h31(c+9.))*br*tw*smoothstep(.27,.02,dist)*smoothstep(.02,.16,el); }
    }
    /* the enormous moon */
    float cm=dot(d,md); float ang=acos(clamp(cm,-1.,1.)); const float MR=.104;
    vec3 mx=normalize(cross(vec3(0.,1.,0.),md)); vec3 my=cross(md,mx);
    vec2 mp=vec2(dot(d,mx),dot(d,my))/sin(MR);
    float rr=length(mp);
    col+=vec3(.20,.27,.42)*exp(-max(ang-MR,0.)*17.)*.62 + vec3(.07,.11,.22)*exp(-max(ang-MR,0.)*4.2)*.55;
    if(cm>0. && rr<1.04){
      vec3 n=vec3(mp, sqrt(max(1.-rr*rr,0.)));
      float maria=smoothstep(.46,.66,fbm3(n*2.1+vec3(3.1,1.7,.4)));
      float fine=fbm3(n*9.+2.);
      float crat=0.;
      for(int k=0;k<3;k++){ float s= k==0?4.2:(k==1?9.:19.); vec3 q=n*s; vec3 c=floor(q); vec3 o=vec3(h31(c+3.),h31(c+7.),h31(c+13.))*.5+.25;
        float rad=.16+.24*h31(c+21.); float dd=length(fract(q)-o);
        if(h31(c+31.)>.45){ crat+= (smoothstep(rad*.34,0.,abs(dd-rad))*.55 - smoothstep(rad,rad*.2,dd)*.3)*(1.-float(k)*.22); } }
      vec3 surf=mix(vec3(.86,.87,.86), vec3(.44,.47,.54), maria*.88)*(.72+.56*fine)*(1.+crat*.5);
      surf*=.5+.62*pow(max(n.z,0.),.4);
      surf*=1.+.35*smoothstep(.12,0.,length(mp-vec2(-.18,-.55)))+.22*pow(max(vn3(n*vec3(23.,5.,23.))-.6,0.)*2.5,2.)*smoothstep(.9,.1,length(mp-vec2(-.18,-.55)));
      col=mix(col, surf*1.42, smoothstep(1.015,.985,rr));
    }
    /* thin silver clouds drifting past it */
    vec2 cp=d.xz/(max(el,0.)+.2)*vec2(1.0,2.7)+vec2(uTime*.011,0.);
    float cn=fbm2(cp*1.3+fbm2l(cp*.8)*1.5);
    float cl=smoothstep(.55,.82,cn)*smoothstep(.04,.16,el)*(1.-smoothstep(.45,.7,el));
    vec3 ccol=vec3(.016,.026,.058)+vec3(.30,.38,.55)*pow(max(cm,0.),26.)*(1.15-smoothstep(.55,.85,cn));
    col=mix(col, ccol, cl*.62*(1.-.55*smoothstep(1.2,.6,rr)*step(0.,cm)));
    /* far ranges washed in moonlight */
    float glowH=pow(max(dot(vec3(hd.x,0.,hd.y),normalize(vec3(md.x,0.,md.z))),0.),5.);
    float m1=.030+.13*pow(fbm3(vec3(hd*2.7,7.)),1.7)+.010*fbm3(vec3(hd*17.,2.));
    float snow=smoothstep(m1-.03,m1-.004,el+.022*(fbm3(vec3(hd*38.,el*46.))-.5))*smoothstep(.065,.095,m1);
    vec3 mc=mix(vec3(.012,.026,.062), vec3(.045,.075,.135), glowH);
    col=mix(col, mix(mc, vec3(.085,.13,.23)+vec3(.09,.12,.19)*glowH, snow), 1.-smoothstep(m1-.0022,m1+.0022,el));
    float m2=-.004+.052*fbm3(vec3(hd*5.6,12.))+.012*pow(vn3(vec3(hd*85.,1.)),2.);
    col=mix(col, vec3(.0045,.010,.022)+vec3(.01,.018,.036)*glowH, 1.-smoothstep(m2-.0018,m2+.0018,el));
    col=mix(col, vec3(.0035,.006,.012), smoothstep(-.03,-.16,el));
  `, { uMoon: { value: MOON } });

  /* ---------------- terrain: valley, river, mountains, the shelter's crag ---------------- */
  const riverX = (z) => -33 + 8 * Math.sin(z * 0.048 + 0.4) - smooth(20, 70, z) * 13;
  const [CX, CZ] = STONE.cave;
  const [FX, FZ] = STONE.fire;
  const hf = (x, z) => {
    const rr = Math.hypot(x, z);
    let y = GY + (fbm(x * 0.055, z * 0.055, 4) - 0.47) * 2.6;
    y += smooth(66, 88, rr) * (2 + 9 * fbm(x * 0.05 + 8, z * 0.05, 3));
    const dr = Math.abs(x - riverX(z)); y = lerp(GY - 1.35, y, smooth(5.2, 8.6, dr));
    /* level camp ground and the cave floor */
    y = lerp(GY, y, smooth(9, 17, Math.hypot(x - FX, z - FZ)));
    const dc = Math.hypot(x - CX, z - CZ);
    y = lerp(GY, y, smooth(11.5, 16, dc));
    const dm = Math.abs(mod(Math.atan2(x - CX, z - CZ) - STONE.mouthAz + Math.PI, TAU) - Math.PI);
    y = lerp(GY, y, smooth(0.55, 1.0, dm) + smooth(20, 28, dc));
    /* the hill the shelter is carved into */
    const behind = smooth(1.25, 2.1, dm);
    y += behind * smooth(11.4, 16, dc) * (1 - smooth(20, 33, dc)) * (6 + 4 * fbm(x * 0.14, z * 0.14, 3));
    return y;
  };
  terrain(w, hf, (x, z, y, c) => {
    const dr = Math.abs(x - riverX(z)); const dc = Math.hypot(x - CX, z - CZ);
    c.set(0x2c3e24).lerp(COL(0x4a4a28), smooth(0.4, 0.72, fbm(x * 0.075, z * 0.075, 3)));
    if (dr < 7.8) c.set(0x4a4436);
    const df = Math.hypot(x - FX, z - FZ); if (df < 12) c.lerp(COL(0x6a5034), 1 - smooth(6, 12, df));
    const edgeN = dc + (fbm(x * 0.45, z * 0.45, 3) - 0.5) * 6; if (edgeN < 12.4) c.lerp(new THREE.Color(0x66503a).multiplyScalar(0.72 + 0.5 * fbm(x * 0.8, z * 0.8, 3)), 1 - smooth(9.6, 12.4, edgeN));
    if (y > GY + 7) c.set(0x4a4a52);
  }, { matFn: (x, z) => (Math.hypot(x - CX, z - CZ) + (fbm(x * 0.45, z * 0.45, 3) - 0.5) * 6 < 11.4 || Math.hypot(x - FX, z - FZ) < 7 || Math.abs(x - riverX(z)) < 7.6 ? M.DIRT : M.GRASS), rings: 190, segs: 420 });
  underside(w, hf, { c1: 0x4a3828, c2: 0x241a12 });
  {
    const wb = new MB(); const A = [], B = []; for (let k = 0; k <= 130; k++) { const z = -88 + k * 1.37; const x = riverX(z); const cl = (p) => { const R = Math.hypot(p[0], p[2]); if (R > 94) { p[0] *= 94 / R; p[2] *= 94 / R; } return p; }; A.push(cl([x - 7.4, GY - 0.62, z])); B.push(cl([x + 7.4, GY - 0.62, z])); }
    wb.set(0x0a1828, M.WATER); wb.grid([B, A], false, false); w.mesh(wb, 'double', { cast: false });
    /* the moon's broken path on the water */
    const geo = new THREE.BufferGeometry(); const P = []; const I = []; for (let k = 0; k <= 130; k++) { const p = A[k], q = B[k]; P.push(p[0], GY - 0.585, p[2], q[0], GY - 0.585, q[2]); } for (let k = 0; k < 130; k++) { const a = k * 2; I.push(a, a + 1, a + 3, a, a + 3, a + 2); } geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setIndex(I);
    const glit = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: { uTime: U.uTime, uMoon: { value: MOON } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      vertexShader: `varying vec3 vW; void main(){ vec4 wp=modelMatrix*vec4(position,1.); vW=wp.xyz; gl_Position=projectionMatrix*viewMatrix*wp; }`,
      fragmentShader: `uniform float uTime; uniform vec3 uMoon; varying vec3 vW; ${GLSL_NOISE}
        void main(){ vec3 V=normalize(vW-cameraPosition); vec3 R=reflect(V, vec3(0.,1.,0.));
          vec2 p=vW.xz; float n1=vn(p*vec2(1.5,2.3)+vec2(uTime*.9,uTime*.5)), n2=vn(p*vec2(3.1,4.2)-vec2(uTime*1.2,-uTime*.8));
          vec2 hr=normalize(R.xz), hm=normalize(uMoon.xz); float side=hr.x*hm.y-hr.y*hm.x; float front=max(dot(hr,hm),0.);
          float path=exp(-pow(side*9.+(n1-.5)*1.1,2.))*front*exp(-pow((R.y-uMoon.y)*3.2,2.));
          float spark=smoothstep(.66,.9,n1*.55+n2*.55);
          float broad=exp(-pow(side*3.,2.))*front*.07*(.4+n2);
          gl_FragColor=vec4(vec3(.62,.76,1.)*(path*(.2+spark*2.6)+broad),1.); }` }));
    glit.renderOrder = 9; w.fx.add(glit);
  }

  const blocks = [];
  const free = (x, z, rad) => blocks.every((q) => Math.hypot(x - q[0], z - q[1]) > q[2] + rad);
  const flames = new Flames(w, 90);
  const glows = new Glows(w, 420);
  const pools = new Glows(w, 80, { flat: true, order: 9 });
  const smoke = new Smoke(w, 700, { lit: 0x6a5c58, shade: 0x1c1e2a });

  /* ---------------- the painted rock shelter ---------------- */
  {
    const SEG = 220, ROW = 40; const half = 0.84; const mouthTop = 6.1;
    /* the opening: an irregular arch toward the camp.  Each column of the shell
       starts at the arch's height, so the rim is a smooth curve, not stair steps */
    const archTop = (a) => {
      const da = mod(a - STONE.mouthAz + Math.PI, TAU) - Math.PI; const lim = half * (1 + 0.05 * Math.sin(da * 7.3) + 0.03 * Math.sin(da * 17));
      const u = da / lim; if (Math.abs(u) >= 1) return 0;
      return mouthTop * Math.pow(1 - u * u, 0.36) + (0.22 * Math.sin(da * 11) + 0.4 * (fbm(da * 6 + 3, 1.7, 3) - 0.47)) * Math.min(1, (1 - Math.abs(u)) * 5);
    };
    const yAt = (a, j) => { const f = archTop(a); return f + (STONE.H - f) * Math.sin((j / ROW) * Math.PI / 2); };
    const inner = (a, y) => { const R = Math.max(caveR(y) - caveNoise(a, y) * sat((STONE.H - y) / 1.4), 0.0); return [CX + Math.sin(a) * R, GY - 0.25 + (y + 0.25), CZ + Math.cos(a) * R]; };
    const outer = (a, y) => { const u = y / STONE.H; const n = fbm(Math.sin(a) * 4 + y * 0.4, Math.cos(a) * 4 - y * 0.35, 4); const R = (caveR(y * 0.96) + 2.3 + (n - 0.42) * 3.6) * (1 - 0.12 * u * u); return [CX + Math.sin(a) * R, GY - 0.7 + y * 1.28 + u * u * (1.2 + n * 2.4), CZ + Math.cos(a) * R]; };
    const bi = new MB(), bo = new MB();
    const shell = (b, fn) => { const pts = []; for (let j = 0; j <= ROW; j++) { const row = []; for (let k = 0; k <= SEG; k++) { const a = ((k % SEG) / SEG) * TAU; row.push(fn(a, yAt(a, j))); } pts.push(row); } return pts; };
    bi.set(0x877560, M.ROCK); bi.grid(shell(bi, inner), false, true);
    bo.set(0x56535a, M.ROCK); bo.grid(shell(bo, outer), true, false);
    /* the lip of the opening joins inside and outside */
    bo.set(0x6a5c50, M.ROCK);
    for (let k = 0; k < SEG * 2; k++) {
      const a0 = (k / (SEG * 2)) * TAU, a1 = ((k + 1) / (SEG * 2)) * TAU, f0 = archTop(a0), f1 = archTop(a1);
      if (f0 < 0.01 && f1 < 0.01) continue;
      const mid = (an, f, t) => { const A = inner(an, f), B = outer(an, f); const j = (fbm(an * 14, t * 3.1 + f, 3) - 0.47) * 0.85 * Math.sin(t * Math.PI); return [lerp(A[0], B[0], t) + j * 0.4, lerp(A[1], B[1], t) + j, lerp(A[2], B[2], t) + j * 0.4]; };
      for (let q = 0; q < 4; q++) { const A = mid(a0, f0, q / 4), B = mid(a1, f1, q / 4), C = mid(a1, f1, (q + 1) / 4), D = mid(a0, f0, (q + 1) / 4); bo.quad(A, B, C, D); }
    }
    w.mesh(bi, uberMat(U, { env: 0.12, side: THREE.DoubleSide }), { cast: true }); w.mesh(bo, 'double', { cast: true });
    /* boulders heaped around the mouth and over the roof */
    const rb = new MB(); rb.set(0xffffff, M.ROCK); rb.blob(1, 12, 9, 0, 0, 0, 1, 0.75, 0.95, 0.34, 3, true);
    const rocks = [];
    for (let k = 0; k < 150; k++) {
      const a = rng.r() * TAU; const da = mod(a - STONE.mouthAz + Math.PI, TAU) - Math.PI;
      if (Math.abs(da) < half + 0.12) continue;
      const R = rng.range(13.4, 15.8); const x = CX + Math.sin(a) * R, z = CZ + Math.cos(a) * R;
      if (!pathClear(w, x, z, 2.2, hf(x, z) + 3, 1)) continue;
      rocks.push({ x, y: hf(x, z) + rng.range(-0.3, 1.4), z, s: rng.range(0.7, 1.9), ry: rng.r() * 6, rx: rng.range(-0.4, 0.4), c: rng.pick([0x5a5860, 0x4e4c54, 0x66605e]) });
    }
    for (let k = 0; k < 60; k++) { const a = caveBackAz + rng.range(-2.2, 2.2); const R = rng.range(2, 8.6); rocks.push({ x: CX + Math.sin(a) * R, y: GY + 12.6 - R * R * 0.034 + rng.range(-0.3, 0.5), z: CZ + Math.cos(a) * R, s: rng.range(1.0, 2.1), ry: rng.r() * 6, rx: rng.range(-0.3, 0.3), c: rng.pick([0x56545c, 0x4a4850]) }); }
    scatter(w, rb.geo(), rocks, { mat: 'std' });
    blocks.push([CX, CZ, 13]);

    /* the painted panel */
    const spanAz = 1.9, y0 = 0.55, y1 = 6.2;
    const art = paintWall(2048, 1024, spanAz, y0, y1);
    art.map.anisotropy = art.glow.anisotropy = art.bump.anisotropy = 16;
    const PW = 150, PH = 56; const pos = [], uvs = [], idx = [];
    for (let j = 0; j <= PH; j++) { const y = lerp(y0, y1, j / PH); for (let k = 0; k <= PW; k++) { const a = caveBackAz + (k / PW - 0.5) * spanAz; const R = caveR(y) - caveNoise(a, y) - 0.075; pos.push(CX + Math.sin(a) * R, GY + y, CZ + Math.cos(a) * R); uvs.push(1 - k / PW, j / PH); } }
    for (let j = 0; j < PH; j++) for (let k = 0; k < PW; k++) { const a = j * (PW + 1) + k, c = a + PW + 1; idx.push(a, c, c + 1, a, c + 1, a + 1); }
    const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); pg.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); pg.setIndex(idx); pg.computeVertexNormals();
    /* make sure normals face into the shelter */
    { const n = pg.attributes.normal, p = pg.attributes.position; const mid = Math.floor(n.count / 2); const toC = V3(CX - p.getX(mid), 0, CZ - p.getZ(mid)); if (V3(n.getX(mid), n.getY(mid), n.getZ(mid)).dot(toC) < 0) for (let k = 0; k < n.count; k++) n.setXYZ(k, -n.getX(k), -n.getY(k), -n.getZ(k)); }
    const edgeFade = new THREE.MeshStandardMaterial({ map: art.map, bumpMap: art.bump, bumpScale: 6.5, emissiveMap: art.glow, emissive: new THREE.Color(0xffb878), emissiveIntensity: 0.5, roughness: 0.93, metalness: 0, side: THREE.DoubleSide, transparent: false, envMapIntensity: 0.1 });
    edgeFade.onBeforeCompile = (s) => {
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vPanel;').replace('#include <uv_vertex>', '#include <uv_vertex>\nvPanel=uv;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 vPanel; ${GLSL_NOISE}`).replace('#include <alphatest_fragment>', `#include <alphatest_fragment>\n{ vec2 e=smoothstep(vec2(0.), vec2(.1,.09), vPanel)*smoothstep(vec2(0.), vec2(.1,.14), 1.-vPanel); float k=e.x*e.y; if(k < .52*vn(vPanel*vec2(60.,32.))+.2*vn(vPanel*vec2(170.,90.))) discard; diffuseColor.rgb=mix(vec3(.23,.18,.13), diffuseColor.rgb, smoothstep(.1,.9,k)); }`);
    };
    const panel = new THREE.Mesh(pg, edgeFade); panel.receiveShadow = true; w.scene.add(panel);
    w.onUpdate((t) => { edgeFade.emissiveIntensity = 0.24 + 0.18 * vnoise(t * 5.2, 3) + 0.08 * Math.sin(t * 2.3) + 0.3 * smooth(37.6, 39.8, t); });

    /* inside: torches, hearth, hides, pigment bowls */
    const P = (o, s, y = 0) => HAND.clone().addScaledVector(out, o).addScaledVector(sideV, s).setY(GY + y);
    const torch = (p, h, seed) => { std.set(0x4a3018, M.WOOD); std.rod([p.x, p.y, p.z], [p.x + 0.05, p.y + h, p.z], 0.065, 0.05, 6); std.set(0x2a1a0c, M.HIDE); std.cyl(0.11, 0.13, 0.28, 8, p.x + 0.05, p.y + h - 0.06, p.z); std.set(0x6a5c48, M.ROCK); for (let k = 0; k < 5; k++) std.blob(0.14, 6, 5, p.x + Math.sin(k * 1.3) * 0.18, p.y + 0.07, p.z + Math.cos(k * 1.3) * 0.18, 1, 0.8, 1, 0.3, k, true); flames.add(p.x + 0.05, p.y + h + 0.18, p.z, 0.34, 0.72, seed, 1.55); flames.add(p.x + 0.08, p.y + h + 0.2, p.z, 0.2, 0.5, seed + 3.7, 1.4); glows.add(p.x + 0.05, p.y + h + 0.45, p.z, 0.75, 0xff8a24, 0.5, 1, 8, 0.2, seed * 0.13); particles(w, rng, 34, (k, r) => [[p.x + 0.05, p.y + h + 0.4, p.z, r.r()], [r.range(-0.22, 0.22), r.range(0.4, 1.1), r.range(0.009, 0.02), r.range(0.5, 1.0)], [0, 0, 0, 0]], `
      float k=fract(a0.w+uTime*a1.w); pos=a0.xyz+vec3(a1.x*k+sin(k*13.+a0.w*30.)*.09, a1.y*k*1.7, a1.x*k*.6+cos(k*11.+a0.w*17.)*.07); size=a1.z; col=vec4(vec3(2.6,1.1,.3)*(1.-k), 1.);`); };
    const t1 = P(1.05, 2.16), t2 = P(2.0, -4.1);
    torch(t1, 2.05, 1.3); torch(t2, 1.75, 4.9);
    const l1 = w.point(0xffb066, 30, ...P(1.45, 1.85, 2.75).toArray(), 17, 2);
    const l2 = w.point(0xff9a50, 16, ...P(2.3, -3.6, 2.45).toArray(), 15, 2);
    const l3 = w.point(0xffbc78, 12, ...P(4.6, 0.9, 1.0).toArray(), 13, 2);
    w.onUpdate((t) => { l1.intensity = 25 + 9 * vnoise(t * 7.3, 1) + 3 * vnoise(t * 19, 5); l2.intensity = 13 + 6 * vnoise(t * 8.1, 9); l3.intensity = 10 + 4 * vnoise(t * 6.2, 13) + 20 * smooth(35.9, 37.2, t) * (1 - smooth(38.3, 39.5, t)); });
    /* small hearth on the cave floor */
    const hp = P(4.7, 1.2); std.set(0x5a5046, M.ROCK); for (let k = 0; k < 10; k++) { const a = (k / 10) * TAU; std.blob(0.17, 6, 5, hp.x + Math.sin(a) * 0.55, GY + 0.08, hp.z + Math.cos(a) * 0.55, 1, 0.7, 1, 0.3, k, true); }
    std.set(0xff5a14, M.GLOW, -2.6); for (let k = 0; k < 14; k++) std.blob(0.09, 5, 4, hp.x + rng.range(-0.3, 0.3), GY + 0.06, hp.z + rng.range(-0.3, 0.3), 1, 0.7, 1, 0.3, k, true);
    for (let k = 0; k < 4; k++) flames.add(hp.x + rng.range(-0.18, 0.18), GY + 0.1, hp.z + rng.range(-0.18, 0.18), rng.range(0.26, 0.4), rng.range(0.36, 0.6), k * 2.1, 1.1);
    /* pigment bowls, hides and a spear against the wall */
    for (const [o, s, c] of [[1.15, -1.35, 0x9a2c0c], [0.95, -1.0, 0xb87818], [1.35, -0.95, 0x1a100a]]) { const q = P(o, s); std.set(0x8a7258, M.ROCK); std.cyl(0.13, 0.2, 0.12, 12, q.x, GY, q.z); std.set(c, M.DIRT); std.disc(0.14, 12, q.x, GY + 0.125, q.z); }
    for (const [o, s, rr] of [[2.6, -2.5, 0.2], [3.4, 2.9, 1.1], [6.2, -3.4, 2.2]]) { const q = P(o, s); std.set(0x6a4a2a, M.FUR); std.blob(0.8, 12, 8, q.x, GY + 0.07, q.z, 1.2, 0.16, 0.9, 0.18, rr); }
    for (const s of [-2.85, -3.2]) { const a = P(2.1, s), b2 = P(1.3, s - 0.1, 2.72); const dir = b2.clone().sub(a).normalize(); const at2 = (d) => b2.clone().addScaledVector(dir, d).toArray(); std.set(0x6a4a2a, M.WOOD); std.rod(a.toArray(), at2(0.04), 0.035, 0.03, 8); std.set(0x8a7a68, M.ROCK); std.rod(at2(-0.02), at2(0.1), 0.032, 0.062, 7); std.rod(at2(0.1), at2(0.36), 0.062, 0.003, 7); std.set(0xc2a878, M.HIDE); for (let k = 0; k < 5; k++) std.rod(at2(-0.13 + k * 0.033), at2(-0.11 + k * 0.033), 0.044, 0.044, 8); }
    /* the young artist reaching up beside the fresh print, an elder watching, others by the hearth */
    const watchers = new Troupe(w, personGeo('tribal', 0xa86c48), 6);
    const ap = P(0.62, -1.22);
    {
      const art2 = artistFigure(U, w);
      art2.position.set(ap.x, GY, ap.z); art2.rotation.y = Math.atan2(HAND.x - ap.x, HAND.z - ap.z) - 0.05; art2.scale.setScalar(2.12);
      const arm = art2.userData.arm; w.onUpdate((t) => { arm.rotation.z = Math.sin(t * 1.25) * 0.045; arm.rotation.x = Math.sin(t * 0.83 + 1) * 0.04; art2.userData.head.rotation.y = Math.sin(t * 0.6) * 0.09; });
    }
    const e1 = P(1.75, -2.5); watchers.add({ x: e1.x, y: GY, z: e1.z, yaw: Math.atan2(ap.x - e1.x, ap.z - e1.z), mode: 3, phase: 2, speed: 1.0, s: 2.3, c1: 0x7a5230, c2: 0x4a3018, c3: 0x8a8480 });
    const e2 = P(5.4, 3.3); watchers.add({ x: e2.x, y: GY, z: e2.z, yaw: Math.atan2(hp.x - e2.x, hp.z - e2.z), mode: 3, phase: 4, speed: 1.4, s: 2.0, c1: 0x5a3c22, c2: 0x4a3018, c3: 0x140a04 });
    const e3 = P(7.0, -3.2); watchers.add({ x: e3.x, y: GY, z: e3.z, yaw: Math.atan2(HAND.x - e3.x, HAND.z - e3.z), mode: 1, phase: 5, speed: 1.2, s: 1.7, c1: 0x6a4a2c, c2: 0x4a3018, c3: 0x2a1608 });
    /* torches flanking the mouth */
    for (const s of [-1, 1]) { const a = STONE.mouthAz + s * (half + 0.12); const x = CX + Math.sin(a) * 12.4, z = CZ + Math.cos(a) * 12.4; if (pathClear(w, x, z, 0.3, hf(x, z) + 2.6, 1.2)) torch(V3(x, hf(x, z), z), 1.9, 7 + s); }
    {
      const rr = new RNG(8181);
      for (let k = 0; k < 120; k++) { const side0 = rr.sign(); const q = P(rr.range(0.5, 12.5), side0 * rr.range(2.6, 6.6)); if (Math.hypot(q.x - CX, q.z - CZ) > 8.8 && rr.chance(0.5)) continue; if (Math.hypot(q.x - hp.x, q.z - hp.z) < 0.8) continue; std.set(rr.pick([0xa89070, 0xb49c7c, 0x9c8466]), M.PLAIN, 0.045); const sz = rr.chance(0.04) ? rr.range(0.14, 0.26) : rr.range(0.02, 0.065); std.blob(sz, 7, 5, q.x, GY + sz * 0.16, q.z, 1.25, 0.45, 1, 0.28, k, false); }
      for (let k = 0; k < 12; k++) { const q = P(rr.range(2, 9), rr.sign() * rr.range(2.2, 4.5)); const a = rr.r() * TAU, len = rr.range(0.12, 0.42); std.set(rr.chance(0.5) ? 0xc8b898 : 0x4a3420, rr.chance(0.5) ? M.PLAIN : M.WOOD); std.rod([q.x, GY + 0.03, q.z], [q.x + Math.sin(a) * len, GY + 0.045, q.z + Math.cos(a) * len], 0.022, 0.016, 5); }
    }
    {
      const rr = new RNG(9292);
      for (let k = 0; k < 230; k++) {
        const a = caveBackAz + rr.range(-2.3, 2.3); const sz = rr.chance(0.12) ? rr.range(0.42, 0.78) : rr.range(0.14, 0.4);
        const R = Math.max(caveR(0.25) - caveNoise(a, 0.25) - rr.range(-0.1, 0.75), 6.4);
        const rx = CX + Math.sin(a) * R, rz = CZ + Math.cos(a) * R; if (Math.hypot(rx - ap.x, rz - ap.z) < 1.8 || Math.hypot(rx - e1.x, rz - e1.z) < 1.6) continue;
        std.set(rr.pick([0x7c6650, 0x6a5646, 0x8a735a, 0x5c4a3c]), M.ROCK); std.blob(sz, 8, 6, rx, GY + sz * 0.18, rz, 1.15, 0.7, 1, 0.4, k, k % 3 === 0);
      }
    }
    /* motes of ember light drifting in the shelter */
    particles(w, rng, 130, (k, r) => { const q = P(r.range(0.8, 8), r.range(-4.4, 4.4), r.range(0.4, 5.4)); return [[q.x, q.y, q.z, r.r()], [r.range(0.006, 0.016), 0, 0, 0], [0, 0, 0, 0]]; }, `
      pos=a0.xyz+vec3(sin(uTime*.4+a0.w*30.)*.35, sin(uTime*.3+a0.w*17.)*.28+mod(uTime*.09+a0.w*3.,.8), cos(uTime*.35+a0.w*11.)*.35); size=a1.x; col=vec4(vec3(2.2,1.25,.5)*(.5+.5*sin(uTime*1.9+a0.w*60.)),.85);`);
  }

  /* ---------------- the great campfire ---------------- */
  const fy = hf(FX, FZ);
  const fireLight = new THREE.PointLight(0xff8c38, 420, 48, 2);
  {
    fireLight.position.set(FX, fy + 2.5, FZ); fireLight.castShadow = true; fireLight.shadow.mapSize.set(1024, 1024); fireLight.shadow.bias = -0.004; fireLight.shadow.camera.near = 0.35; fireLight.shadow.camera.far = 40; fireLight.shadow.radius = 3; w.scene.add(fireLight);
    std.set(0x5e564c, M.ROCK); for (let k = 0; k < 20; k++) { const a = (k / 20) * TAU; std.blob(rng.range(0.3, 0.46), 8, 6, FX + Math.sin(a) * 1.9, fy + 0.14, FZ + Math.cos(a) * 1.9, 1.1, 0.72, 1, 0.34, k, true); }
    const logs = new MB();
    for (let k = 0; k < 11; k++) { const a = (k / 11) * TAU + 0.2; logs.set(0x2c1a0e, M.WOOD); logs.rod([FX + Math.sin(a) * 1.42, fy + 0.08, FZ + Math.cos(a) * 1.42], [FX - Math.sin(a) * 0.22, fy + 1.75 + (k % 3) * 0.2, FZ - Math.cos(a) * 0.22], 0.14, 0.09, 7); logs.set(0xff5410, M.GLOW, -1.7); logs.rod([FX + Math.sin(a) * 0.6, fy + 0.78, FZ + Math.cos(a) * 0.6], [FX + Math.sin(a) * 0.2, fy + 1.2, FZ + Math.cos(a) * 0.2], 0.12, 0.11, 7); }
    logs.set(0xff5a12, M.GLOW, -3.0); for (let k = 0; k < 60; k++) { const a = rng.r() * TAU, R = Math.sqrt(rng.r()) * 1.35; logs.blob(rng.range(0.08, 0.2), 5, 4, FX + Math.sin(a) * R, fy + 0.08 + (1.4 - R) * 0.12, FZ + Math.cos(a) * R, 1, 0.7, 1, 0.3, k, true); }
    w.mesh(logs, 'std', { cast: false });
    for (const [dx, dz, fw, fh, I] of [[0, 0, 2.3, 3.9, 1.35], [0.45, 0.2, 1.5, 3.0, 1.2], [-0.5, 0.15, 1.55, 2.8, 1.2], [0.1, -0.5, 1.4, 3.1, 1.15], [-0.15, 0.55, 1.2, 2.4, 1.2], [0.75, -0.35, 0.8, 1.8, 1.1], [-0.78, -0.42, 0.85, 1.6, 1.1], [0.2, 0.1, 0.9, 4.6, 0.8], [-0.2, -0.1, 0.7, 4.1, 0.8]]) flames.add(FX + dx, fy + 0.42, FZ + dz, fw, fh, rng.r() * 20, I);
    glows.add(FX, fy + 1.9, FZ, 4.4, 0xff7218, 0.42, 1, 6, 0.14, 0.3); glows.add(FX, fy + 1.2, FZ, 1.8, 0xffa040, 0.7, 1, 9, 0.2, 0.7);
    pools.add(FX, fy + 0.12, FZ, 12, 0xff6a18, 0.11);
    particles(w, rng, 420, (k, r) => [[r.range(-0.8, 0.8), r.range(-0.8, 0.8), r.r(), r.range(0.22, 0.55)], [r.range(-0.55, 0.55), r.range(4.5, 12.5), r.range(0.016, 0.042), r.r() * 9], [FX, fy + 1.4, FZ, 0]], `
      float k=fract(a0.z+uTime*a0.w); float sw=sin(k*9.+a1.w*3.)*k*1.1;
      pos=a2.xyz+vec3(a0.x*(1.-k*.4)+a1.x*k*2.4+sw*.6+k*k*1.3, a1.y*k, a0.y*(1.-k*.4)+cos(k*7.+a1.w)*k*.9);
      size=a1.z*(1.-k*.5); stretch=vec2(.8,1.5); col=vec4(vec3(3.2,1.25,.28)*pow(1.-k,1.3)*(.6+.4*sin(uTime*21.+a1.w*40.)),1.);`);
    smoke.plume(rng, FX, fy + 4.6, FZ, { count: 40, vel: [0.55, 1.5, 0.1], life: 10, s0: 0.5, s1: 3.6, color: 0xffffff, alpha: 0.24 });
    w.onUpdate((t) => { fireLight.intensity = 380 + 120 * (vnoise(t * 7.1, 0.5) - 0.5) + 70 * (vnoise(t * 17.3, 4.5) - 0.5); fireLight.position.set(FX + (vnoise(t * 5.3, 2) - 0.5) * 0.28, fy + 2.5 + (vnoise(t * 6.7, 8) - 0.5) * 0.3, FZ + (vnoise(t * 4.9, 11) - 0.5) * 0.28); });
  }

  /* ---------------- the tribe ---------------- */
  const skins = [0xb27650, 0x9a623e, 0xc48a62];
  const people = [new Troupe(w, personGeo('tribal', skins[0]), 260), new Troupe(w, personGeo('tribal', skins[1]), 180), new Troupe(w, personGeo('tribal', skins[2]), 120)];
  const dancers = new Troupe(w, personGeo('dancer', skins[0]), 40);
  const hunters = new Troupe(w, personGeo('hunter', skins[1]), 40);
  const hides = [0x6a4424, 0x8a5c34, 0x4a2e18, 0xa07a4a, 0x7a3a1c, 0x5a4028];
  const wear = () => ({ c1: rng.pick(hides), c2: rng.pick(hides), c3: rng.pick([0x1a0e06, 0x2a1608, 0x0e0804, 0x4a2a10, 0x6a6460]) });
  const faceTo = (x, z, tx, tz) => Math.atan2(tx - x, tz - z);
  {
    /* ring of dancers circling the flames */
    for (let k = 0; k < 18; k++) { const a0 = (k / 18) * TAU; const R = 3.75 + (k % 2) * 0.42; dancers.add({ mode: 2, phase: k * 1.35, speed: 5.2, s: rng.range(1.04, 1.18), ...wear(), c3: 0x1a0e06, move: (t, o) => { const a = a0 + t * 0.36; const rr = R + Math.sin(t * 2.6 + k) * 0.22; o.x = FX + Math.sin(a) * rr; o.z = FZ + Math.cos(a) * rr; o.y = fy + 0.03; o.yaw = a + Math.PI / 2 - 0.55; } }); }
    /* drummers with their hide drums */
    for (let k = 0; k < 7; k++) { const a = -2.35 + k * 0.23; const R = 6.5; const x = FX + Math.sin(a) * R, z = FZ + Math.cos(a) * R; const yaw = faceTo(x, z, FX, FZ); rng.pick(people).add({ x, y: fy + 0.04, z, yaw, mode: 4, phase: k * 0.9, speed: 7.5, s: 1.1, ...wear() }); const dx = x + Math.sin(yaw) * 0.52, dz = z + Math.cos(yaw) * 0.52; std.set(0x6a4424, M.WOOD); std.cyl(0.22, 0.28, 0.46, 12, dx, fy, dz, false); std.set(0xd8bc8c, M.HIDE); std.disc(0.29, 14, dx, fy + 0.47, dz); std.set(0xe8d8b0, M.HIDE); std.torus(0.285, 0.026, 18, 4, dx, fy + 0.46, dz); }
    /* onlookers on logs and furs, clapping */
    for (let k = 0; k < 6; k++) { const a = 0.45 + k * 0.78; const R = 7.6; const x = FX + Math.sin(a) * R, z = FZ + Math.cos(a) * R; if (!pathClear(w, x, z, 1.4, fy + 1.4, 0.8)) continue; std.set(0x4a3220, M.WOOD); std.push(); std.at(x, fy + 0.2, z); std.ry(a + Math.PI / 2); std.rx(Math.PI / 2); std.cyl(0.24, 0.22, 2.9, 10, 0, -1.45, 0); std.pop(); for (let j = -2; j <= 2; j++) { const px = x + Math.cos(a) * j * 0.55, pz = z - Math.sin(a) * j * 0.55; rng.pick(people).add({ x: px, y: fy + 0.42, z: pz, yaw: faceTo(px, pz, FX, FZ) + rng.range(-0.25, 0.25), mode: rng.pick([3, 3, 4]), phase: rng.r() * 9, speed: rng.range(1.5, 6), s: rng.range(0.86, 1.08), ...wear() }); } }
    for (let k = 0; k < 90; k++) { const a = rng.r() * TAU, R = rng.range(5.6, 12.5); const x = FX + Math.sin(a) * R, z = FZ + Math.cos(a) * R; if (!pathClear(w, x, z, 0.3, fy + 1.3, 0.9)) continue; const mode = rng.pick([3, 3, 1, 1, 11, 2]); rng.pick(people).add({ x, y: hf(x, z) + 0.03, z, yaw: faceTo(x, z, FX, FZ) + rng.range(-0.5, 0.5), mode, phase: rng.r() * 9, speed: mode === 2 ? 5 : rng.range(1.2, 3), s: rng.chance(0.2) ? rng.range(0.6, 0.72) : rng.range(0.9, 1.1), ...wear() }); }
    /* the storyteller and the children at her feet */
    { const x = FX - 8.6, z = FZ - 4.4; people[0].add({ x, y: hf(x, z), z, yaw: 1.2, mode: 11, phase: 0, speed: 1.1, s: 1.18, c1: 0x7a3a1c, c2: 0x5a4028, c3: 0xb8b0a8 }); for (let k = 0; k < 8; k++) { const a = 0.45 + (k / 8) * 1.5; const px = x + Math.sin(a) * (1.5 + (k % 2) * 0.6), pz = z + Math.cos(a) * (1.5 + (k % 2) * 0.6); people[2].add({ x: px, y: hf(px, pz), z: pz, yaw: faceTo(px, pz, x, z), mode: 3, phase: k, speed: 1.6, s: 0.62, ...wear() }); } }
    /* children chasing */
    for (let k = 0; k < 10; k++) { const x = FX + rng.range(-12, 10), z = FZ + rng.range(7, 13) * rng.sign(); people[k % 3].add({ mode: 8, phase: rng.r() * 9, speed: 12, s: 0.6, ...wear(), move: Move.loop(x, z, rng.range(0.8, 2.4), rng.range(0.8, 2.4), rng.range(1.1, 2.0) * rng.sign(), rng.r() * TAU, hf) }); }
    /* flint knappers: sparks fly from their stones */
    for (let k = 0; k < 9; k++) { const x = FX + 9.2 + (k % 3) * 1.5 - 1, z = FZ - 4.5 + Math.floor(k / 3) * 1.55; if (!pathClear(w, x, z, 0.5, fy + 1.4, 0.7)) continue; const yaw = faceTo(x, z, FX + 9.7, FZ - 3) + rng.range(-0.4, 0.4); rng.pick(people).add({ x, y: hf(x, z), z, yaw, mode: 4, phase: rng.r() * 9, speed: rng.range(4.5, 7), s: 1.05, ...wear() }); const sx = x + Math.sin(yaw) * 0.42, sz = z + Math.cos(yaw) * 0.42; std.set(0x6e727a, M.ROCK); std.blob(0.14, 6, 5, sx, hf(x, z) + 0.1, sz, 1.2, 0.8, 1, 0.5, k, true); for (let j = 0; j < 7; j++) std.blob(rng.range(0.03, 0.07), 4, 3, sx + rng.range(-0.45, 0.45), hf(x, z) + 0.03, sz + rng.range(-0.45, 0.45), 1, 0.4, 1, 0.5, j, true); glows.add(sx, hf(x, z) + 0.42, sz, 0.22, 0xffc070, 6, 2, rng.range(0.55, 1.2), 0.75, rng.r()); }
    /* roasting spit over its own fire */
    { const x = FX - 7.8, z = FZ + 5.2, y = hf(x, z); std.set(0x4a3018, M.WOOD); for (const s of [-1.1, 1.1]) { std.rod([x + s, y, z - 0.3], [x + s, y + 1.15, z], 0.06, 0.05, 5); std.rod([x + s, y, z + 0.3], [x + s, y + 1.15, z], 0.06, 0.05, 5); } const sb = new MB(); sb.set(0x4a3018, M.WOOD); sb.rod([-1.4, 0, 0], [1.4, 0, 0], 0.035, 0.035, 5); sb.set(0x8a3a18, M.HIDE); sb.blob(0.34, 10, 8, 0, 0, 0, 1.7, 0.85, 0.85, 0.2, 4); sb.rod([0.45, -0.15, 0.1], [0.62, -0.5, 0.22], 0.08, 0.05, 5); sb.rod([-0.45, -0.15, -0.1], [-0.6, -0.5, -0.2], 0.08, 0.05, 5); const spit = w.mesh(sb, 'local'); spit.position.set(x, y + 1.15, z); w.onUpdate((t) => { spit.rotation.x = t * 1.3; }); for (let k = 0; k < 4; k++) flames.add(x - 0.45 + k * 0.3, y + 0.08, z + rng.range(-0.1, 0.1), 0.42, rng.range(0.55, 0.85), k * 3.3, 1.2); glows.add(x, y + 0.5, z, 1.1, 0xff7a20, 0.6, 1, 7, 0.2, 0.9); pools.add(x, y + 0.1, z, 3.6, 0xff6a18, 0.14); for (const s of [-1, 1]) people[1].add({ x: x + s * 1.75, y, z: z + 0.25, yaw: -s * Math.PI / 2, mode: 10, phase: s, speed: 2.2, s: 1.02, ...wear() }); }
  }

  /* ---------------- hide tents, racks, totems ---------------- */
  {
    const tents = [[], [], [], []], huts = [];
    const place = (x, z, kind) => { if (Math.hypot(x, z) > 80 || !free(x, z, 1.9) || Math.abs(x - riverX(z)) < 10 || !pathClear(w, x, z, 1.9, hf(x, z) + 3.4, 1.4)) return false; blocks.push([x, z, 1.8]); const ry = faceTo(x, z, FX, FZ) + rng.range(-0.35, 0.35); if (kind === 4) huts.push({ x, y: hf(x, z) - 0.1, z, ry, s: rng.range(0.85, 1.15) }); else tents[kind].push({ x, y: hf(x, z) - 0.08, z, ry, s: rng.range(0.85, 1.14) }); glows.add(x + Math.sin(ry) * 1.6, hf(x, z) + 0.7, z + Math.cos(ry) * 1.6, 0.95, 0xff8a2c, 0.3, 1, 4, 0.2, rng.r()); return true; };
    for (let k = 0; k < 17; k++) { const a = 0.15 + (k / 17) * TAU; const R = rng.range(13.4, 16.8); place(FX + Math.sin(a) * R, FZ + Math.cos(a) * R, k % 4 === 3 ? 4 : rng.int(0, 3)); }
    blocks.push([FX, FZ, 12.4]);
    /* outlying camps, each round its own fire */
    const camps = [[-13, 54], [29, 47], [-8, -11], [43, 8], [-12, -42], [48, -32], [23, 68]];
    camps.forEach(([cx, cz], ci) => {
      const cy = hf(cx, cz);
      if (!pathClear(w, cx, cz, 2.2, cy + 3, 1.2)) return;
      std.set(0x56504a, M.ROCK); for (let k = 0; k < 10; k++) { const a = (k / 10) * TAU; std.blob(0.24, 6, 5, cx + Math.sin(a) * 0.9, cy + 0.08, cz + Math.cos(a) * 0.9, 1, 0.7, 1, 0.3, k, true); }
      std.set(0x2a180c, M.WOOD); for (let k = 0; k < 5; k++) { const a = (k / 5) * TAU; std.rod([cx + Math.sin(a) * 0.7, cy + 0.06, cz + Math.cos(a) * 0.7], [cx, cy + 0.85, cz], 0.08, 0.05, 5); }
      for (let k = 0; k < 4; k++) flames.add(cx + rng.range(-0.25, 0.25), cy + 0.2, cz + rng.range(-0.25, 0.25), rng.range(0.7, 1.0), rng.range(1.1, 1.8), ci * 5 + k, 1.25);
      glows.add(cx, cy + 0.9, cz, 2.3, 0xff7a20, 0.6, 1, 6, 0.18, ci * 0.17); pools.add(cx, cy + 0.14, cz, 6.4, 0xff6a18, 0.2);
      smoke.plume(rng, cx, cy + 2, cz, { count: 16, vel: [0.4, 1.0, 0.08], life: 8, s0: 0.25, s1: 1.8, color: 0xffffff, alpha: 0.2 });
      blocks.push([cx, cz, 3.2]);
      for (let k = 0, m = 0; k < 24 && m < 4; k++) { const a = rng.r() * TAU, R = rng.range(4.6, 7.4); if (place(cx + Math.sin(a) * R, cz + Math.cos(a) * R, rng.chance(0.22) ? 4 : rng.int(0, 3))) m++; }
      for (let k = 0; k < 20; k++) { const a = rng.r() * TAU, R = rng.range(1.6, 3.9); const x = cx + Math.sin(a) * R, z = cz + Math.cos(a) * R; if (!pathClear(w, x, z, 0.3, cy + 1.3, 0.8)) continue; const mode = rng.pick([3, 3, 3, 1, 2, 11, 4]); rng.pick(people).add({ x, y: hf(x, z), z, yaw: faceTo(x, z, cx, cz) + rng.range(-0.3, 0.3), mode, phase: rng.r() * 9, speed: mode === 2 || mode === 4 ? 5.5 : rng.range(1.2, 2.6), s: rng.chance(0.2) ? 0.65 : rng.range(0.92, 1.1), ...wear() }); }
    });
    tents.forEach((l, v) => scatter(w, tipiGeo(v), l, { mat: 'local' })); scatter(w, hutGeo(), huts, { mat: 'local' });
    const lp1 = w.point(0xff7a24, 40, camps[0][0], hf(...camps[0]) + 1.6, camps[0][1], 15, 2), lp2 = w.point(0xff7a24, 40, camps[2][0], hf(...camps[2]) + 1.6, camps[2][1], 15, 2), lp3 = w.point(0xff7a24, 40, camps[1][0], hf(...camps[1]) + 1.6, camps[1][1], 15, 2);
    w.onUpdate((t) => { [lp1, lp2, lp3].forEach((l, k) => { l.intensity = 36 + 14 * vnoise(t * 7, k * 3.1); }); });
    /* drying racks hung with hides and fish, stretching frames, baskets */
    for (let k = 0; k < 34; k++) {
      const x = FX + rng.range(-22, 20), z = FZ + rng.range(-17, 22);
      if (!free(x, z, 1.1) || !pathClear(w, x, z, 1.2, hf(x, z) + 2, 1)) continue;
      const y = hf(x, z); std.push(); std.at(x, y, z); std.ry(rng.r() * TAU);
      if (k % 3 === 0) { std.set(0x4a3320, M.WOOD); for (const s of [-0.85, 0.85]) std.rod([s, 0, 0], [s * 0.96, 1.7, 0], 0.05, 0.04, 5); std.rod([-1.0, 1.55, 0], [1.0, 1.55, 0], 0.035, 0.035, 5); for (let j = -3; j <= 3; j++) { if (j % 2) { std.set(rng.pick([0x8a5c34, 0x7a3a1c, 0xa87a4a]), M.HIDE); std.box(0.3, rng.range(0.5, 0.85), 0.035, j * 0.23, 1.12, 0); } else { std.set(0x9aa4ac, M.GLOSS); std.sphere(0.07, 6, 5, j * 0.23, 1.3, 0, 0.7, 2.4, 0.3); } } }
      else if (k % 3 === 1) { std.set(0x4a3320, M.WOOD); std.rod([-0.8, 0, 0], [-0.8, 1.7, 0], 0.05, 0.045, 5); std.rod([0.8, 0, 0], [0.8, 1.7, 0], 0.05, 0.045, 5); std.rod([-0.9, 1.6, 0], [0.9, 1.6, 0], 0.04, 0.04, 5); std.rod([-0.9, 0.3, 0], [0.9, 0.3, 0], 0.04, 0.04, 5); std.set(0xb08a5c, M.HIDE); std.extrude([[-0.62, 0.45], [-0.2, 0.55], [0.25, 0.42], [0.64, 0.58], [0.48, 0.95], [0.66, 1.42], [0.2, 1.3], [-0.2, 1.46], [-0.64, 1.38], [-0.48, 0.92]], 0.04); }
      else { for (let j = 0; j < 4; j++) { std.set(rng.pick([0x9a6a3a, 0x7a5028]), M.THATCH); std.cyl(0.17, 0.24, 0.3, 10, rng.range(-0.55, 0.55), 0, rng.range(-0.55, 0.55)); } std.set(0xe0d4bc, M.GLOSS); for (let j = 0; j < 6; j++) std.rod([rng.range(-0.7, 0.7), 0.06, rng.range(-0.7, 0.7)], [rng.range(-0.7, 0.7), 0.06, rng.range(-0.7, 0.7)], 0.035, 0.035, 4); std.set(0x5a3c22, M.WOOD); for (let j = 0; j < 4; j++) std.rod([0.8 + j * 0.07, 0, 0.1], [0.6 + j * 0.04, 1.75, -0.1], 0.022, 0.018, 4); }
      std.pop(); blocks.push([x, z, 1.1]);
    }
    /* carved totem and a ring of standing stones on the far side */
    { const x = FX - 12, z = FZ + 1.5; if (pathClear(w, x, z, 0.8, GY + 4.5, 1)) { std.set(0x5a3a20, M.WOOD); std.cyl(0.24, 0.2, 3.7, 10, x, hf(x, z), z); for (const [y, c] of [[1.1, 0xa83a18], [2.2, 0xe0d0b0], [3.2, 0xa83a18]]) { std.set(c, M.DIRT); std.cyl(0.29, 0.29, 0.22, 10, x, hf(x, z) + y, z); std.set(0x1a0e06, M.PLAIN); std.sphere(0.07, 6, 5, x - 0.12, hf(x, z) + y + 0.44, z + 0.2); std.sphere(0.07, 6, 5, x + 0.12, hf(x, z) + y + 0.44, z + 0.2); } std.set(0xe0d4bc, M.GLOSS); for (const s of [-1, 1]) std.tube([V3(x, hf(x, z) + 3.55, z), V3(x + s * 0.65, hf(x, z) + 3.95, z), V3(x + s * 0.92, hf(x, z) + 4.55, z + 0.1)], (u) => 0.1 - u * 0.085, 7); } }
    for (let k = 0; k < 11; k++) { const a = (k / 11) * TAU; const x = 40 + Math.sin(a) * 6.4, z = -52 + Math.cos(a) * 6.4; std.set(0x6a6a72, M.ROCK); std.push(); std.at(x, hf(x, z) - 0.2, z); std.ry(a); std.blob(1, 10, 8, 0, 1.5, 0, 0.62, 1.75, 0.42, 0.18, k, true); std.pop(); blocks.push([x, z, 1]); }
  }

  /* ---------------- returning hunters, torch bearers, canoes ---------------- */
  {
    const path = new Lane([[-16, -33], [-19, -18], [-16, -5], [-10, 3], [-9, 12], [-6, 20 - 1.5]].map(([x, z]) => V3(x, hf(x, z), z)));
    const walk = (off, lat, yo = 0) => (t, o) => { const u = mod((t - 31) * 1.15 + off, path.len + 6); const s = Math.min(u, path.len - 0.1); const yaw = path.frame(s, _tp); o.x = _tp.x + Math.cos(yaw) * lat; o.z = _tp.z - Math.sin(yaw) * lat; o.y = hf(o.x, o.z) + yo; o.yaw = yaw; o.s = 1.16 * smooth(path.len + 5.5, path.len + 2, u) * smooth(0, 1, u) + 0.001; };
    for (let k = 0; k < 14; k++) hunters.add({ mode: 12, phase: k * 1.7, speed: 8, s: 1.16, ...wear(), move: walk(k * 2.6 + 4, (k % 2 ? 0.4 : -0.4)) });
    /* two carry a deer slung from a pole */
    for (const off of [21.5, 23.9]) hunters.add({ mode: 12, phase: off, speed: 8, s: 1.16, ...wear(), move: walk(off + 14, 0) });
    const cb = new MB(); cb.set(0x4a3018, M.WOOD); cb.rod([0, 0, -1.45], [0, 0, 1.45], 0.045, 0.045, 5); cb.set(0x8a5a34, M.FUR); cb.blob(0.3, 10, 8, 0, -0.45, 0, 0.7, 0.8, 1.9, 0.16, 2); cb.rod([0, -0.4, 0.5], [0.05, -0.72, 0.95], 0.1, 0.07, 6); cb.blob(0.14, 8, 6, 0.05, -0.78, 1.04, 1, 0.9, 1.3, 0.1, 3); for (const z of [-0.45, -0.3, 0.3, 0.45]) cb.rod([0, -0.28, z], [0, 0.0, z * 1.2], 0.045, 0.03, 4); cb.set(0xc8ac80, M.GLOSS); for (const s of [-1, 1]) cb.tube([V3(s * 0.06, -0.72, 1.1), V3(s * 0.22, -0.9, 1.2), V3(s * 0.34, -1.12, 1.02)], 0.022, 4);
    const carry = w.mesh(cb, 'local'); const o = {}; const mv = walk(36.7, 0, 1.24); w.onUpdate((t) => { mv(t, o); carry.position.set(o.x, o.y, o.z); carry.rotation.y = o.yaw; carry.scale.setScalar(Math.max(o.s - 0.15, 0.001)); });
    /* torch bearers moving between the fires */
    const bearer = (cx, cz, rx, rz, sp, ph) => { const mvb = Move.loop(cx, cz, rx, rz, sp, ph, hf); people[0].add({ mode: 0, phase: ph, speed: Math.abs(sp) * Math.max(rx, rz) * 8, s: 1.08, ...wear(), move: mvb }); const fi = flames.add(0, -90, 0, 0.32, 0.62, ph * 3, 1.5), gi = glows.add(0, -90, 0, 1.5, 0xff8424, 0.7, 1, 9, 0.25, ph); const q = {}; w.onUpdate((t) => { mvb(t, q); const x = q.x - Math.cos(q.yaw) * 0.26, z = q.z + Math.sin(q.yaw) * 0.26; flames.pos(fi, x, q.y + 1.36, z); glows.pos(gi, x, q.y + 1.6, z); glows.touch(); }); };
    bearer(-4, 38, 9, 6, 0.16, 1); bearer(14, 0, 6, 8, -0.2, 3); bearer(-18, 26, 5, 9, 0.17, 5); bearer(30, 28, 7, 7, -0.15, 2); bearer(-20, -30, 6, 5, 0.19, 4);
    /* dugout canoes with paddlers and a fishing torch */
    const river = new Lane(Array.from({ length: 24 }, (_, k) => { const z = -78 + k * 7; return V3(riverX(z), GY - 0.62, z); }));
    const canoe = new MB(); canoe.set(0x4a2e18, M.WOOD); const rows = [0, 0.18, 0.36].map((y, j) => Array.from({ length: 25 }, (_, k) => { const a = (k / 24) * TAU; const x = Math.sin(a), z = Math.cos(a); return [x * 0.42 * (0.6 + j * 0.2) * (1 - Math.pow(Math.abs(z), 6) * 0.85), y + Math.pow(Math.abs(z), 5) * 0.2, z * 1.9]; })); canoe.grid(rows, false, true); canoe.set(0x2a180c, M.WOOD); for (let k = 0; k < 24; k++) canoe.tri([0, 0.12, 0], rows[2][k].map((v, j) => (j === 0 ? v * 0.85 : j === 1 ? 0.28 : v * 0.9)), rows[2][k + 1].map((v, j) => (j === 0 ? v * 0.85 : j === 1 ? 0.28 : v * 0.9)));
    const cg = canoe.geo(); const paddlers = new Troupe(w, personGeo('tribal', skins[1]), 12), paddlers2 = new Troupe(w, personGeo('tribal', skins[0]), 12);
    [[52, 0.8, 1.6], [84, -0.7, -2.2], [100, 0.65, 2.4]].forEach(([s0, sp, off], k) => {
      const m = w.mesh(cg, 'local'); const q = V3(); const at = (t) => { const s = mod(s0 + sp * t, river.len); const yaw = river.frame(s, q, 2); return { x: q.x + Math.cos(yaw) * off, y: q.y - 0.06, z: q.z - Math.sin(yaw) * off, yaw: yaw + (sp < 0 ? Math.PI : 0) }; };
      w.onUpdate((t) => { const a = at(t); m.position.set(a.x, a.y, a.z); m.rotation.y = a.yaw; });
      for (const lead of [-0.85, 0.75]) paddlers.add({ mode: 5, phase: lead * 3 + k, speed: 3.2, s: 0.95, ...wear(), move: (t, o2) => { const a = at(t); o2.x = a.x + Math.sin(a.yaw) * lead; o2.z = a.z + Math.cos(a.yaw) * lead; o2.y = a.y - 0.06; o2.yaw = a.yaw; o2.mode = 10; } });
      if (k < 2) { const fi = flames.add(0, -90, 0, 0.34, 0.6, k * 9, 1.4), gi = glows.add(0, -90, 0, 1.4, 0xff8a2c, 0.65, 1, 8, 0.2, k * 0.4); w.onUpdate((t) => { const a = at(t); flames.pos(fi, a.x + Math.sin(a.yaw) * 1.75, a.y + 0.75, a.z + Math.cos(a.yaw) * 1.75); glows.pos(gi, a.x + Math.sin(a.yaw) * 1.75, a.y + 1.0, a.z + Math.cos(a.yaw) * 1.75); glows.touch(); }); }
    });
    [[20, 0.55, -1.2], [34, -0.6, 2.9], [66, 0.7, -3.4], [118, -0.55, 1.4], [132, 0.6, -2.6], [8, -0.5, 3.2]].forEach(([s0, sp, off], k) => {
      const m = w.mesh(cg, 'local'); const q = V3(); const at = (t) => { const s = mod(s0 + sp * t, river.len); const yaw = river.frame(s, q, 2); return { x: q.x + Math.cos(yaw) * off, y: q.y - 0.06, z: q.z - Math.sin(yaw) * off, yaw: yaw + (sp < 0 ? Math.PI : 0) }; };
      w.onUpdate((t) => { const a = at(t); m.position.set(a.x, a.y, a.z); m.rotation.y = a.yaw; });
      for (const lead of [-0.85, 0.75]) paddlers2.add({ mode: 10, phase: lead * 3 + k, speed: 3.2, s: 0.95, ...wear(), move: (t, o2) => { const a = at(t); o2.x = a.x + Math.sin(a.yaw) * lead; o2.z = a.z + Math.cos(a.yaw) * lead; o2.y = a.y - 0.06; o2.yaw = a.yaw; } });
    });
    {
      const tb = new MB(true); tb.part(0).slot(0);
      for (const s of [-1, 1]) { tb.set(0x5a3c20, M.WOOD); tb.rod([s * 0.17, 0.72, -0.12], [s * 0.42, 0.03, -1.9], 0.03, 0.026, 5); }
      for (const u of [0.46, 0.64, 0.82]) { const y = lerp(0.72, 0.03, u), z = lerp(-0.12, -1.9, u), x = lerp(0.17, 0.42, u); tb.set(0x4a3018, M.WOOD); tb.rod([-x, y, z], [x, y, z], 0.022, 0.022, 4); }
      tb.set(0x8a5c34, M.HIDE); tb.blob(0.27, 9, 7, 0, 0.37, -1.2, 1.1, 0.72, 1.3, 0.3, 5); tb.set(0x6a4424, M.FUR); tb.blob(0.2, 8, 6, 0.05, 0.57, -0.95, 1.2, 0.7, 1.0, 0.3, 9);
      tb.set(0xc2a878, M.HIDE); tb.torus(0.23, 0.018, 14, 4, 0, 0.4, -1.2);
      const tg = tb.geo(); tg.userData.kind = 'vehicle';
      const sledges = new Troupe(w, tg, 16);
      const bank = new Lane(Array.from({ length: 16 }, (_, k) => { const z = -34 + k * 6; const x = riverX(z) + 8.7; return V3(x, hf(x, z), z); }));
      const haul = (lane, s0, sp, lat) => (t, o) => { const u = mod(s0 + sp * t, lane.len); const yaw = lane.frame(u, _tp); o.x = _tp.x + Math.cos(yaw) * lat; o.z = _tp.z - Math.sin(yaw) * lat; o.y = Math.max(hf(o.x, o.z), GY - 0.5); o.yaw = yaw + (sp < 0 ? Math.PI : 0); o.s = 1.1 * smooth(0, 1.5, u) * smooth(lane.len, lane.len - 1.5, u) + 0.001; };
      for (let k = 0; k < 10; k++) {
        const mv = haul(bank, 4 + k * 9.1, k % 2 ? 0.75 : -0.68, k % 2 ? 0.5 : -0.5);
        sledges.add({ mode: 0, speed: 0, s: 1.1, move: mv }); people[k % 3].add({ mode: 0, phase: k * 2.2, speed: 5.5, s: 1.1, ...wear(), move: mv });
      }
      for (let k = 0; k < 4; k++) { const mv = haul(path, 9 + k * 11.5, 1.15, k % 2 ? 1.5 : -1.5); sledges.add({ mode: 0, speed: 0, s: 1.1, move: mv }); people[k % 3].add({ mode: 0, phase: k, speed: 8, s: 1.1, ...wear(), move: mv }); }
    }
    /* spear fishers in the shallows */
    for (let k = 0; k < 10; k++) { const z = rng.range(-30, 50); const x = riverX(z) + rng.range(5.4, 7.2); if (!pathClear(w, x, z, 0.4, GY + 1.4, 1)) continue; hunters.add({ x, y: Math.max(hf(x, z), GY - 1.0), z, yaw: -Math.PI / 2 + rng.range(-0.5, 0.5), mode: rng.pick([1, 10, 1]), phase: rng.r() * 9, speed: 2.2, s: 1.1, ...wear() }); }
  }

  /* ---------------- mammoths, elk and wolves ---------------- */
  {
    const herd = new Troupe(w, quadGeo('mammoth'), 12);
    const list = [[-25.2, 19.5, 2.15, 0.42], [-30.2, 11, 1.8, 0.42], [-27.6, 15.6, 1.0, 0.42], [-40, -5, 1.55, 0.55], [-34.5, 3.5, 1.5, 0.45], [-43, 10, 1.65, 0.55], [-49, -11, 1.6, 0.5], [-38, 22, 1.25, 0.4]];
    list.forEach(([x, z, s, sp], k) => {
      const heading = 0.06 + (k % 3) * 0.14 - 0.12;
      herd.add({ mode: 20, phase: k * 1.7, speed: sp * 3.4, s, move: (t, o) => { o.x = x + Math.sin(heading) * (t - 33) * sp * 0.75; o.z = z + Math.cos(heading) * (t - 33) * sp * 0.75; o.y = Math.max(hf(o.x, o.z), GY - 0.95) - 0.02; o.yaw = heading; } });
      blocks.push([x, z, 3.5]);
    });
    herd.mesh.name = 'mammoths';
    const deer = new Troupe(w, quadGeo('deer'), 40);
    for (let k = 0; k < 90 && deer.n < 24; k++) { const cx = k % 2 ? 36 : -62, cz = k % 2 ? 36 : 10; const x = cx + rng.range(-13, 13), z = cz + rng.range(-18, 18); if (Math.hypot(x, z) > 86 || !free(x, z, 0.8) || Math.abs(x - riverX(z)) < 7 || !pathClear(w, x, z, 0.6, hf(x, z) + 1.6, 1)) continue; deer.add({ x, y: hf(x, z), z, yaw: rng.r() * TAU, mode: rng.pick([21, 21, 22]), phase: rng.r() * 9, speed: rng.range(0.9, 2), s: rng.range(0.9, 1.25), c1: 0x6a4a30, c3: 0xd8ccb0 }); }
    /* wolves on a bluff, howling at the moon */
    const wolves = new Troupe(w, quadGeo('wolf'), 5);
    const bx = -17, bz = -58; std.set(0x44444e, M.ROCK); std.blob(1, 16, 12, bx, hf(bx, bz) + 2.4, bz, 5.2, 4.4, 4.0, 0.25, 6, true); std.blob(1, 12, 9, bx + 3.4, hf(bx, bz) + 1.0, bz + 2, 3.2, 2.8, 2.8, 0.3, 11, true);
    for (const [dx, dz, s, md] of [[-0.8, 0.6, 1.9, 22], [1.6, -0.2, 1.55, 22], [3.8, 1.6, 1.4, 21]]) wolves.add({ x: bx + dx, y: hf(bx, bz) + (dx > 3 ? 3.2 : 6.25), z: bz + dz, yaw: -2.7 + dx * 0.1, mode: md, phase: dx, speed: 0.7, s, c1: 0x3a3a44, c3: 0x8a8a92 });
    blocks.push([bx, bz, 6]);
    flocks(w, [{ n: 9, c: [-30, GY + 24, 6], r: 14, w: 0.24, a: 1, s: 0.8 }], 0x05060a);
  }

  /* ---------------- mountains ringing the valley ---------------- */
  {
    const moonAz = Math.atan2(MOON.x, MOON.z);
    for (const [R0, R1, hmax, seed, c] of [[77, 92, 14, 3, 0x222a3e], [86, 95.5, 21, 9, 0x273250]]) {
      const b = new MB(); const seg = 300, rows = 16; const pts = [];
      for (let j = 0; j <= rows; j++) {
        const u = j / rows; const row = [];
        for (let k = 0; k <= seg; k++) {
          const a = ((k % seg) / seg) * TAU; const R = lerp(R0, R1, u);
          const dm = Math.abs(mod(a - moonAz + Math.PI, TAU) - Math.PI);
          const front = Math.abs(mod(a + Math.PI, TAU) - Math.PI);
          const sx = Math.sin(a), cz = Math.cos(a);
          const ridged = (f, o) => 1 - Math.abs(vnoise(sx * f + o, cz * f + o * 1.7 + u * f * 0.17) * 2 - 1);
          const big = fbm(sx * 3.1 + seed, cz * 3.1 + seed, 3);
          let peak = hmax * (0.18 + 1.05 * smooth(0.28, 0.72, big)) * (0.5 + 0.34 * ridged(9, seed) + 0.17 * ridged(21, seed * 3) + 0.08 * ridged(47, seed * 5));
          peak *= 0.28 + 0.72 * smooth(0.12, 0.6, dm); peak *= smooth(0.35, 1.15, front);
          const shape = Math.pow(Math.sin(Math.min(u * 1.1, 1) * Math.PI * 0.6), 1.25);
          const y0 = GY - 1 + peak * shape + (fbm(a * 34 + u * 3, u * 11 + seed, 4) - 0.5) * 3.6 * Math.sin(u * Math.PI) * smooth(0.5, 5, peak);
          const rj = R + (fbm(a * 23 + seed, u * 7, 3) - 0.5) * 4.5 * Math.sin(u * Math.PI);
          const lim = Math.sqrt(Math.max(98.4 * 98.4 - y0 * y0, 0)); const rr = Math.min(rj, lim);
          row.push([sx * rr, y0, cz * rr]);
        }
        pts.push(row);
      }
      for (let j = 0; j < rows; j++) for (let k = 0; k < seg; k++) {
        const quad = [pts[j][k], pts[j][k + 1], pts[j + 1][k + 1], pts[j + 1][k]];
        for (const [p, q, r2] of [[0, 2, 1], [0, 3, 2]]) {
          const hi = (quad[p][1] + quad[q][1] + quad[r2][1]) / 3 - GY; const n = fbm(k * 0.21 + p, j * 0.8 + seed + q, 3);
          const steep = Math.abs(quad[p][1] - quad[q][1]);
          const snow = hi > 8.2 + n * 7.5 && steep < 2.3 + n * 1.8;
          b.set(snow ? 0x6c82ac : new THREE.Color(c).multiplyScalar(0.85 + 0.3 * n), snow ? M.SNOW : M.ROCK); b.tri(quad[p], quad[q], quad[r2]);
        }
      }
      w.mesh(b, 'double', { cast: false, receive: false });
    }
  }

  /* ---------------- forest, shrubs, grass, mist and fireflies ---------------- */
  {
    const kinds = [['pine', 4], ['pine', 13], ['birch', 19], ['oak', 27]]; const lists = kinds.map(() => []);
    let n = 0;
    const moonAz = Math.atan2(MOON.x, MOON.z);
    for (let k = 0; k < 26000 && n < 1900; k++) {
      const a = rng.r() * TAU, R = Math.sqrt(rng.r()) * 88, x = Math.sin(a) * R, z = Math.cos(a) * R;
      if (Math.hypot(x - FX, z - FZ) < 18.5 || Math.abs(x - riverX(z)) < 9 || !free(x, z, 0.7)) continue;
      const wood = R > 62 || fbm(x * 0.065 + 40, z * 0.065, 3) > 0.55 || Math.hypot(x - CX, z - CZ) < 26;
      if (!wood && !rng.chance(0.035)) continue;
      const ang = Math.abs(mod(Math.atan2(x + 13, z - 66) - moonAz + Math.PI, TAU) - Math.PI);
      if (ang < 0.33 && x > -62 && x < -8 && z > -45 && z < 52) continue;
      const scale = rng.range(0.7, 1.55);
      if (!pathClear(w, x, z, 1.0, hf(x, z) + 3.4 * scale, 1.5)) continue;
      if (!sightClear(w, x, z, 1.6, hf(x, z) + 3.2 * scale, 55, 95, [FX, fy + 1.5, FZ])) continue;
      if (!sightClear(w, x, z, 4.2, hf(x, z) + 3.2 * scale, 78, 122, [CX - 3, GY + 2, CZ + 7])) continue;
      const kk = rng.chance(0.72) ? rng.int(0, 1) : rng.int(2, 3);
      lists[kk].push({ x, y: hf(x, z) - 0.18, z, s: scale, ry: rng.r() * TAU, c: rng.pick([0x1c3a30, 0x24443a, 0x2c4a30, 0x1a3028]) }); n++;
    }
    lists.forEach((l, k) => scatter(w, treeGeo(kinds[k][0], kinds[k][1]), l));
    const grass = [], bushes = [];
    for (let k = 0; k < 9000; k++) { const a = rng.r() * TAU, R = Math.sqrt(rng.r()) * 74, x = Math.sin(a) * R, z = Math.cos(a) * R; if (Math.hypot(x - FX, z - FZ) < 8 || Math.hypot(x - CX, z - CZ) < 11.4 || Math.abs(x - riverX(z)) < 6.2) continue; if (k % 20 === 0 && free(x, z, 0.5)) bushes.push({ x, y: hf(x, z) - 0.1, z, s: rng.range(0.6, 1.4), ry: rng.r() * 6, c: rng.pick([0x1e3424, 0x2a3c28]) }); else if (grass.length < 4200) grass.push({ x, y: hf(x, z) - 0.04, z, s: rng.range(0.7, 1.6), ry: rng.r() * 6, c: rng.pick([0x54703a, 0x6a7a3c, 0x3e5a34, 0x7a7040]) }); }
    for (let k = 0; k < 900; k++) { const z = rng.range(-75, 75); const x = riverX(z) + rng.sign() * rng.range(7.0, 8.6); if (Math.hypot(x, z) < 90) grass.push({ x, y: hf(x, z) - 0.05, z, s: rng.range(1.2, 2.3), ry: rng.r() * 6, c: 0x4a6a44 }); }
    scatter(w, treeGeo('bush', 8), bushes); scatter(w, treeGeo('grass', 6), grass, { cast: false });
    const mist = new Smoke(w, 220, { lit: 0x7d93bd, shade: 0x1c2a4a, order: 11 });
    for (let k = 0; k < 190; k++) { const z = rng.range(-70, 66); const x = riverX(z) + rng.range(-9, 9); mist.puff(x, GY + rng.range(-0.3, 0.8), z, rng.range(0.1, 0.36), 0.015, rng.range(-0.1, 0.1), rng.range(11, 20), rng.r(), 1.5, rng.range(3, 6), 0xffffff, 0.16); }
    particles(w, rng, 520, (k, r) => { let x, z; if (k % 2) { z = r.range(-45, 62); x = riverX(z) + r.range(4, 16); } else { x = r.range(-28, 34); z = r.range(-8, 62); } return [[x, hf(x, z) + r.range(0.25, 2.6), z, r.r()], [r.range(0.035, 0.075), r.range(0.3, 1.0), 0, 0], [0, 0, 0, 0]]; }, `
      pos=a0.xyz+vec3(sin(uTime*a1.y+a0.w*30.)*1.2, sin(uTime*a1.y*1.7+a0.w*17.)*.45, cos(uTime*a1.y*.8+a0.w*11.)*1.2);
      float bl=pow(max(sin(uTime*(1.1+a0.w)+a0.w*60.),0.),3.); size=a1.x; col=vec4(vec3(1.1,1.9,.45)*bl*1.5, 1.);`);
  }

  w.mesh(std, 'std');
  /* silver moonlight from low over the river, a soft blue sky fill */
  const keyDir = dirFromAzEl(-150 * DEG, 30 * DEG);
  w.sun(0x9db8ff, 1.45, keyDir.toArray(), { ext: 92, radius: 2.5 });
  w.hemi(0x35528c, 0x14100e, 0.85);
  const fill = new THREE.DirectionalLight(0x4a6cc0, 0.85); fill.position.set(10, 36, 70); w.scene.add(fill);
  w.look = { ...w.look, exposure: 1.18, tint: [1.0, 1.0, 1.03], sat: 1.02, contrast: 1.08, lift: [0.0006, 0.0014, 0.0046], hazeCol: [0.012, 0.027, 0.066], hazeSun: [0.065, 0.098, 0.18], hazeDensity: 0.0068, hazeFalloff: 0.075, hazeStart: 20, sunDir: MOON, ao: 0.9, aoRadius: 0.8, bloom: 1.12, bloomThresh: 0.98, vignette: 0.38, envInt: 0.9, glintCol: [0.8, 0.86, 1.0] };
  return w;
}
