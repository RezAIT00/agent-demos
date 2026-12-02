// ---------------------------------------------------------------------------------------------
// PIXEL-ART TEXTURE COMPILER: turns every material spec into true 16x16 pixel art with a small
// palette and deliberate clusters (no smooth noise). Used by Classic Pixel, and as the source
// for the Late-90s Console, Four-Shade Handheld and ASCII lenses and for item icons.
// ---------------------------------------------------------------------------------------------
const PIXEL = (() => {
  const F = PH.FAM, P = PH.PLANT, D = PH.DEV, N = 16;
  const rgb = (h) => PH.hexRGB(h);
  function Canvas(seed) {
    const px = new Uint8Array(N * N * 4);
    const r = PH.rng(seed);
    const c = {
      px, r,
      set(x, y, col, a = 255) { x = ((x % N) + N) % N; y = ((y % N) + N) % N; const i = (y * N + x) * 4, k = typeof col === 'string' ? rgb(col) : col; px[i] = k[0]; px[i + 1] = k[1]; px[i + 2] = k[2]; px[i + 3] = a; },
      // set without wrapping: sprites must not bleed across the tile
      dot(x, y, col, a = 255) { if (x >= 0 && y >= 0 && x < N && y < N) c.set(x, y, col, a); },
      alpha(x, y) { return px[((((y % N) + N) % N) * N + (((x % N) + N) % N)) * 4 + 3]; },
      fill(col, a = 255) { for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) c.set(x, y, col, a); },
      rect(x, y, w, h, col, a = 255) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) c.dot(x + i, y + j, col, a); },
      frame(x, y, w, h, light, dark) { for (let i = 0; i < w; i++) { c.dot(x + i, y, light); c.dot(x + i, y + h - 1, dark); } for (let j = 0; j < h; j++) { c.dot(x, y + j, light); c.dot(x + w - 1, y + j, dark); } },
      line(x0, y0, x1, y1, col) { const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) || 1; for (let i = 0; i <= n; i++) c.dot(Math.round(x0 + (x1 - x0) * i / n), Math.round(y0 + (y1 - y0) * i / n), col); },
      // clusters of 2-4 connected pixels
      clumps(count, col, size = 3) { for (let k = 0; k < count; k++) { let x = r.int(N), y = r.int(N); const n = 1 + r.int(size); for (let i = 0; i < n; i++) { c.set(x, y, col); if (r() < 0.65) x += r() < 0.5 ? 1 : -1; else y += r() < 0.5 ? 1 : -1; } } },
      streaks(count, col, len = 4) { for (let k = 0; k < count; k++) { const x = r.int(N), y = r.int(N), n = 2 + r.int(len - 1); for (let i = 0; i < n; i++) c.set(x + i, y + (i > n / 2 && r() < 0.2 ? 1 : 0), col); } },
    };
    return c;
  }

  function voronoi(c, count, pal, mortar) {
    const pts = [];
    const cols = Math.ceil(Math.sqrt(count)), step = N / cols;
    for (let j = 0; j < cols; j++) for (let i = 0; i < cols; i++) pts.push([i * step + c.r() * (step - 1), j * step + c.r() * (step - 1), c.r.int(3)]);
    const cell = new Int8Array(N * N);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      let best = 1e9, bi = 0;
      pts.forEach((p, k) => { let dx = Math.abs(x - p[0]), dy = Math.abs(y - p[1]); dx = Math.min(dx, N - dx); dy = Math.min(dy, N - dy); const d = dx * dx + dy * dy * 1.25; if (d < best) { best = d; bi = k; } });
      cell[y * N + x] = bi;
    }
    const at = (x, y) => cell[((y + N) % N) * N + ((x + N) % N)];
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const k = at(x, y), shadeI = pts[k][2];
      let col = shadeI === 0 ? pal[1] : shadeI === 1 ? pal[2] : PH.mixHex(pal[1], pal[2], 0.5);
      if (at(x + 1, y) !== k || at(x, y + 1) !== k) col = mortar;
      else if (at(x - 1, y) !== k || at(x, y - 1) !== k) col = PH.shade(pal[2], 0.14);
      else if (c.r() < 0.1) col = pal[1];
      c.set(x, y, col);
    }
  }

  function paintDirt(c, pal) { c.fill(pal[1]); c.clumps(15, pal[0], 3); c.clumps(13, pal[2], 3); c.clumps(4, pal[3], 2); }
  function paintStone(c, pal, dense = 1) { c.fill(pal[1]); c.streaks(11 * dense | 0, pal[2], 5); c.streaks(8 * dense | 0, pal[0], 4); c.streaks(3, PH.mixHex(pal[1], pal[0], 0.5), 6); c.clumps(3, pal[3], 2); }
  function paintLeaves(c, pal, shape) {
    c.fill(pal[1]);
    c.clumps(18, pal[0], 4); c.clumps(16, pal[2], 3); c.clumps(8, pal[3], 2);
    const holes = shape === 2 ? 12 : shape === 5 ? 9 : 11;
    for (let k = 0; k < holes; k++) { const x = c.r.int(N), y = c.r.int(N); c.set(x, y, pal[0], 0); if (c.r() < 0.6) c.set(x + 1, y, pal[0], 0); if (c.r() < 0.3) c.set(x, y + 1, pal[0], 0); }
    if (shape === 2) for (let k = 0; k < 14; k++) { const x = c.r.int(N), y = c.r.int(N); c.set(x, y, pal[2]); c.set(x + 1, y + 1, pal[1]); }
    if (shape === 5) for (let k = 0; k < 7; k++) { const x = c.r.int(N), y = c.r.int(N); c.set(x, y, '#ffe4f0'); }
  }

  function paintPlant(c, s) {
    const pal = s.pal, r = c.r, type = s.p[0], v = s.p[1];
    for (let i = 3; i < c.px.length; i += 4) c.px[i] = 0;
    const blade = (x, h, lean, col, tip) => { for (let k = 0; k < h; k++) { const xx = x + Math.round(lean * (k / h) * (k / h) * 3); c.dot(xx, 15 - k, k > h - 3 ? tip : col); } };
    switch (type) {
      case P.grass: for (let i = 0; i < 8; i++) blade(1 + i * 1.9 | 0, 3 + r.int(7), r() * 2 - 1, i % 2 ? pal[1] : pal[0], pal[2]); break;
      case P.fern: for (let k = 0; k < 13; k++) c.dot(8, 15 - k, pal[0]); for (let k = 2; k < 13; k += 2) { const w = Math.max(1, 6 - Math.abs(k - 5) * 0.55 | 0); for (let i = 1; i <= w; i++) { const y = 15 - k - (i > 2 ? -1 : 0) - 1 + (i >> 1); c.dot(8 - i, y, i > w - 2 ? pal[2] : pal[1]); c.dot(8 + i, y, i > w - 2 ? pal[2] : pal[1]); } } c.dot(8, 2, pal[3]); break;
      case P.deadbush: { const br = (x, y, dx, n) => { for (let i = 0; i < n; i++) { c.dot(x, y, i % 3 ? pal[2] : pal[1]); x += dx; if (r() < 0.75) y--; if (i === 2) { br2(x, y, -dx, 3); } } if (v === 1) c.dot(x, y, pal[3]); }; const br2 = (x, y, dx, n) => { for (let i = 0; i < n; i++) { c.dot(x, y, pal[1]); x += dx; y--; } }; for (let k = 0; k < 4; k++) c.dot(8, 15 - k, pal[0]); br(8, 12, -1, 6); br(8, 12, 1, 6); br(8, 10, -1, 4); br(9, 11, 1, 5); if (v === 1) for (let i = 0; i < 8; i++) c.dot(3 + r.int(10), 4 + r.int(10), pal[3]); break; }
      case P.flower: {
        for (let k = 0; k < 8; k++) c.dot(8, 15 - k, pal[0]);
        c.dot(7, 13, '#58922e'); c.dot(6, 12, '#58922e'); c.dot(9, 12, '#58922e'); c.dot(10, 11, '#6aaa38');
        const A = pal[1], B = pal[2], M = pal[3];
        const px = (list, col) => list.forEach(([x, y]) => c.dot(x, y, col));
        if (v === 0) { px([[8, 4], [7, 5], [9, 5], [6, 6], [10, 6], [7, 7], [9, 7], [8, 8], [6, 5], [10, 5], [6, 7], [10, 7]], A); px([[8, 4], [7, 5], [6, 6]], B); px([[8, 5], [7, 6], [8, 6], [9, 6], [8, 7]], M); }
        else if (v === 1) { px([[6, 5], [6, 6], [7, 7], [8, 8], [9, 7], [10, 6], [10, 5], [7, 5], [7, 6], [8, 6], [8, 7], [9, 5], [9, 6], [8, 4], [6, 4], [10, 4]], A); px([[7, 5], [8, 4], [6, 4]], B); px([[8, 5]], M); }
        else if (v === 2) { [[6, 6], [10, 5], [8, 3], [7, 10]].forEach(([x, y]) => { px([[x, y], [x - 1, y + 1], [x + 1, y + 1], [x, y + 1]], A); c.dot(x, y, B); c.dot(x, y + 2, M); }); px([[8, 5], [8, 6], [8, 7], [9, 6], [7, 7]], '#4c7c24'); }
        else if (v === 3) { for (let y = 2; y < 10; y++) { const w = y < 4 ? 0 : 1; for (let x = -w; x <= w; x++) c.dot(8 + x, y, (x + y) % 2 ? A : B); if (y % 3 === 0) c.dot(8, y, M); } }
        else if (v === 4) { for (let y = 3; y <= 9; y++) for (let x = 5; x <= 11; x++) if ((x - 8) * (x - 8) + (y - 6) * (y - 6) <= 9) c.dot(x, y, (x + y) % 2 ? A : B); px([[8, 6], [7, 6], [8, 7]], M); }
        else if (v === 5) { px([[8, 3], [8, 4], [8, 5], [5, 5], [6, 6], [7, 6], [11, 5], [10, 6], [9, 6], [6, 9], [7, 8], [10, 9], [9, 8], [7, 7], [9, 7], [8, 8]], A); px([[8, 3], [5, 5], [11, 5]], B); px([[8, 6], [8, 7]], M); }
        else { [[6, 7], [9, 5], [10, 9]].forEach(([x, y]) => { px([[x, y - 1], [x - 1, y], [x + 1, y], [x, y + 1]], A); c.dot(x, y, M); c.dot(x, y - 1, B); }); }
        break;
      }
      case P.mushroom: { c.rect(7, 10, 2, 6, pal[0]); c.dot(8, 15, pal[3]); const cap = [[5, 9, 6], [4, 8, 8], [5, 7, 6], [6, 6, 4]]; cap.forEach(([x, y, w], k) => c.rect(x, y, w, 1, k === 0 ? pal[1] : pal[2])); c.dot(4, 9, pal[1]); c.dot(11, 9, pal[1]); if (v >= 1) [[6, 8], [9, 7], [10, 8], [7, 6]].forEach(([x, y]) => c.dot(x, y, pal[3])); break; }
      case P.sapling: { for (let k = 0; k < 6; k++) c.dot(8, 15 - k, pal[0]); const w = v === 2 ? [1, 2, 3, 3, 4, 4, 3] : [2, 3, 4, 5, 4, 3, 2]; w.forEach((ww, j) => { for (let i = -ww; i <= ww; i++) if (r() < 0.82) c.dot(8 + i, 3 + j, r() < 0.4 ? pal[3] : r() < 0.5 ? pal[1] : pal[2]); }); break; }
      case P.crop: {
        const type2 = s.p[1], st = s.p[2], h = [3, 6, 9, 12][st];
        if (type2 === 0) { for (let i = 0; i < 6; i++) { const x = 1 + i * 2.6 | 0; for (let k = 0; k < h; k++) c.dot(x, 15 - k, k % 4 === 3 ? pal[0] : pal[1]); if (st >= 2) for (let k = 0; k < 4; k++) { c.dot(x - (k % 2), 15 - h - k + 2, st === 3 ? '#e8c44c' : pal[2]); c.dot(x + 1, 15 - h - k + 2, st === 3 ? '#c89a2c' : pal[2]); } } }
        else if (type2 === 4) { paintLeaves(c, [pal[0], pal[1], pal[2], pal[2]], 0); const top = 15 - h; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (y < top + 2 || Math.abs(x - 7.5) > 3 + (st + 1) * 1.1) c.set(x, y, pal[0], 0); if (st >= 2) for (let i = 0; i < (st - 1) * 5; i++) { const x = 4 + r.int(8), y = Math.max(top + 3, 6) + r.int(7); if (c.alpha(x, y)) { c.dot(x, y, st === 3 ? pal[3] : '#d8d8a0'); c.dot(x + 1, y, st === 3 ? '#8a1830' : '#b8c880'); } } }
        else { for (let i = 0; i < 5; i++) { const x = 2 + i * 3; const hh = Math.max(2, h - 2 - r.int(3)); for (let k = 0; k < hh; k++) { c.dot(x, 15 - k, type2 === 3 && k < 4 ? '#a82848' : pal[1]); if (k > hh - 4) { c.dot(x - 1, 15 - k, pal[2]); if (k % 2) c.dot(x + 1, 15 - k, pal[2]); } } if (st === 3) { c.dot(x, 15, pal[3]); c.dot(x, 14, pal[3]); c.dot(x - 1, 15, pal[3]); if (type2 !== 2) c.dot(x, 13, PH.shade(pal[3], 0.2)); } } }
        break;
      }
      case P.reeds: for (const x of [3, 8, 12]) { for (let y = 0; y < N; y++) c.dot(x, y, (y + x) % 5 === 0 ? pal[3] : y % 7 < 4 ? pal[1] : pal[2]), c.dot(x + 1, y, pal[0]); c.dot(x - 1, (x * 3) % 11 + 2, pal[2]); c.dot(x - 2, (x * 3) % 11 + 1, pal[2]); } break;
      case P.bamboo: for (let y = 0; y < N; y++) { const k = y % 5 === 0; c.dot(7, y, k ? pal[3] : pal[1]); c.dot(8, y, k ? pal[3] : pal[2]); c.dot(9, y, pal[0]); } [[10, 3], [11, 2], [12, 2], [13, 1], [6, 8], [5, 7], [4, 7], [3, 6], [10, 11], [11, 11], [12, 10]].forEach(([x, y]) => { c.dot(x, y, pal[2]); c.dot(x, y + 1, pal[0]); }); break;
      case P.kelp: for (let y = 0; y < N; y++) { const x = 7 + Math.round(Math.sin(y / 16 * 6.283) * 2); c.rect(x - 1, y, 3, 1, pal[1]); c.dot(x, y, pal[2]); if (y % 4 < 2) { c.rect(x + 2, y, 2, 1, pal[2]); } else if (y % 4 === 2) c.rect(x - 3, y, 2, 1, pal[0]); } break;
      case P.seagrass: for (let i = 0; i < 6; i++) blade(2 + i * 2.4 | 0, 6 + r.int(7), (i % 2 ? 1 : -1) * 0.9, pal[1], pal[2]); break;
      case P.vine: for (let k = 0; k < 4; k++) { let x = 1 + k * 4 + r.int(2); for (let y = 0; y < N; y++) { c.set(x, y, pal[0]); if (r() < 0.55) { const d = r() < 0.5 ? 1 : -1; c.set(x + d, y, pal[2]); if (r() < 0.5) c.set(x + 2 * d, y, pal[1]); c.set(x + d, y + 1, pal[1]); } if (r() < 0.15) x += r() < 0.5 ? 1 : -1; } } break;
      case P.lichen: for (let k = 0; k < 14; k++) { const x = r.int(N), y = r.int(N); c.set(x, y, pal[2]); c.set(x + 1, y, pal[1]); c.set(x, y + 1, pal[0]); if (r() < 0.4) c.set(x + 1, y + 1, pal[3]); } break;
      case P.fan: for (let k = 0; k < 7; k++) { const a = -2.7 + k * 0.4; let x = 8, y = 15; const n = 6 + r.int(5); for (let i = 0; i < n; i++) { c.dot(Math.round(x), Math.round(y), i > n - 3 ? pal[3] : i % 2 ? pal[1] : pal[2]); x += Math.cos(a) * 0.9 + (r() - 0.5) * 0.4; y += Math.sin(a) * 0.9; } } break;
      case P.torch: { c.rect(7, 7, 2, 9, pal[1]); c.rect(8, 7, 1, 9, pal[0]); const lit = v !== 2; c.rect(7, 4, 2, 3, pal[2]); if (lit) { c.rect(7, 5, 2, 1, pal[3]); c.dot(6, 5, pal[2], 200); c.dot(9, 5, pal[2], 200); c.dot(7, 3, pal[2]); c.dot(8, 4, pal[3]); } break; }
      case P.fire: for (let x = 0; x < N; x++) { const h = 6 + Math.round(5 * Math.abs(Math.sin(x * 0.9 + 1)) + r() * 4); for (let k = 0; k < h; k++) { const t = k / h; c.dot(x, 15 - k, t < 0.28 ? pal[3] : t < 0.55 ? pal[2] : t < 0.82 ? pal[1] : pal[0]); } } break;
      case P.web: for (let i = 0; i < N; i++) { c.dot(i, i, pal[2]); c.dot(15 - i, i, pal[2]); c.dot(7, i, pal[1]); c.dot(i, 8, pal[1]); } for (const rr of [3, 6]) for (let a = 0; a < 24; a++) c.dot(8 + Math.round(Math.cos(a / 24 * 6.283) * rr), 8 + Math.round(Math.sin(a / 24 * 6.283) * rr), pal[2]); break;
      case P.bush: paintLeaves(c, pal, 0); break;
      case P.lily: for (let y = 1; y < 15; y++) for (let x = 1; x < 15; x++) { const d = Math.hypot(x - 7.5, y - 7.5); if (d < 6.6 && !(x > 8 && Math.abs(y - 7.5) < (x - 8) * 0.45)) c.dot(x, y, d > 5.4 ? pal[0] : (x + y) % 7 === 0 ? pal[2] : pal[1]); } [[5, 5], [4, 5], [5, 4], [6, 5], [5, 6]].forEach(([x, y]) => c.dot(x, y, pal[3])); break;
      case P.cluster: for (const [x, h, w] of [[4, 7, 2], [7, 12, 3], [11, 9, 2], [2, 4, 1], [13, 5, 1]]) for (let k = 0; k < h; k++) for (let i = 0; i < w; i++) if (k < h - i - 1) c.dot(x + i, 15 - k, i === 0 ? pal[3] : i === 1 ? pal[2] : pal[1]); break;
      case P.drip: for (let y = 0; y < N; y++) { const w = Math.max(1, Math.round((y / 15) * 5)); for (let x = -w; x < w; x++) c.dot(8 + x, y, x < -w + 2 ? pal[2] : (x + y) % 5 === 0 ? pal[0] : pal[1]); } break;
      case P.roots: for (let k = 0; k < 6; k++) { let x = 2 + k * 2 + r.int(2); const len = 8 + r.int(8); for (let y = 0; y < len; y++) { c.dot(x, y, y % 3 ? pal[1] : pal[2]); if (r() < 0.2) x += r() < 0.5 ? 1 : -1; } if (r() < 0.6) { c.dot(x, len - 1, pal[3]); c.dot(x + 1, len - 1, pal[3]); c.dot(x, len, '#ffb83c'); } } break;
      case P.wire: for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const h = r(); if (h < 0.72) c.dot(x, y, h < 0.2 ? pal[0] : h < 0.55 ? pal[1] : h < 0.68 ? pal[2] : pal[3]); } break;
      case P.rail: {
        if (v === 1) { for (let t = 0; t <= 40; t++) { const a = t / 40 * Math.PI / 2; for (const [rad, col] of [[4, pal[3]], [12, pal[3]], [5, pal[2]], [11, pal[2]]]) c.dot(Math.round(15.5 - Math.cos(a) * rad), Math.round(15.5 - Math.sin(a) * rad), col); } for (const a of [0.25, 0.75, 1.3]) for (let rr = 2; rr < 15; rr++) { const x = Math.round(15.5 - Math.cos(a) * rr), y = Math.round(15.5 - Math.sin(a) * rr); if (!c.alpha(x, y)) c.dot(x, y, pal[1]); } }
        else { for (let y = 1; y < N; y += 4) { c.rect(2, y, 12, 2, pal[1]); c.rect(2, y + 1, 12, 1, pal[0]); } for (const x of [3, 11]) { c.rect(x, 0, 1, 16, pal[3]); c.rect(x + 1, 0, 1, 16, pal[2]); } if (v >= 2) for (let y = 0; y < N; y++) c.dot(8, y, v === 3 ? '#30fff0' : '#7a2c1c'); }
        break;
      }
      case P.ladder: for (const x of [2, 12]) { c.rect(x, 0, 2, 16, pal[1]); c.rect(x + 1, 0, 1, 16, pal[0]); } for (let y = 2; y < N; y += 4) { c.rect(1, y, 14, 1, pal[2]); c.rect(1, y + 1, 14, 1, pal[0]); } break;
      case P.stem: for (let k = 0; k < 11; k++) c.dot(7 + Math.round(Math.sin(k * 0.7) * 1.5), 15 - k, pal[1]); [[5, 9], [4, 8], [10, 7], [11, 6], [8, 4]].forEach(([x, y]) => { c.dot(x, y, pal[2]); c.dot(x + 1, y, pal[0]); }); break;
    }
  }

  function paintDevice(c, s) {
    const pal = s.pal, id = s.p[0], r = c.r;
    const wood = () => { c.fill(pal[1]); for (let y = 0; y < N; y += 4) { c.rect(0, y + 3, 16, 1, pal[0]); c.streaks(1, pal[2], 6); } c.streaks(6, pal[2], 5); };
    const stonebg = () => paintStone(c, [pal[0], pal[1], pal[2], pal[2]], 0.7);
    switch (id) {
      case D.furnaceFront: case D.furnaceLit: case D.kilnFront: case D.kilnLit: {
        if (id >= D.kilnFront) voronoi(c, 12, [pal[0], pal[1], pal[2]], pal[0]); else stonebg();
        c.frame(0, 0, 16, 16, pal[2], pal[0]); c.rect(3, 8, 10, 6, pal[3]); c.rect(4, 7, 8, 1, pal[3]); c.frame(3, 2, 10, 3, pal[0], pal[2]);
        if (id === D.furnaceLit || id === D.kilnLit) { for (let x = 4; x < 12; x++) { const h = 2 + r.int(4); for (let k = 0; k < h; k++) c.dot(x, 13 - k, k < 1 ? '#fff0a0' : k < 3 ? '#ffb02c' : '#e8501c'); } }
        else for (let x = 5; x < 12; x += 2) c.rect(x, 9, 1, 5, '#4a4a50');
        break;
      }
      case D.furnaceSide: stonebg(); c.frame(0, 0, 16, 16, pal[2], pal[0]); c.rect(0, 8, 16, 1, pal[0]); break;
      case D.furnaceTop: stonebg(); c.frame(0, 0, 16, 16, pal[2], pal[0]); c.frame(3, 3, 10, 10, pal[0], pal[2]); break;
      case D.craftTop: wood(); c.frame(0, 0, 16, 16, pal[2], pal[0]); for (let i = 0; i <= 12; i += 4) { c.rect(2 + i, 2, 1, 13, pal[0]); c.rect(2, 2 + i, 13, 1, pal[0]); } break;
      case D.craftSide: wood(); c.rect(0, 0, 16, 3, pal[0]); c.rect(0, 1, 16, 1, pal[2]); c.rect(2, 5, 1, 8, pal[3]); c.rect(3, 5, 3, 3, '#9a9ca4'); c.line(9, 12, 13, 6, pal[3]); c.rect(11, 5, 4, 2, '#8a8c94'); c.frame(0, 3, 16, 13, pal[2], pal[0]); break;
      case D.chestFront: case D.chestSide: case D.chestTop: wood(); c.frame(0, 0, 16, 16, pal[0], pal[0]); c.frame(1, 1, 14, 14, pal[2], pal[1]); c.rect(1, 5, 14, 1, pal[0]); if (id === D.chestFront) { c.rect(7, 4, 2, 4, pal[3]); c.dot(7, 6, pal[0]); } break;
      case D.barrelTop: wood(); c.frame(0, 0, 16, 16, '#4a4a52', '#2c2c34'); c.frame(2, 2, 12, 12, pal[0], pal[2]); break;
      case D.barrelSide: for (let x = 0; x < N; x++) c.rect(x, 0, 1, 16, x % 4 === 3 ? pal[0] : x % 4 === 0 ? pal[2] : pal[1]); for (const y of [2, 12]) { c.rect(0, y, 16, 2, '#4a4a52'); c.rect(0, y, 16, 1, '#6a6a74'); } break;
      case D.bookshelf: wood(); for (const y of [1, 9]) { c.rect(0, y, 16, 6, '#241408'); let x = 1; while (x < 15) { const w = 1 + r.int(2), h = 4 + r.int(3); const col = r.pick([pal[1], pal[2], pal[3], '#3c7a34', '#6a3c8a']); c.rect(x, y + 6 - h, w, h, col); c.dot(x, y + 7 - h, PH.shade(col, 0.35)); x += w + (r() < 0.2 ? 1 : 0); } } break;
      case D.anvil: c.fill(pal[1]); c.streaks(8, pal[2], 6); c.streaks(5, pal[0], 5); c.frame(0, 0, 16, 16, pal[3], pal[0]); break;
      case D.inscriberTop: c.fill(pal[1]); c.clumps(10, pal[2], 2); c.frame(0, 0, 16, 16, '#d0a838', '#8a6c18'); for (let a = 0; a < 32; a++) c.dot(8 + Math.round(Math.cos(a / 32 * 6.283) * 5), 8 + Math.round(Math.sin(a / 32 * 6.283) * 5), pal[3]); [[8, 5], [8, 6], [8, 7], [8, 8], [8, 9], [8, 10], [7, 6], [6, 7], [9, 8], [10, 9], [7, 10], [9, 5]].forEach(([x, y]) => c.dot(x, y, pal[3])); break;
      case D.inscriberSide: c.fill(pal[1]); c.clumps(14, pal[0], 3); c.rect(0, 3, 16, 1, pal[3]); for (let x = 1; x < 15; x += 4) { c.dot(x, 7, pal[2]); c.dot(x + 1, 8, '#7af0e8'); c.dot(x + 1, 9, pal[2]); c.dot(x, 10, '#7af0e8'); } break;
      case D.brewer: c.fill(pal[1]); c.clumps(10, pal[0], 3); c.rect(2, 2, 4, 6, '#2a8a6a'); c.rect(2, 5, 4, 3, pal[3]); c.rect(10, 2, 4, 6, '#8a2a6a'); c.rect(10, 5, 4, 3, '#e858c0'); c.rect(6, 9, 4, 5, '#c8a030'); break;
      case D.loom: wood(); c.rect(2, 2, 12, 12, '#241408'); for (let x = 3; x < 13; x++) c.rect(x, 2, 1, 12, x % 2 ? pal[2] : '#241408'); c.rect(2, 9, 12, 4, pal[3]); c.rect(2, 11, 12, 1, '#e8c448'); break;
      case D.masonTop: stonebg(); c.rect(2, 2, 12, 12, pal[2]); c.frame(2, 2, 12, 12, '#d8d6ce', pal[0]); c.line(4, 11, 11, 4, pal[3]); c.rect(10, 3, 3, 3, '#6a6a72'); break;
      case D.mapTop: wood(); c.rect(2, 2, 12, 12, pal[1]); c.clumps(8, pal[2], 4); c.clumps(5, pal[3], 4); c.dot(9, 6, '#c82818'); c.line(4, 12, 9, 7, '#8a6438'); break;
      case D.lectern: wood(); c.rect(2, 3, 12, 8, pal[2]); c.rect(7, 3, 2, 8, '#c8b898'); for (let y = 5; y < 10; y += 2) { c.rect(3, y, 4, 1, '#8a7a5a'); c.rect(9, y, 4, 1, '#8a7a5a'); } c.rect(2, 11, 12, 1, pal[3]); break;
      case D.sawTop: wood(); c.rect(2, 6, 12, 2, pal[3]); for (let x = 2; x < 14; x += 2) c.dot(x, 8, pal[3]); c.rect(2, 4, 3, 2, '#6a3c20'); break;
      case D.shearSide: wood(); c.line(4, 4, 11, 11, pal[3]); c.line(11, 4, 4, 11, pal[3]); c.rect(3, 11, 3, 3, '#6a3c20'); c.rect(10, 11, 3, 3, '#6a3c20'); c.clumps(4, pal[2], 4); break;
      case D.herbSide: wood(); c.rect(0, 3, 16, 1, pal[0]); for (let x = 2; x < 15; x += 3) { c.rect(x, 4, 1, 3, '#7a6a3a'); c.rect(x - 1, 7, 3, 3 + r.int(3), r() < 0.5 ? pal[2] : pal[3]); } break;
      case D.composter: wood(); c.frame(0, 0, 16, 16, pal[2], pal[0]); c.rect(2, 2, 12, 12, '#33220f'); c.clumps(18, pal[3], 3); c.clumps(8, '#6a4a24', 3); break;
      case D.notice: wood(); c.frame(0, 0, 16, 16, pal[2], pal[0]); c.rect(2, 3, 5, 6, pal[2]); c.rect(9, 2, 5, 5, pal[2]); c.rect(6, 9, 6, 5, pal[2]); for (const [x, y] of [[3, 5], [3, 7], [10, 4], [7, 11], [7, 13]]) c.rect(x, y, 3, 1, '#7a6a4a'); c.dot(4, 3, pal[3]); c.dot(11, 2, pal[3]); c.dot(9, 9, pal[3]); break;
      case D.lampOff: case D.lampOn: c.fill(pal[1]); voronoi(c, 6, [pal[0], pal[1], pal[2]], pal[0]); c.rect(4, 4, 8, 8, pal[3]); c.rect(6, 6, 4, 4, id === D.lampOn ? '#ffffff' : pal[2]); c.frame(0, 0, 16, 16, pal[0], pal[0]); break;
      case D.pistonFace: case D.stickyFace: wood(); c.frame(0, 0, 16, 16, pal[3], pal[0]); c.frame(1, 1, 14, 14, pal[2], pal[0]); if (id === D.stickyFace) { for (let y = 4; y < 12; y++) for (let x = 4; x < 12; x++) if (Math.hypot(x - 7.5, y - 7.5) < 4) c.dot(x, y, (x + y) % 3 ? pal[3] : '#9aea4a'); } break;
      case D.pistonSide: stonebg(); c.rect(0, 0, 16, 4, pal[2]); c.rect(0, 3, 16, 1, pal[3]); c.rect(6, 4, 4, 12, '#8a8c94'); c.rect(7, 4, 1, 12, '#c0c2ca'); break;
      case D.pistonBack: stonebg(); c.frame(2, 2, 12, 12, pal[2], pal[0]); c.rect(6, 6, 4, 4, pal[3]); break;
      case D.dispenser: stonebg(); c.frame(0, 0, 16, 16, pal[2], pal[0]); c.rect(5, 5, 6, 6, pal[3]); c.rect(4, 6, 8, 4, pal[3]); c.rect(6, 4, 4, 8, pal[3]); break;
      case D.hopper: c.fill(pal[1]); c.frame(0, 0, 16, 16, pal[2], pal[0]); c.rect(3, 3, 10, 10, pal[3]); c.frame(3, 3, 10, 10, pal[0], pal[2]); break;
      case D.noteblock: wood(); c.frame(0, 0, 16, 16, pal[0], pal[0]); c.frame(1, 1, 14, 14, pal[2], pal[1]); [[10, 3], [10, 4], [10, 5], [10, 6], [10, 7], [10, 8], [10, 9], [11, 4], [12, 5], [9, 9], [8, 9], [7, 10], [8, 11], [9, 10], [8, 10]].forEach(([x, y]) => c.dot(x, y, pal[3])); break;
      case D.daylight: c.fill(pal[1]); c.rect(2, 2, 12, 12, pal[2]); for (let y = 2; y < 14; y += 4) c.rect(2, y, 12, 1, pal[1]); c.rect(8, 2, 1, 12, pal[1]); c.line(3, 6, 6, 3, pal[3]); break;
      case D.kegSide: for (let x = 0; x < N; x++) c.rect(x, 0, 1, 16, x % 4 === 3 ? pal[0] : x % 4 === 0 ? pal[2] : pal[1]); c.rect(0, 5, 16, 6, pal[3]); c.rect(0, 1, 16, 1, '#3a3a40'); c.rect(0, 14, 16, 1, '#3a3a40'); for (const [x, y] of [[7, 6], [8, 6], [7, 7], [8, 7], [7, 8], [8, 8], [7, 10], [8, 10]]) c.dot(x, y, '#2a1208'); break;
      case D.kegTop: wood(); c.frame(0, 0, 16, 16, '#3a3a40', '#222228'); c.rect(6, 6, 4, 4, pal[3]); c.line(8, 7, 12, 3, '#d8c8a0'); c.dot(12, 3, '#ff9a24'); break;
      case D.spawner: for (let i = 3; i < c.px.length; i += 4) c.px[i] = 0; for (let x = 0; x < N; x += 5) { c.rect(x, 0, 1, 16, pal[2]); c.rect(0, x, 16, 1, pal[1]); } c.frame(0, 0, 16, 16, pal[2], pal[0]); [[7, 7], [8, 7], [7, 8], [8, 8], [3, 3], [12, 12]].forEach(([x, y]) => c.dot(x, y, pal[3])); break;
      case D.tablet: c.fill(pal[1]); c.clumps(12, pal[0], 3); c.clumps(8, pal[2], 3); c.frame(1, 1, 14, 14, pal[2], pal[0]); for (let row = 0; row < 3; row++) for (let k = 0; k < 4; k++) { const x = 3 + k * 3, y = 3 + row * 4; for (let n = 0; n < 4; n++) c.dot(x + r.int(2), y + r.int(3), pal[3]); } break;
      case D.socket: case D.relic1: case D.relic2: case D.relic3: voronoi(c, 6, [pal[0], pal[1], pal[2]], pal[0]); c.frame(0, 0, 16, 16, pal[2], pal[0]); for (let y = 3; y < 13; y++) for (let x = 3; x < 13; x++) { const d = Math.hypot(x - 7.5, y - 7.5); if (d < 4.8) c.dot(x, y, d > 3.4 ? pal[0] : id === D.socket ? '#14141c' : d < 1.6 ? '#ffffff' : pal[3]); } break;
      case D.lantern: c.fill(pal[2]); c.rect(0, 0, 16, 3, pal[1]); c.rect(0, 13, 16, 3, pal[1]); c.rect(0, 0, 3, 16, pal[0]); c.rect(13, 0, 3, 16, pal[0]); c.rect(6, 5, 4, 6, pal[3]); c.rect(7, 3, 2, 10, pal[3]); break;
      case D.prismLantern: { const cs = ['#ff7a9a', '#ffc04a', '#f2f06a', '#6af08a', '#5ad0ff', '#a87aff']; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) c.set(x, y, cs[((x + y) >> 2) % 6]); c.rect(5, 5, 6, 6, '#ffffff'); c.frame(0, 0, 16, 16, '#e8f4ff', '#8aa8c8'); break; }
      case D.keystone: c.fill(pal[1]); voronoi(c, 8, [pal[0], pal[1], pal[2]], pal[0]); for (let y = 2; y < 14; y++) for (let x = 2; x < 14; x++) { const d = Math.abs(x - 7.5) + Math.abs(y - 7.5); if (d < 6) c.dot(x, y, d < 2 ? '#ffffff' : d < 4 ? pal[3] : pal[2]); } break;
      case D.tidelamp: for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) c.set(x, y, (x % 5 === 0 || y % 5 === 0) ? pal[0] : ((x + y) % 7 < 3 ? pal[2] : pal[3])); break;
      case D.pumpkinSide: case D.jackLit: case D.pumpkinTop: {
        for (let x = 0; x < N; x++) c.rect(x, 0, 1, 16, x % 4 === 0 ? pal[0] : x % 4 === 2 ? pal[2] : pal[1]);
        if (id === D.pumpkinTop) { for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const d = Math.hypot(x - 7.5, y - 7.5); if (d < 2.4) c.set(x, y, pal[3]); else if ((x * 3 + y * 5) % 13 === 0) c.set(x, y, pal[2]); } }
        if (id === D.jackLit) { const eye = (x, y) => { c.rect(x, y + 1, 3, 2, pal[2]); c.dot(x + 1, y, pal[2]); c.rect(x + 1, y + 1, 1, 2, pal[3]); }; eye(3, 3); eye(10, 3); c.rect(4, 9, 8, 3, pal[2]); c.rect(5, 10, 6, 1, pal[3]); c.dot(6, 9, pal[1]); c.dot(9, 11, pal[1]); }
        break;
      }
      case D.melonSide: for (let x = 0; x < N; x++) c.rect(x, 0, 1, 16, x % 5 < 2 ? pal[0] : x % 5 === 3 ? pal[2] : pal[1]); c.clumps(12, pal[3], 2); break;
      case D.haySide: for (let x = 0; x < N; x++) c.rect(x, 0, 1, 16, r.pick([pal[0], pal[1], pal[1], pal[2]])); c.streaks(8, pal[2], 3); c.rect(0, 3, 16, 2, pal[3]); c.rect(0, 11, 16, 2, pal[3]); break;
      case D.hayTop: c.fill(pal[1]); for (let k = 7; k > 0; k -= 2) c.frame(8 - k, 8 - k, k * 2, k * 2, pal[2], pal[0]); c.clumps(12, pal[3], 2); break;
      case D.door: case D.doorTop: wood(); c.frame(0, 0, 16, 16, pal[2], pal[0]); for (const x of [5, 10]) c.rect(x, 1, 1, 14, pal[0]); c.rect(1, id === D.door ? 12 : 2, 14, 2, pal[3]); if (id === D.door) c.rect(12, 1, 2, 3, '#d8b040'); else { for (let y = 5; y < 11; y++) for (let x = 3; x < 13; x++) if (x !== 7 && x !== 8 && y !== 7) c.dot(x, y, pal[0], 0); } break;
      case D.trapdoor: wood(); c.frame(0, 0, 16, 16, pal[2], pal[0]); c.frame(1, 1, 14, 14, pal[1], pal[0]); for (const [x, y] of [[3, 3], [9, 3], [3, 9], [9, 9]]) c.rect(x, y, 4, 4, pal[0], 0); break;
      case D.bedTop: c.fill(pal[1]); c.streaks(8, pal[2], 4); c.streaks(5, pal[0], 4); c.frame(0, 0, 16, 16, pal[2], pal[0]); c.rect(0, 12, 16, 2, pal[3]); break;
      case D.bedHead: c.fill(pal[1]); c.frame(0, 0, 16, 16, pal[2], pal[0]); c.rect(2, 1, 12, 7, pal[3]); c.frame(2, 1, 12, 7, '#ffffff', '#c8c0b0'); c.rect(0, 10, 16, 1, pal[2]); break;
      case D.bedSide: wood(); c.rect(0, 0, 16, 7, pal[2]); c.rect(0, 6, 16, 1, pal[3]); c.rect(0, 0, 16, 1, PH.shade(pal[2], 0.2)); break;
      case D.sign: wood(); c.frame(0, 0, 16, 16, pal[2], pal[0]); for (let y = 4; y < 13; y += 3) c.rect(3, y, 10, 1, pal[0]); break;
      case D.hearth: c.fill(pal[1]); for (let x = 0; x < N; x += 3) c.rect(x, 0, 1, 16, pal[0]); c.clumps(10, pal[2], 3); c.clumps(5, pal[3], 2); break;
      case D.bell: c.fill(pal[1]); c.rect(3, 0, 3, 16, pal[2]); c.rect(4, 0, 1, 16, pal[3]); c.rect(12, 0, 4, 16, pal[0]); c.rect(0, 12, 16, 2, pal[0]); break;
      case D.cactusSide: c.fill(pal[1]); for (let x = 1; x < N; x += 4) { c.rect(x, 0, 1, 16, pal[0]); c.rect(x + 1, 0, 1, 16, pal[2]); for (let y = 1 + (x % 3); y < N; y += 4) c.dot(x, y, pal[3]); } break;
      case D.cactusTop: c.fill(pal[1]); c.frame(1, 1, 14, 14, pal[0], pal[0]); c.rect(4, 4, 8, 8, pal[2]); c.clumps(6, pal[3], 2); break;
      case D.farmland: case D.farmwet: paintDirt(c, pal); for (let y = 2; y < N; y += 4) { c.rect(0, y, 16, 1, pal[0]); c.rect(0, y + 1, 16, 1, pal[3]); } break;
      case D.path: paintDirt(c, pal); c.clumps(6, pal[3], 3); break;
      case D.nest: voronoi(c, 8, [pal[0], pal[1], pal[2]], pal[0]); c.streaks(5, pal[3], 4); break;
      case D.spire: voronoi(c, 6, [pal[0], pal[1], pal[2]], pal[0]); c.frame(2, 2, 12, 12, pal[2], pal[0]); for (let y = 4; y < 12; y++) for (let x = 4; x < 12; x++) if (Math.abs(x - 7.5) + Math.abs(y - 7.5) < 4.5) c.dot(x, y, s.p[1] ? ((x + y) % 2 ? '#ffffff' : pal[2]) : pal[3]); break;
      case D.gate: voronoi(c, 7, [pal[0], pal[1], pal[2]], pal[0]); for (let k = 0; k < 8; k++) { c.dot(8, 4 + k, pal[3]); } c.dot(6, 6, pal[3]); c.dot(10, 8, pal[3]); c.dot(7, 7, pal[3]); c.dot(9, 7, pal[3]); break;
      case D.whitewash: c.fill(pal[1]); c.clumps(8, pal[2], 3); break;
      case D.rope: if (s.p[1] === 1) { for (let i = 3; i < c.px.length; i += 4) c.px[i] = 0; c.frame(0, 0, 16, 16, pal[2], pal[0]); c.frame(1, 1, 14, 14, pal[1], pal[1]); c.line(1, 1, 14, 14, pal[1]); c.line(14, 1, 1, 14, pal[1]); } else { c.fill(pal[1]); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const k = (x + y * 2) % 8; c.set(x, y, y % 4 === 3 ? pal[0] : k < 3 ? pal[2] : pal[1]); } } break;
      case D.bonepile: c.fill(pal[1]); for (let y = 1; y < N; y += 5) { c.rect(1, y, 14, 2, pal[2]); c.rect(0, y - 1, 2, 4, pal[2]); c.rect(14, y - 1, 2, 4, pal[2]); c.rect(1, y + 2, 14, 1, pal[3]); } break;
      case D.honeycomb: c.fill(pal[2]); for (let y = 0; y < N; y += 4) for (let x = (y / 4 % 2) * 3; x < N; x += 6) { c.set(x, y + 1, pal[0]); c.set(x, y + 2, pal[0]); c.set(x + 1, y, pal[0]); c.set(x + 2, y, pal[0]); c.set(x + 3, y + 1, pal[0]); c.set(x + 3, y + 2, pal[0]); c.set(x + 1, y + 3, pal[1]); c.set(x + 2, y + 3, pal[1]); c.set(x + 1, y + 1, pal[3]); } break;
      case D.hive: wood(); c.rect(0, 5, 16, 1, pal[0]); c.rect(0, 10, 16, 1, pal[0]); c.rect(5, 12, 6, 2, pal[3]); break;
      case D.relayTop: case D.relayTopOn: c.fill(pal[1]); c.frame(0, 0, 16, 16, pal[2], pal[0]); c.rect(7, 2, 2, 12, pal[2]); c.line(5, 5, 7, 2, pal[3]); c.line(10, 5, 8, 2, pal[3]); c.rect(6, 12, 4, 2, pal[3]); break;
      default: stonebg();
    }
  }

  function paint(s) {
    const c = Canvas(PH.hashStr(s.name));
    const pal = s.pal, r = c.r, p = s.p;
    switch (s.fam) {
      case F.speckle: c.fill(pal[1]); c.clumps(8 + p[0] * 2, pal[2], 3); c.clumps(6 + p[0] * 2, pal[0], 2); c.clumps(p[1] > 0.3 ? 9 : 3, pal[3], 2); if (p[2]) { for (let k = 0; k < 3; k++) { let x = r.int(N), y = r.int(N); for (let i = 0; i < 9; i++) { c.set(x, y, pal[0]); x += 1; if (r() < 0.5) y += r() < 0.5 ? 1 : -1; } } } break;
      case F.strata: if (s.name === 'stone') paintStone(c, pal); else { c.fill(pal[1]); for (let y = 0; y < N; y++) { const band = (y + (p[2] ? 0 : r.int(2))) % 5; if (band === 0) for (let x = 0; x < N; x++) if (r() < 0.75) c.set(x, y, pal[0]); if (band === 2) for (let x = 0; x < N; x++) if (r() < 0.6) c.set(x, y, pal[2]); } c.streaks(6, pal[3], 3); c.clumps(5, pal[0], 2); if (p[2]) c.rect(0, 0, 16, 2, pal[2]); } break;
      case F.cobble: voronoi(c, s.name === 'gravel' ? 25 : 9, [pal[0], pal[1], pal[2]], pal[0]); if (s.name === 'gravel') c.clumps(8, pal[3], 2); if (p[1] === 1) { c.clumps(11, pal[3], 5); c.clumps(5, PH.shade(pal[3], 0.2), 2); } if (s.name === 'magma') { for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = (y * N + x) * 4; if (c.px[i] === rgb(pal[0])[0] && c.px[i + 1] === rgb(pal[0])[1]) c.set(x, y, r() < 0.5 ? pal[0] : pal[3]); } } break;
      case F.bricks: {
        const rows = p[0] || 2, cols = p[1] || 2, bh = N / rows, bw = N / cols;
        for (let y = 0; y < N; y++) { const row = Math.floor(y / bh), offx = (row % 2) * Math.floor(bw / 2);
          for (let x = 0; x < N; x++) { const lx = (((x + offx) % bw) + bw) % bw, ly = y % bh; let col = pal[2 - ((row + Math.floor((x + offx) / bw)) % 3 === 0 ? 1 : 0)];
            if (ly < 1 || lx < 1) col = PH.shade(col, 0.12); if (Math.floor(ly) >= Math.floor(bh) - 1 || Math.floor(lx) >= Math.floor(bw) - 1) col = pal[0]; c.set(x, y, col); } }
        c.clumps(6, pal[1], 2); if (p[2]) { c.clumps(7, '#5a7a30', 4); c.clumps(4, '#769a40', 2); }
        if (p[3]) { for (let k = 0; k < 3; k++) { let x = r.int(N), y = r.int(8); for (let i = 0; i < 7; i++) { c.set(x, y, pal[0]); y++; x += r.int(3) - 1; } } }
        break;
      }
      case F.planks: {
        for (let b = 0; b < 4; b++) {
          const y0 = b * 4, base = b % 2 ? pal[2] : PH.mixHex(pal[2], pal[1], 0.55);
          c.rect(0, y0, 16, 4, base);
          for (let k = 0; k < 3; k++) { const x = r.int(N), y = y0 + r.int(3), n = 3 + r.int(5); for (let i = 0; i < n; i++) c.set(x + i, y, k === 0 ? pal[3] : pal[1]); }
          c.rect(0, y0 + 3, 16, 1, pal[0]);
          const joint = (b * 7 + 3 + r.int(3)) % 16; c.rect(joint, y0, 1, 3, pal[0]); c.set(joint + 2, y0 + 1, pal[0]); c.set(joint - 2, y0 + 1, pal[0]); c.set(joint + 1, y0, pal[3]);
        }
        break;
      }
      case F.bark: {
        if (p[0] === 1) { c.fill(pal[2]); c.streaks(10, pal[3], 3); c.streaks(6, pal[1], 3); for (let k = 0; k < 9; k++) { const x = r.int(N), y = r.int(N), n = 2 + r.int(4); for (let i = 0; i < n; i++) c.set(x + i, y, '#2c2a26'); if (r() < 0.5) c.set(x + 1, y + 1, '#4a463e'); } }
        else { let tone = 1; for (let x = 0; x < N; x++) { tone = x % 4 === 0 ? 0 : 1 + r.int(2); for (let y = 0; y < N; y++) c.set(x, y, pal[tone]); }
          for (let k = 0; k < 14; k++) { const x = r.int(N), y = r.int(N), n = 2 + r.int(5); for (let i = 0; i < n; i++) c.set(x, y + i, pal[r() < 0.5 ? 0 : 2]); }
          c.clumps(5, pal[3], 2); if (p[0] === 4) c.clumps(8, pal[3], 3); if (p[0] === 3) c.clumps(14, pal[3], 2); }
        break;
      }
      case F.rings: { for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const dx = Math.abs(x - 7.5), dy = Math.abs(y - 7.5), d = Math.max(dx, dy) + Math.min(dx, dy) * 0.25; let col = (Math.floor(d) % 2) ? pal[1] : pal[2]; if (d < 1.2) col = pal[0]; if (Math.max(dx, dy) >= 7) col = pal[3]; else if (Math.max(dx, dy) >= 6) col = pal[2]; if (r() < 0.05 && d < 6) col = pal[0]; c.set(x, y, col); } break; }
      case F.leaves: paintLeaves(c, pal, p[0]); break;
      case F.dirt: paintDirt(c, pal); if (p[0] === 1) c.clumps(10, pal[3], 2); if (p[0] === 2) c.streaks(7, pal[2], 4); break;
      case F.sand: c.fill(pal[2]); c.clumps(18, pal[1], 2); c.clumps(14, pal[3], 2); c.clumps(5, pal[0], 1); if (s.name === 'ash') c.clumps(8, pal[0], 2); break;
      case F.grasstop: c.fill(pal[1]); for (let k = 0; k < 34; k++) { const x = r.int(N), y = r.int(N), col = r.pick([pal[0], pal[2], pal[2], pal[3]]); c.set(x, y, col); if (r() < 0.7) c.set(x, y + 1, col === pal[3] ? pal[2] : col); } break;
      case F.grassside: {
        paintDirt(c, [pal[0], pal[1], PH.shade(pal[1], 0.1), PH.shade(pal[1], 0.2)]);
        // dirt keeps alpha 0 (untinted); the overhanging grass keeps alpha 255 (tinted)
        for (let i = 3; i < c.px.length; i += 4) c.px[i] = p[0] === 1 ? 0 : 255;
        for (let x = 0; x < N; x++) { const d = 2 + ((x * 7 + 3) % 5 === 0 ? 2 : 0) + r.int(2); for (let y = 0; y < d; y++) c.set(x, y, y === d - 1 ? pal[2] : r() < 0.35 ? pal[3] : r() < 0.3 ? pal[2] : PH.mixHex(pal[2], pal[3], 0.5), 255); }
        break;
      }
      case F.ore: {
        const base = [pal[0], pal[1], PH.shade(pal[1], 0.1), PH.shade(pal[1], 0.16)];
        paintStone(c, base);
        const spots = [[3, 3], [10, 2], [6, 8], [12, 9], [2, 12], [9, 13]];
        const shapes = [[[0, 0], [1, 0], [0, 1], [1, 1], [2, 1]], [[1, 0], [0, 1], [1, 1], [2, 1], [1, 2]], [[0, 2], [1, 1], [2, 0], [1, 2], [2, 1]], [[1, 0], [0, 1], [1, 1], [2, 1], [1, 2], [1, 3]], [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1], [1, 2]]];
        spots.forEach(([sx, sy], k) => {
          if (k === 5 && r() < 0.5) return;
          const ox = sx + r.int(2), oy = sy + r.int(2), sh = shapes[p[0]];
          for (const [dx, dy] of sh) for (const [ex, ey] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (!sh.some(([a, b]) => a === dx + ex && b === dy + ey)) c.set(ox + dx + ex, oy + dy + ey, ex < 0 || ey < 0 ? PH.shade(pal[0], -0.25) : PH.shade(pal[0], -0.42));
          sh.forEach(([dx, dy], i) => c.set(ox + dx, oy + dy, i === 0 ? pal[3] : i === 1 ? PH.mixHex(pal[2], pal[3], 0.5) : pal[2]));
        });
        break;
      }
      case F.crystal: { for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const a = (x + y) % 8, b = (x - y + 32) % 6; c.set(x, y, a === 0 ? pal[3] : b === 0 ? pal[0] : ((x + y) / 8 | 0) % 2 === ((x - y + 32) / 6 | 0) % 2 ? pal[1] : pal[2]); } c.clumps(4, pal[3], 2); break; }
      case F.fabric: for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const w = ((x >> 1) + (y >> 1)) % 2; c.set(x, y, w ? ((y % 2) ? pal[1] : pal[2]) : ((x % 2) ? pal[1] : PH.mixHex(pal[1], pal[2], 0.5))); if (r() < 0.04) c.set(x, y, pal[0]); } break;
      case F.metal: c.fill(pal[1]); c.streaks(10, pal[2], 8); c.frame(0, 0, 16, 16, pal[3], pal[0]); c.frame(1, 1, 14, 14, pal[2], pal[1]); for (const [x, y] of [[3, 3], [12, 3], [3, 12], [12, 12]]) { c.dot(x, y, pal[3]); c.dot(x + 1, y + 1, pal[0]); } if (p[0] === 1) c.line(4, 11, 11, 4, '#ffffff'); if (p[0] === 2) { c.line(4, 5, 7, 8, '#ff8a2a'); c.line(7, 8, 6, 11, '#ff8a2a'); c.line(7, 8, 11, 9, '#ffb04a'); } break;
      case F.water: c.fill(pal[1], 178); for (let k = 0; k < 15; k++) { const x = r.int(N), y = r.int(N), n = 3 + r.int(4); for (let i = 0; i < n; i++) c.set(x + i, y, k < 6 ? pal[2] : k < 12 ? pal[0] : PH.mixHex(pal[2], pal[3], 0.5), k < 12 ? 178 : 205); } break;
      case F.lava: voronoi(c, 7, [pal[1], pal[1], pal[2]], pal[3]); c.clumps(8, pal[0], 4); c.clumps(7, pal[3], 2); break;
      case F.tiles: { const nx = p[0] || 1, ny = p[1] || 1, tw = N / nx, th = N / ny; paintStone(c, pal, 0.4); for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { c.frame(i * tw, j * th, tw, th, pal[2], pal[0]); c.frame(i * tw + 2, j * th + 2, tw - 4, th - 4, pal[0], pal[2]); } if (p[2]) for (let k = 0; k < 4; k++) c.dot(7 + (k % 2), 7 + (k >> 1), pal[3]); break; }
      case F.snow: c.fill(pal[2]); c.clumps(12, pal[3], 3); c.clumps(9, pal[1], 2); break;
      case F.ice: { const a = p[0] === 0 ? 168 : 255; c.fill(pal[1], a); c.streaks(8, pal[2], 6); for (let k = 0; k < 4; k++) { let x = r.int(N), y = r.int(N); for (let i = 0; i < 6; i++) { c.set(x, y, pal[3], Math.min(255, a + 40)); x++; y -= r() < 0.7 ? 1 : 0; } } c.clumps(4, pal[0], 3); break; }
      case F.plant: paintPlant(c, s); break;
      case F.device: paintDevice(c, s); break;
      case F.thatch: c.fill(pal[1]); for (let k = 0; k < 46; k++) { let x = r.int(N), y = r.int(N); const col = r.pick([pal[0], pal[2], pal[2], pal[3]]), n = 3 + r.int(4); for (let i = 0; i < n; i++) { c.set(x, y + i, col); if (i === 2 && r() < 0.5) x++; } } for (const y of [7, 15]) for (let x = 0; x < N; x++) if (r() < 0.7) c.set(x, y, pal[0]); break;
      case F.plaster: c.fill(pal[1]); c.clumps(9, pal[2], 4); c.clumps(5, pal[0], 2); if (s.name === 'adobe') { c.streaks(3, pal[0], 5); c.clumps(3, pal[3], 2); } break;
      case F.coral: voronoi(c, 12, [pal[0], pal[1], pal[2]], pal[0]); for (let k = 0; k < 12; k++) { const x = r.int(N), y = r.int(N); c.set(x, y, pal[3]); c.set(x + 1, y + 1, pal[0]); } break;
      case F.capskin: c.fill(pal[1]); c.clumps(10, pal[2], 4); c.clumps(8, pal[0], 3); if (p[0] > 0) for (const [x, y] of [[2, 2], [10, 4], [5, 10], [13, 12]]) { c.rect(x, y, 2, 2, pal[3]); c.set(x - 1, y, pal[3]); c.set(x + 2, y + 1, pal[3]); } break;
      case F.portal: for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const a = Math.sin((x + y * 0.5) * 0.8) + Math.sin((y - x * 0.4) * 1.1); c.set(x, y, a > 0.9 ? pal[3] : a > 0.1 ? pal[2] : a > -0.8 ? pal[1] : pal[0], 190); } break;
      case F.pale: paintStone(c, [pal[0], pal[1], pal[2], pal[2]], 0.6); for (let k = 0; k < 2; k++) { let x = r.int(N), y = r.int(N); for (let i = 0; i < 8; i++) { c.set(x, y, pal[3]); x++; y += r.int(3) - 1; } } break;
      case F.glass: { const stained = p[0] === 1; c.fill(pal[1], stained ? 128 : 0); if (!stained) { c.frame(0, 0, 16, 16, pal[2], pal[1]); } else c.frame(0, 0, 16, 16, pal[2], pal[0]); for (const [x, y] of [[3, 5], [4, 4], [5, 3], [3, 8], [5, 6], [6, 5], [10, 12], [11, 11], [12, 10]]) c.set(x, y, pal[3], stained ? 190 : 255); if (stained) for (let i = 0; i < 16; i++) { c.set(i, 0, pal[0], 230); c.set(0, i, pal[0], 230); } break; }
      case F.moss: c.fill(pal[1]); c.clumps(20, pal[2], 3); c.clumps(16, pal[0], 3); c.clumps(9, pal[3], 2); break;
      case F.columns: { for (let x = 0; x < N; x++) { const k = x % 5; c.rect(x, 0, 1, 16, k === 0 ? pal[0] : k === 1 ? pal[3] : k === 4 ? pal[1] : pal[2]); } c.streaks(5, pal[0], 4); for (let x = 0; x < N; x += 5) c.rect(x, (x * 7) % 16, 5, 1, pal[0]); break; }
      default: c.fill(pal[1]);
    }
    return c.px;
  }

  // build all specs at 16px, with alpha-coverage-preserving mip levels for cutout layers
  function build() {
    const n = PH.SPECS.length, data = new Uint8Array(N * N * 4 * n), mips = [data];
    for (let i = 0; i < n; i++) data.set(paint(PH.SPECS[i]), i * N * N * 4);
    let size = N, prev = data;
    while (size > 1) {
      const half = size >> 1, next = new Uint8Array(half * half * 4 * n);
      for (let l = 0; l < n; l++) {
        const cut = PH.SPECS[l].cut;
        for (let y = 0; y < half; y++) for (let x = 0; x < half; x++) {
          let r = 0, g = 0, b = 0, a = 0, w = 0, amax = 0;
          for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++) {
            const s = (l * size * size + (y * 2 + dy) * size + x * 2 + dx) * 4, al = prev[s + 3], wt = cut ? al / 255 : 1;
            r += prev[s] * wt; g += prev[s + 1] * wt; b += prev[s + 2] * wt; a += al; w += wt; amax = Math.max(amax, al);
          }
          const d = (l * half * half + y * half + x) * 4;
          if (w > 0) { next[d] = r / w; next[d + 1] = g / w; next[d + 2] = b / w; }
          next[d + 3] = cut ? (a / 4 > 96 ? Math.max(a / 4, 210) : a / 4) : a / 4;
        }
      }
      mips.push(next); prev = next; size = half;
    }
    return { size: N, layers: n, mips, data };
  }
  let cached = null;
  return { get: () => cached || (cached = build()), paint };
})();

// wraps raw RGBA data (with explicit mip chain) into a texture array
function makeArrayTexture(set, opts = {}) {
  const tex = new THREE.DataArrayTexture(set.mips[0], set.size, set.size, set.layers);
  tex.format = THREE.RGBAFormat; tex.type = THREE.UnsignedByteType;
  tex.magFilter = opts.mag || THREE.NearestFilter;
  tex.minFilter = opts.min || THREE.NearestMipmapLinearFilter;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.generateMipmaps = true; tex.needsUpdate = true; tex.unpackAlignment = 1;
  GFX.r.initTexture(tex);
  // replace the driver's box-filtered mips with ours, which keep cutout coverage
  const gl = GFX.gl, handle = GFX.r.properties.get(tex).__webglTexture;
  if (handle && set.mips.length > 1) {
    GFX.r.state.bindTexture(gl.TEXTURE_2D_ARRAY, handle);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    let s = set.size >> 1;
    for (let level = 1; level < set.mips.length; level++, s >>= 1) gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, level, 0, 0, 0, s, s, set.layers, gl.RGBA, gl.UNSIGNED_BYTE, set.mips[level]);
    GFX.r.state.unbindTexture();
  }
  return tex;
}
