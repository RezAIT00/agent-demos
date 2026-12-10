// ───────────────────────── procedural textures ─────────────────────────
const ATLAS_N = 6, ATLAS_TILE = 340, ATLAS_SIZE = ATLAS_N * ATLAS_TILE;
const T_MAPLE = 0, T_BROAD = 1, T_PALM = 2, T_FERN = 3, T_GRASS = 4, T_WHEAT = 5, T_SUNHEAD = 6, T_SUNLEAF = 7,
  T_LAVENDER = 8, T_WISTERIA = 9, T_JACARANDA = 10, T_JUNIPER = 11, T_BLOSSOM = 12, T_POPPY = 13, T_VINE = 14,
  T_PUFF = 15, T_OLIVE = 16, T_BANANA = 17, T_CORAL = 18, T_SHRUB = 19, T_BEE = 20, T_STRAW = 21, T_LAVFAR = 22,
  T_CROWNFAR = 23, T_SUNFAR = 24;

function atlasRect(t) {
  const col = t % ATLAS_N, row = Math.floor(t / ATLAS_N), s = 1 / ATLAS_N, e = 1.5 / ATLAS_SIZE;
  return [col * s + e, (row + 1) * s - e, (col + 1) * s - e, row * s + e];
}

function drawAtlas() {
  const cv = document.createElement('canvas');
  cv.width = cv.height = ATLAS_SIZE;
  const g = cv.getContext('2d', { willReadFrequently: true });
  const S = ATLAS_TILE;
  const r = rng(77);
  const tile = (t, fn) => {
    g.save();
    g.translate((t % ATLAS_N) * S, Math.floor(t / ATLAS_N) * S);
    g.beginPath(); g.rect(2, 2, S - 4, S - 4); g.clip();
    fn();
    g.restore();
  };
  const gray = (v, a = 1) => `rgba(${v | 0},${v | 0},${v | 0},${a})`;
  const rgb = (a, b, c) => `rgb(${a | 0},${b | 0},${c | 0})`;

  // a single leaf shape pointing up, from (0,0) to (0,-len)
  const leaf = (x, y, ang, len, wid, fill, vein, shape = 'oval') => {
    g.save(); g.translate(x, y); g.rotate(ang);
    g.beginPath();
    if (shape === 'maple') {
      const pts = [[0, 0], [0.1, -0.16], [0.48, -0.1], [0.4, -0.27], [0.62, -0.42], [0.45, -0.46], [0.52, -0.66], [0.27, -0.58], [0.2, -0.65], [0.22, -0.84], [0.08, -0.76], [0, -1.0]];
      g.moveTo(0, 0);
      for (const [px, py] of pts) g.lineTo(px * wid * 1.6, py * len);
      for (let i = pts.length - 1; i >= 0; i--) g.lineTo(-pts[i][0] * wid * 1.6, pts[i][1] * len);
    } else {
      g.moveTo(0, 0);
      g.bezierCurveTo(wid, -len * 0.22, wid * 0.9, -len * 0.72, 0, -len);
      g.bezierCurveTo(-wid * 0.9, -len * 0.72, -wid, -len * 0.22, 0, 0);
    }
    g.closePath();
    g.fillStyle = fill; g.fill();
    g.save(); g.clip();
    const gr = g.createLinearGradient(-wid, 0, wid, 0);
    gr.addColorStop(0, 'rgba(0,0,0,0.22)'); gr.addColorStop(0.5, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(255,255,255,0.16)');
    g.fillStyle = gr; g.fillRect(-wid * 2, -len, wid * 4, len);
    g.restore();
    if (vein) {
      g.strokeStyle = vein; g.lineWidth = Math.max(1, len * 0.022);
      g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(wid * 0.08, -len * 0.5, 0, -len * 0.92); g.stroke();
      g.lineWidth = Math.max(0.6, len * 0.011);
      for (let k = 0.2; k < 0.75; k += 0.17) {
        for (const s of [-1, 1]) {
          g.beginPath(); g.moveTo(0, -len * k); g.quadraticCurveTo(s * wid * 0.35, -len * (k + 0.1), s * wid * 0.62, -len * (k + 0.2)); g.stroke();
        }
      }
    }
    g.restore();
  };
  const cluster = (n, len, wid, shape, lumLo, lumHi, rad = 0.4) => {
    for (let i = 0; i < n; i++) {
      const a = r() * TAU, d = Math.sqrt(r()) * S * rad;
      const x = S / 2 + Math.cos(a) * d, y = S / 2 + Math.sin(a) * d;
      const ang = Math.atan2(y - S / 2, x - S / 2) + Math.PI / 2 + r.range(-0.9, 0.9);
      const L = len * r.range(0.75, 1.15);
      const l = lerp(lumLo, lumHi, i / n) * r.range(0.9, 1.08);
      const bx = x - Math.sin(ang) * L * 0.45, by = y + Math.cos(ang) * L * 0.45;
      leaf(bx, by, ang, L, L * wid, gray(l), gray(l * 0.72, 0.9), shape);
    }
  };

  tile(T_MAPLE, () => cluster(60, S * 0.2, 0.42, 'maple', 150, 255, 0.36));
  tile(T_BROAD, () => cluster(75, S * 0.2, 0.3, 'oval', 130, 255, 0.37));
  tile(T_SHRUB, () => cluster(130, S * 0.11, 0.34, 'oval', 125, 250, 0.40));
  tile(T_OLIVE, () => cluster(170, S * 0.13, 0.13, 'oval', 140, 255, 0.39));

  tile(T_PALM, () => {
    g.strokeStyle = gray(190); g.lineWidth = 7;
    g.beginPath(); g.moveTo(S / 2, S - 4); g.quadraticCurveTo(S / 2 + 10, S * 0.45, S / 2, 6); g.stroke();
    for (let k = 0; k < 36; k++) {
      const f = k / 36, y = S - 10 - f * (S - 22), x = S / 2 + Math.sin(f * 3.14) * 5;
      const L = S * 0.46 * Math.sin(Math.PI * (0.12 + f * 0.85)) + 12;
      for (const s of [-1, 1]) leaf(x, y, s * (1.1 - f * 0.55) + r.range(-0.05, 0.05), L, L * 0.07, gray(r.range(165, 255)), gray(140, 0.7));
    }
  });
  tile(T_FERN, () => {
    g.strokeStyle = gray(170); g.lineWidth = 5;
    g.beginPath(); g.moveTo(S / 2, S - 4); g.lineTo(S / 2, 10); g.stroke();
    for (let k = 0; k < 22; k++) {
      const f = k / 22, y = S - 16 - f * (S - 34);
      const L = S * 0.42 * (1 - f * 0.85) + 8;
      for (const s of [-1, 1]) {
        const ang = s * 1.25;
        for (let m = 0; m < 8; m++) {
          const g2 = m / 8, px = S / 2 + Math.sin(ang) * L * g2, py = y - Math.cos(ang) * L * g2;
          for (const s2 of [-1, 1]) leaf(px, py, ang + s2 * 0.95, L * 0.2 * (1 - g2 * 0.6) + 4, 4, gray(r.range(160, 250)), null);
        }
      }
    }
  });
  tile(T_GRASS, () => {
    for (let k = 0; k < 120; k++) {
      const x = S / 2 + r.gauss() * S * 0.13, h = r.range(S * 0.3, S * 0.95), bend = r.range(-60, 60), w = r.range(2.5, 7);
      const l = r.range(140, 255);
      g.fillStyle = gray(l);
      g.beginPath(); g.moveTo(x - w, S); g.quadraticCurveTo(x - w * 0.5 + bend * 0.3, S - h * 0.6, x + bend, S - h);
      g.quadraticCurveTo(x + w * 0.6 + bend * 0.3, S - h * 0.55, x + w, S); g.fill();
    }
  });
  const wheatEar = (x, top, len, l) => {
    g.fillStyle = rgb(l, l, l);
    for (let k = 0; k < 9; k++) {
      const y = top + k * len / 10;
      for (const s of [-1, 1]) {
        leaf(x, y + len * 0.09, s * 0.42, len * 0.2, len * 0.042, gray(l * r.range(0.85, 1.05)), null);
        g.strokeStyle = gray(l, 0.9); g.lineWidth = 1.4;
        g.beginPath(); g.moveTo(x + s * 3, y); g.lineTo(x + s * len * 0.2, y - len * 0.3); g.stroke();
      }
    }
  };
  tile(T_WHEAT, () => {
    for (let k = 0; k < 11; k++) {
      const x = S * 0.1 + k * S * 0.08 + r.range(-12, 12), top = r.range(S * 0.08, S * 0.32), lean = r.range(-18, 18);
      g.strokeStyle = gray(200); g.lineWidth = 4.5;
      g.beginPath(); g.moveTo(x, S); g.quadraticCurveTo(x, S * 0.6, x + lean, top + S * 0.2); g.stroke();
      wheatEar(x + lean, top, S * 0.24, r.range(205, 255));
    }
  });
  tile(T_STRAW, () => {
    for (let k = 0; k < 90; k++) {
      const x = r.range(10, S - 10), h = r.range(S * 0.3, S * 0.7);
      g.strokeStyle = gray(r.range(150, 255)); g.lineWidth = r.range(3, 6);
      g.beginPath(); g.moveTo(x, S); g.lineTo(x + r.range(-25, 25), S - h); g.stroke();
    }
  });
  const sunflowerHead = (cx, cy, R) => {
    for (const [n, len, w, off, c] of [[26, 1.0, 0.15, 0, [250, 170, 10]], [24, 0.9, 0.14, 0.13, [255, 205, 18]], [18, 0.62, 0.1, 0.05, [255, 222, 50]]]) {
      for (let k = 0; k < n; k++) {
        const a = k / n * TAU + off + r.range(-0.07, 0.07);
        const L = R * len * r.range(0.9, 1.08);
        leaf(cx + Math.sin(a) * R * 0.34, cy - Math.cos(a) * R * 0.34, a, L * 0.68, L * w, rgb(c[0], c[1] * r.range(0.92, 1.05), c[2]), 'rgba(190,110,0,0.5)');
      }
    }
    const gr = g.createRadialGradient(cx, cy, 2, cx, cy, R * 0.43);
    gr.addColorStop(0, '#6b7a1c'); gr.addColorStop(0.28, '#3a2408'); gr.addColorStop(0.8, '#5a3208'); gr.addColorStop(1, '#a86a10');
    g.fillStyle = gr; g.beginPath(); g.arc(cx, cy, R * 0.42, 0, TAU); g.fill();
    for (let k = 0; k < 420; k++) {
      const rr = Math.sqrt(k / 420) * R * 0.4, a = k * 2.39996;
      g.fillStyle = k % 3 ? 'rgba(28,14,2,0.85)' : 'rgba(200,130,30,0.8)';
      g.beginPath(); g.arc(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr, R * 0.013 + 0.6, 0, TAU); g.fill();
    }
  };
  tile(T_SUNHEAD, () => sunflowerHead(S / 2, S / 2, S * 0.49));
  tile(T_SUNLEAF, () => { leaf(S / 2, S - 8, 0, S * 0.94, S * 0.5, rgb(78, 128, 34), 'rgba(170,200,90,0.9)'); });
  tile(T_SUNFAR, () => {
    for (let k = 0; k < 7; k++) {
      const x = S * (0.14 + 0.72 * ((k * 0.618) % 1)), y = S * (0.16 + 0.5 * ((k * 0.382 + 0.1) % 1));
      g.strokeStyle = rgb(70, 110, 30); g.lineWidth = 6; g.beginPath(); g.moveTo(x, S); g.lineTo(x, y); g.stroke();
      leaf(x, y + S * 0.22, -1.2, S * 0.13, S * 0.07, rgb(72, 118, 32), null);
      leaf(x, y + S * 0.3, 1.2, S * 0.13, S * 0.07, rgb(84, 134, 36), null);
      sunflowerHead(x, y, S * 0.14);
    }
  });
  const lavSpike = (x, base, h, lean) => {
    g.strokeStyle = rgb(112, 132, 88); g.lineWidth = 3;
    g.beginPath(); g.moveTo(x, base); g.quadraticCurveTo(x + lean * 0.3, base - h * 0.5, x + lean, base - h); g.stroke();
    for (let k = 0; k < 15; k++) {
      const f = k / 15, px = x + lean * (0.55 + 0.45 * f) + r.range(-3, 3), py = base - h * (0.62 + 0.38 * f);
      const tone = r();
      g.fillStyle = tone < 0.5 ? rgb(130, 80, 210) : tone < 0.8 ? rgb(168, 116, 235) : rgb(98, 56, 168);
      g.beginPath(); g.ellipse(px, py, 6 * (1 - f * 0.55) + 2, 4 * (1 - f * 0.4) + 2, r.range(-0.6, 0.6), 0, TAU); g.fill();
    }
  };
  tile(T_LAVENDER, () => {
    for (let k = 0; k < 60; k++) leaf(S / 2 + r.gauss() * 45, S - 2, r.range(-0.9, 0.9), r.range(60, 130), 6, rgb(110, 134, 96), null);
    for (let k = 0; k < 48; k++) { const x = S / 2 + r.gauss() * S * 0.12; lavSpike(x, S - 6, r.range(S * 0.55, S * 0.92), (x - S / 2) * 0.55 + r.range(-18, 18)); }
  });
  tile(T_LAVFAR, () => {
    for (let k = 0; k < 110; k++) { const x = S / 2 + r.gauss() * S * 0.17; lavSpike(x, S - 4, r.range(S * 0.4, S * 0.88), (x - S / 2) * 0.3); }
  });
  tile(T_WISTERIA, () => {
    const racemes = 5;
    for (let m = 0; m < racemes; m++) {
      const x = S * (0.12 + 0.76 * m / (racemes - 1)) + r.range(-12, 12), len = r.range(S * 0.55, S * 0.94), top = r.range(0, 26);
      for (let k = 0; k < 84; k++) {
        const f = k / 84, y = top + f * len, wid = 31 * (1 - f * 0.88) * (0.75 + 0.25 * Math.sin(f * 23 + m * 2)) + 2;
        const px = x + r.range(-wid, wid) + Math.sin(f * 5 + m) * 6;
        const pale = r() + (f - 0.5) * 0.35;
        g.fillStyle = pale < 0.35 ? rgb(255, 246, 255) : pale < 0.75 ? rgb(214, 196, 232) : rgb(150, 126, 186);
        const R = r.range(7, 12) * (1 - f * 0.55) + 2, ang = r() * 3, py = y + r.range(-4, 4);
        g.beginPath(); g.ellipse(px, py, R, R * 0.72, ang, 0, TAU); g.fill();
        g.fillStyle = rgb(120, 96, 160); g.beginPath(); g.ellipse(px, py + R * 0.3, R * 0.3, R * 0.2, ang, 0, TAU); g.fill();
      }
    }
    for (let k = 0; k < 38; k++) leaf(r.range(10, S - 10), r.range(14, 46), r.range(1.6, 4.6), r.range(22, 40), 8, rgb(122, 168, 62), null);
  });
  tile(T_JACARANDA, () => {
    for (let k = 0; k < 520; k++) {
      const a = r() * TAU, d = Math.pow(r(), 0.55) * S * 0.46;
      const x = S / 2 + Math.cos(a) * d, y = S / 2 + Math.sin(a) * d, l = r.range(150, 255);
      for (let p = 0; p < 4; p++) leaf(x, y, p / 4 * TAU + a, r.range(8, 15), 4.5, gray(l), null);
    }
  });
  tile(T_BLOSSOM, () => {
    for (let k = 0; k < 90; k++) {
      const a = r() * TAU, d = Math.pow(r(), 0.6) * S * 0.43;
      const x = S / 2 + Math.cos(a) * d, y = S / 2 + Math.sin(a) * d, R = r.range(12, 22);
      for (let p = 0; p < 5; p++) leaf(x, y, p / 5 * TAU + k, R, R * 0.55, gray(r.range(215, 255)), null);
      g.fillStyle = gray(150); g.beginPath(); g.arc(x, y, R * 0.2, 0, TAU); g.fill();
    }
  });
  tile(T_POPPY, () => {
    for (let k = 0; k < 9; k++) {
      const x = S * (0.15 + 0.7 * ((k * 0.618) % 1)), y = S * (0.12 + 0.45 * ((k * 0.382 + 0.3) % 1)), R = r.range(30, 46);
      g.strokeStyle = rgb(96, 128, 50); g.lineWidth = 4; g.beginPath(); g.moveTo(x + r.range(-20, 20), S); g.quadraticCurveTo(x, S * 0.7, x, y); g.stroke();
      for (let p = 0; p < 5; p++) leaf(x, y, p / 5 * TAU + k, R, R * 0.8, rgb(226, 30 + r() * 25, 18), 'rgba(120,0,0,0.35)');
      g.fillStyle = rgb(28, 10, 12); g.beginPath(); g.arc(x, y, R * 0.2, 0, TAU); g.fill();
    }
  });
  tile(T_JUNIPER, () => {
    for (let k = 0; k < 420; k++) {
      const a = r() * TAU, d = Math.sqrt(r()) * S * 0.4;
      const x = S / 2 + Math.cos(a) * d, y = S / 2 + Math.sin(a) * d * 1.1;
      leaf(x, y, a + Math.PI / 2 + r.range(-0.7, 0.7), r.range(14, 30), 4, gray(r.range(130, 250)), null);
    }
  });
  tile(T_VINE, () => {
    for (let m = 0; m < 9; m++) {
      let x = r.range(30, S - 30), y = 0;
      g.strokeStyle = gray(130); g.lineWidth = 3; g.beginPath(); g.moveTo(x, y);
      const pts = [];
      while (y < r.range(S * 0.55, S)) { x += r.range(-14, 14); y += 18; g.lineTo(x, y); pts.push([x, y]); }
      g.stroke();
      for (const [px, py] of pts) for (const s of [-1, 1]) if (r() < 0.8) leaf(px, py, s * r.range(1.2, 2.4), r.range(18, 34), 11, gray(r.range(150, 250)), gray(120, 0.6));
    }
  });
  tile(T_BANANA, () => {
    leaf(S / 2, S - 6, 0, S * 0.95, S * 0.34, gray(215), gray(160));
    g.strokeStyle = 'rgba(90,90,90,0.55)'; g.lineWidth = 2;
    for (let y = S * 0.1; y < S * 0.88; y += 11) for (const s of [-1, 1]) {
      g.beginPath(); g.moveTo(S / 2, y + 18); g.lineTo(S / 2 + s * S * 0.26, y - 8); g.stroke();
    }
  });
  tile(T_CORAL, () => {
    const branch = (x, y, a, len, w, depth) => {
      const x2 = x + Math.sin(a) * len, y2 = y - Math.cos(a) * len;
      g.strokeStyle = gray(150 + depth * 22); g.lineWidth = w; g.lineCap = 'round';
      g.beginPath(); g.moveTo(x, y); g.lineTo(x2, y2); g.stroke();
      if (depth < 4) for (const s of [-1, 1]) branch(x2, y2, a + s * r.range(0.25, 0.75), len * 0.76, w * 0.68, depth + 1);
    };
    for (let k = -1; k <= 1; k++) branch(S / 2 + k * 34, S - 6, k * 0.5, S * 0.22, 16, 0);
  });
  tile(T_PUFF, () => {
    for (let k = 0; k < 70; k++) {
      const x = S / 2 + r.gauss() * S * 0.12, y = S / 2 + r.gauss() * S * 0.12, R = r.range(26, 70);
      const gr = g.createRadialGradient(x, y, 0, x, y, R);
      gr.addColorStop(0, 'rgba(255,255,255,0.16)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.beginPath(); g.arc(x, y, R, 0, TAU); g.fill();
    }
  });
  tile(T_BEE, () => {
    g.fillStyle = 'rgba(230,240,255,0.55)';
    for (const s of [-1, 1]) { g.beginPath(); g.ellipse(S / 2 + s * 70, S / 2 - 55, 62, 36, s * 0.6, 0, TAU); g.fill(); }
    g.fillStyle = '#f0b000'; g.beginPath(); g.ellipse(S / 2, S / 2 + 20, 62, 100, 0, 0, TAU); g.fill();
    g.save(); g.clip(); g.fillStyle = '#1c1204'; for (let y = -20; y < 120; y += 48) g.fillRect(0, S / 2 + y, S, 22); g.restore();
    g.fillStyle = '#1c1204'; g.beginPath(); g.arc(S / 2, S / 2 - 90, 38, 0, TAU); g.fill();
  });
  tile(T_CROWNFAR, () => {
    for (let k = 0; k < 340; k++) {
      const a = r() * TAU, d = Math.pow(r(), 0.5);
      const x = S / 2 + Math.cos(a) * d * S * 0.4, y = S / 2 + Math.sin(a) * d * S * 0.4;
      const l = clamp(215 - (y - S / 2) * 0.55 + r.range(-35, 35), 90, 255);
      g.fillStyle = gray(l);
      g.beginPath(); g.arc(x, y, r.range(9, 22), 0, TAU); g.fill();
    }
  });
  return g.getImageData(0, 0, ATLAS_SIZE, ATLAS_SIZE).data;
}

// Build a mip chain that preserves each tile's alpha coverage, so distant foliage keeps its body.
function makeAtlasTexture() {
  const src = drawAtlas();
  const levels = [];
  let w = ATLAS_SIZE;
  let cur = new Uint8Array(src.buffer.slice(0));
  // bleed colour into transparent texels
  for (let ty = 0; ty < ATLAS_N; ty++) for (let tx = 0; tx < ATLAS_N; tx++) {
    let sr = 0, sg = 0, sb = 0, sa = 0;
    for (let y = ty * ATLAS_TILE; y < (ty + 1) * ATLAS_TILE; y += 2) for (let x = tx * ATLAS_TILE; x < (tx + 1) * ATLAS_TILE; x += 2) {
      const i = (y * w + x) * 4, a = cur[i + 3];
      sr += cur[i] * a; sg += cur[i + 1] * a; sb += cur[i + 2] * a; sa += a;
    }
    if (!sa) continue;
    for (let y = ty * ATLAS_TILE; y < (ty + 1) * ATLAS_TILE; y++) for (let x = tx * ATLAS_TILE; x < (tx + 1) * ATLAS_TILE; x++) {
      const i = (y * w + x) * 4;
      if (cur[i + 3] < 8) { cur[i] = sr / sa; cur[i + 1] = sg / sa; cur[i + 2] = sb / sa; }
    }
  }
  levels.push({ data: cur, width: w, height: w });
  const coverage = (d, W, x0, y0, size, scale) => {
    let c = 0;
    for (let y = y0; y < y0 + size; y++) for (let x = x0; x < x0 + size; x++) if (d[(y * W + x) * 4 + 3] * scale > 110) c++;
    return c / (size * size);
  };
  const base = [];
  for (let t = 0; t < ATLAS_N * ATLAS_N; t++) base[t] = coverage(cur, w, (t % ATLAS_N) * ATLAS_TILE, Math.floor(t / ATLAS_N) * ATLAS_TILE, ATLAS_TILE, 1);
  let prevRaw = cur;
  let level = 0;
  while (w > 1) {
    const nw = Math.max(1, w >> 1);
    const raw = new Uint8Array(nw * nw * 4);
    for (let y = 0; y < nw; y++) for (let x = 0; x < nw; x++) {
      let R = 0, G = 0, B = 0, A = 0, n = 0, r2 = 0, g2 = 0, b2 = 0;
      for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) {
        const xx = Math.min(w - 1, x * 2 + i), yy = Math.min(w - 1, y * 2 + j);
        const k = (yy * w + xx) * 4, a = prevRaw[k + 3];
        R += prevRaw[k] * a; G += prevRaw[k + 1] * a; B += prevRaw[k + 2] * a; A += a; n++;
        r2 += prevRaw[k]; g2 += prevRaw[k + 1]; b2 += prevRaw[k + 2];
      }
      const o = (y * nw + x) * 4;
      if (A > 0) { raw[o] = R / A; raw[o + 1] = G / A; raw[o + 2] = B / A; } else { raw[o] = r2 / n; raw[o + 1] = g2 / n; raw[o + 2] = b2 / n; }
      raw[o + 3] = A / n;
    }
    level++;
    const out = raw.slice();
    const ts = ATLAS_TILE / (1 << level);
    if (ts >= 8) {
      for (let t = 0; t < ATLAS_N * ATLAS_N; t++) {
        const x0 = Math.round((t % ATLAS_N) * ts), y0 = Math.round(Math.floor(t / ATLAS_N) * ts), size = Math.floor(ts);
        if (base[t] <= 0.001) continue;
        let lo = 0.5, hi = 4;
        for (let it = 0; it < 10; it++) { const m = (lo + hi) / 2; if (coverage(raw, nw, x0, y0, size, m) > base[t]) hi = m; else lo = m; }
        const sc = (lo + hi) / 2;
        for (let y = y0; y < y0 + size; y++) for (let x = x0; x < x0 + size; x++) { const k = (y * nw + x) * 4 + 3; out[k] = Math.min(255, raw[k] * sc); }
      }
    }
    levels.push({ data: out, width: nw, height: nw });
    prevRaw = raw; w = nw;
  }
  const tex = new THREE.DataTexture(levels[0].data, ATLAS_SIZE, ATLAS_SIZE, THREE.RGBAFormat, THREE.UnsignedByteType);
  tex.mipmaps = levels;
  tex.generateMipmaps = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

// Tileable 2D noise: R fbm, G fbm (other seed), B cellular distance, A fine grain.
function makeNoiseTexture() {
  const N = 512;
  const data = new Uint8Array(N * N * 4);
  const vnoise = (x, y, per, seed) => {
    const X = Math.floor(x), Y = Math.floor(y), fx = x - X, fy = y - Y;
    const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
    const h = (i, j) => hash2i((X + i) % per, (Y + j) % per, seed);
    return lerp(lerp(h(0, 0), h(1, 0), u), lerp(h(0, 1), h(1, 1), u), v);
  };
  const fbmT = (px, py, seed) => {
    let s = 0, a = 0.5, per = 8;
    for (let o = 0; o < 6; o++) { s += a * vnoise(px * per, py * per, per, seed + o); a *= 0.5; per *= 2; }
    return s / 0.984;
  };
  const cell = (px, py, per, seed) => {
    const x = px * per, y = py * per, X = Math.floor(x), Y = Math.floor(y);
    let d = 9;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      const cx = (X + i + per) % per, cy = (Y + j + per) % per;
      const dx = X + i + hash2i(cx, cy, seed) - x, dy = Y + j + hash2i(cx, cy, seed + 1) - y;
      d = Math.min(d, dx * dx + dy * dy);
    }
    return Math.min(1, Math.sqrt(d));
  };
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = (y * N + x) * 4, px = x / N, py = y / N;
    data[i] = 255 * sat((fbmT(px, py, 3) - 0.5) * 1.7 + 0.5);
    data[i + 1] = 255 * sat((fbmT(px, py, 41) - 0.5) * 1.7 + 0.5);
    data[i + 2] = 255 * cell(px, py, 32, 7);
    data[i + 3] = 255 * hash2i(x, y, 99);
  }
  const tex = new THREE.DataTexture(data, N, N);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

// Band light lookup: for ground azimuth (x) and log distance (y), the colour and
// coverage of the light that leaves the prism: solar spectrum, traced through both
// faces, blurred by the sun's 0.53° disc and by the finite width of the beam.
const LUT_W = 1024, LUT_H = 8, LUT_AZ = 16 * DEG, LUT_R0 = 300, LUT_R1 = 20000, BEAM_W = 24;
function makeBandLUT(glassIndex = FILM_GLASS, turn = 0, target, step = 0.5) {
  const fan = computeFan(glassIndex, turn);
  const samples = [];
  for (let nm = 380; nm <= 700; nm += step) {
    const a = fan.azimuth(nm);
    if (!Number.isFinite(a)) continue;
    const p = planck(nm), c = cmf(nm);
    samples.push([a, nm, [c[0] * p, c[1] * p, c[2] * p]]);
  }
  let sum = 0; for (const s of samples) sum += s[2][1];
  // each sample spans from the previous to the next azimuth
  const data = target || new Float32Array(LUT_W * LUT_H * 4);
  const kernelR = SUN_DIAM / 2;
  for (let j = 0; j < LUT_H; j++) {
    const r = LUT_R0 * Math.pow(LUT_R1 / LUT_R0, j / (LUT_H - 1));
    const beamHalf = BEAM_W / 2 / r;
    for (let i = 0; i < LUT_W; i++) {
      const az = (i / (LUT_W - 1) * 2 - 1) * LUT_AZ;
      let X = 0, Y = 0, Z = 0, cov = 0;
      for (let k = 0; k < samples.length; k++) {
        const [a, , xyz] = samples[k];
        const prev = samples[Math.max(0, k - 1)][0], next = samples[Math.min(samples.length - 1, k + 1)][0];
        const width = Math.abs(next - prev) / 2 || 1e-4;
        // fraction of the (sun disc ⊗ beam) kernel that lands this wavelength here
        const d = Math.abs(az - a);
        const half = kernelR + beamHalf + width / 2;
        if (d > half) continue;
        const wsun = discBeamKernel(az - a, kernelR, beamHalf);
        const w = wsun * width;
        // equal-energy per azimuth so every colour lights its land with similar strength
        const y = Math.max(1e-30, xyz[0] + xyz[1] * 1.4 + xyz[2] * 0.8);
        X += xyz[0] / y * w; Y += xyz[1] / y * w; Z += xyz[2] / y * w; cov += w;
      }
      const o = (j * LUT_W + i) * 4;
      if (cov > 1e-9) {
        let rgb = xyzToLinearRGB([X / cov, Y / cov, Z / cov]);
        const mn = Math.min(...rgb);
        if (mn < 0) rgb = rgb.map((v) => v - mn);
        const mx = Math.max(...rgb) || 1;
        data[o] = rgb[0] / mx; data[o + 1] = rgb[1] / mx; data[o + 2] = rgb[2] / mx;
      } else { data[o] = data[o + 1] = data[o + 2] = 0; }
      data[o + 3] = Math.min(1, cov);
    }
  }
  return data;
}
// Normalised 1D profile of a uniform disc (sun) convolved with a box (beam width).
function discBeamKernel(x, rs, rb) {
  const N = 12;
  let s = 0;
  for (let i = 0; i < N; i++) {
    const o = rb > 1e-6 ? ((i + 0.5) / N * 2 - 1) * rb : 0;
    const d = x - o;
    if (Math.abs(d) < rs) s += 2 * Math.sqrt(rs * rs - d * d) / (Math.PI * rs * rs);
  }
  return s / N;
}
function makeBandTexture() {
  const data = makeBandLUT();
  const tex = new THREE.DataTexture(data, LUT_W, LUT_H, THREE.RGBAFormat, THREE.FloatType);
  tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}
